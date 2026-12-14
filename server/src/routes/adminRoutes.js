const express = require('express');
const {
  Order,
  OrderItem,
  Invoice,
  Payment,
  Product,
  Distributor,
  Inventory,
  Shipment,
  Notification,
  AuditLog,
  Setting,
  Brand,
  Category,
} = require('../models');
const { protect, authorize, requireAdminAccess } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');
const { ROLES, ADMIN_ROLES } = require('../utils/constants');
const { upload, handleImageUpload } = require('../services/uploadService');

const router = express.Router();

// GET /api/admin/dashboard
router.get(
  '/dashboard',
  protect,
  requireAdminAccess,
  asyncHandler(async (req, res) => {
    const [
      orders,
      invoices,
      distributors,
      productsCount,
      inventories,
      activeShipments,
      recentOrders,
      brands,
    ] = await Promise.all([
      Order.find().select('totalAmount status createdAt'),
      Invoice.find().select('totalAmount paidAmount balanceDue cgstTotal sgstTotal igstTotal invoiceDate paymentStatus'),
      Distributor.find().select('approvalStatus outstandingBalance creditLimit companyName'),
      Product.countDocuments({ isActive: true }),
      Inventory.find().populate('product', 'wholesalePrice lowStockThreshold name sku'),
      Shipment.countDocuments({ status: { $in: ['Dispatched', 'In Transit', 'Out for Delivery'] } }),
      Order.find()
        .populate('distributor', 'companyName code')
        .sort({ createdAt: -1 })
        .limit(8),
      Brand.find().select('name'),
    ]);

    const totalRevenue = orders
      .filter((o) => !['Cancelled', 'Rejected'].includes(o.status))
      .reduce((s, o) => s + o.totalAmount, 0);
    const pendingOrders = orders.filter((o) => o.status === 'Pending').length;
    const totalReceivables = distributors.reduce((s, d) => s + Math.max(0, d.outstandingBalance || 0), 0);
    const pendingDistributors = distributors.filter((d) => d.approvalStatus === 'Pending').length;
    const lowStockItems = inventories.filter((i) => i.product && i.availableStock <= i.reorderLevel);
    const inventoryValuation = inventories.reduce(
      (s, i) => s + (i.availableStock || 0) * (i.product?.wholesalePrice || 0),
      0
    );

    // Order status distribution
    const statusMap = {};
    orders.forEach((o) => {
      statusMap[o.status] = (statusMap[o.status] || 0) + 1;
    });
    const orderStatusBreakdown = Object.entries(statusMap).map(([name, value]) => ({ name, value }));

    // Monthly revenue & collections (last 6 months + current)
    const monthBuckets = {};
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.toLocaleString('en-US', { month: 'short', year: '2-digit' });
      monthBuckets[key] = { month: key, revenue: 0, orders: 0, gst: 0 };
    }
    orders.forEach((o) => {
      if (['Cancelled', 'Rejected'].includes(o.status)) return;
      const d = new Date(o.createdAt);
      const key = d.toLocaleString('en-US', { month: 'short', year: '2-digit' });
      if (monthBuckets[key]) {
        monthBuckets[key].revenue = Number((monthBuckets[key].revenue + o.totalAmount).toFixed(2));
        monthBuckets[key].orders += 1;
      }
    });
    invoices.forEach((inv) => {
      const d = new Date(inv.invoiceDate);
      const key = d.toLocaleString('en-US', { month: 'short', year: '2-digit' });
      if (monthBuckets[key]) {
        monthBuckets[key].gst = Number((monthBuckets[key].gst + inv.cgstTotal + inv.sgstTotal + inv.igstTotal).toFixed(2));
      }
    });

    // Top selling products
    const topProducts = await Product.find({ isActive: true })
      .populate('brand', 'name')
      .sort({ totalSoldUnits: -1 })
      .limit(5)
      .select('name sku totalSoldUnits wholesalePrice brand');

    res.json({
      success: true,
      data: {
        kpis: {
          totalRevenue: Number(totalRevenue.toFixed(2)),
          totalOrders: orders.length,
          pendingOrders,
          activeDistributors: distributors.filter((d) => d.approvalStatus === 'Approved').length,
          pendingDistributors,
          productsCount,
          lowStockCount: lowStockItems.length,
          inventoryValuation: Number(inventoryValuation.toFixed(2)),
          totalReceivables: Number(totalReceivables.toFixed(2)),
          activeShipments,
        },
        revenueSeries: Object.values(monthBuckets),
        orderStatusBreakdown,
        topProducts,
        lowStockAlerts: lowStockItems.slice(0, 6),
        recentOrders,
        brandsCount: brands.length,
      },
    });
  })
);

// GET /api/admin/reports?type=sales|gst|inventory|receivables|transport
router.get(
  '/reports',
  protect,
  requireAdminAccess,
  asyncHandler(async (req, res) => {
    const type = req.query.type || 'sales';
    if (type === 'gst') {
      const invoices = await Invoice.find()
        .populate('distributor', 'companyName gstin')
        .sort({ invoiceDate: -1 });
      const rows = invoices.map((i) => ({
        invoiceNumber: i.invoiceNumber,
        date: new Date(i.invoiceDate).toISOString().slice(0, 10),
        distributor: i.distributor?.companyName || i.distributorSnapshot?.companyName,
        gstin: i.distributor?.gstin || i.distributorSnapshot?.gstin,
        taxableValue: i.taxableTotal,
        cgst: i.cgstTotal,
        sgst: i.sgstTotal,
        igst: i.igstTotal,
        totalAmount: i.totalAmount,
        paymentStatus: i.paymentStatus,
      }));
      return res.json({ success: true, data: rows });
    }
    if (type === 'inventory') {
      const inv = await Inventory.find()
        .populate('product', 'name sku wholesalePrice baseUnitName')
        .populate('warehouse', 'name code');
      const rows = inv
        .filter((r) => r.product && r.warehouse)
        .map((r) => ({
          sku: r.product.sku,
          product: r.product.name,
          warehouse: `${r.warehouse.name} (${r.warehouse.code})`,
          opening: r.openingStock,
          inward: r.purchaseInward,
          outward: r.salesOutward,
          reserved: r.reservedStock,
          available: r.availableStock,
          damaged: r.damagedStock,
          unitPrice: r.product.wholesalePrice,
          valuation: Number((r.availableStock * r.product.wholesalePrice).toFixed(2)),
        }));
      return res.json({ success: true, data: rows });
    }
    if (type === 'receivables') {
      const dists = await Distributor.find({ approvalStatus: 'Approved' }).sort({ outstandingBalance: -1 });
      const rows = dists.map((d) => ({
        code: d.code,
        companyName: d.companyName,
        gstin: d.gstin,
        tier: d.priceTier,
        creditLimit: d.creditLimit,
        outstandingBalance: d.outstandingBalance,
        availableCredit: Math.max(0, d.creditLimit - d.creditUsed),
        paymentTerms: d.paymentTerms,
      }));
      return res.json({ success: true, data: rows });
    }
    if (type === 'transport') {
      const shipments = await Shipment.find()
        .populate('order', 'orderNumber totalAmount')
        .populate('distributor', 'companyName')
        .populate('vehicle', 'vehicleNumber driverName')
        .sort({ dispatchDate: -1 });
      const rows = shipments.map((s) => ({
        shipmentNumber: s.shipmentNumber,
        lrNumber: s.lrNumber,
        orderNumber: s.order?.orderNumber,
        distributor: s.distributor?.companyName,
        vehicle: s.vehicle?.vehicleNumber,
        transportCompany: s.transportCompany,
        destination: s.destination,
        freightCharges: s.freightCharges,
        status: s.status,
        dispatchDate: new Date(s.dispatchDate).toISOString().slice(0, 10),
      }));
      return res.json({ success: true, data: rows });
    }

    // default: sales
    const orders = await Order.find()
      .populate('distributor', 'companyName code gstin')
      .sort({ createdAt: -1 });
    const rows = orders.map((o) => ({
      orderNumber: o.orderNumber,
      date: new Date(o.createdAt).toISOString().slice(0, 10),
      distributor: o.distributor?.companyName,
      gstin: o.distributorGstin,
      itemsCount: o.itemsCount,
      subtotal: o.subtotal,
      discount: o.discountAmount,
      gst: o.totalGst,
      totalAmount: o.totalAmount,
      status: o.status,
      paymentTerms: o.paymentTerms,
    }));
    res.json({ success: true, data: rows });
  })
);

// GET /api/admin/notifications
router.get(
  '/notifications',
  protect,
  asyncHandler(async (req, res) => {
    const orFilter = [{ recipientUser: req.user._id }];
    if (ADMIN_ROLES.includes(req.user.role)) {
      orFilter.push({ recipientRole: req.user.role }, { recipientRole: ROLES.ADMIN });
    }
    const items = await Notification.find({ $or: orFilter }).sort({ createdAt: -1 }).limit(30);
    res.json({ success: true, data: items });
  })
);

router.patch(
  '/notifications/:id/read',
  protect,
  asyncHandler(async (req, res) => {
    await Notification.findByIdAndUpdate(req.params.id, { isRead: true });
    res.json({ success: true });
  })
);

router.patch(
  '/notifications/read-all',
  protect,
  asyncHandler(async (req, res) => {
    const orFilter = [{ recipientUser: req.user._id }];
    if (ADMIN_ROLES.includes(req.user.role)) {
      orFilter.push({ recipientRole: req.user.role }, { recipientRole: ROLES.ADMIN });
    }
    await Notification.updateMany({ $or: orFilter }, { isRead: true });
    res.json({ success: true });
  })
);

// GET /api/admin/audit-logs
router.get(
  '/audit-logs',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(100);
    res.json({ success: true, data: logs });
  })
);

// GET /api/admin/settings & PUT /api/admin/settings
router.get(
  '/settings',
  asyncHandler(async (req, res) => {
    let setting = await Setting.findOne({ key: 'global' });
    if (!setting) setting = await Setting.create({ key: 'global' });
    res.json({ success: true, data: setting });
  })
);

router.put(
  '/settings',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const setting = await Setting.findOneAndUpdate({ key: 'global' }, req.body, {
      new: true,
      upsert: true,
      runValidators: true,
    });
    res.json({ success: true, data: setting });
  })
);

// POST /api/admin/upload
router.post(
  '/upload',
  protect,
  requireAdminAccess,
  upload.single('image'),
  asyncHandler(async (req, res) => {
    const url = await handleImageUpload(req.file);
    res.json({ success: true, url });
  })
);

module.exports = router;
