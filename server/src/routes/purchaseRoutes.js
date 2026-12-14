const express = require('express');
const { Supplier, PurchaseOrder, GoodsReceipt, Product, ProductUnit, Warehouse } = require('../models');
const { protect, authorize, requireAdminAccess } = require('../middleware/auth');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { ROLES } = require('../utils/constants');
const { withTransaction } = require('../config/db');
const { generateCode } = require('../utils/sequence');
const { recordPurchaseInward } = require('../services/inventoryService');
const { logAudit } = require('../services/auditService');

const router = express.Router();

// ==================== SUPPLIERS ====================
router.get(
  '/suppliers',
  protect,
  requireAdminAccess,
  asyncHandler(async (req, res) => {
    const suppliers = await Supplier.find().populate('brandsSupplied', 'name').sort({ createdAt: -1 });
    res.json({ success: true, data: suppliers });
  })
);

router.post(
  '/suppliers',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.INVENTORY_MANAGER),
  asyncHandler(async (req, res) => {
    const supplier = await Supplier.create({
      ...req.body,
      code: req.body.code || generateCode('SUP'),
    });
    await logAudit({ user: req.user, action: 'CREATE_SUPPLIER', entityType: 'Supplier', entityId: supplier._id, description: `Registered supplier ${supplier.name}` });
    res.status(201).json({ success: true, data: supplier });
  })
);

router.put(
  '/suppliers/:id',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.INVENTORY_MANAGER),
  asyncHandler(async (req, res) => {
    const supplier = await Supplier.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!supplier) throw new AppError('Supplier not found', 404);
    res.json({ success: true, data: supplier });
  })
);

router.delete(
  '/suppliers/:id',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const poCount = await PurchaseOrder.countDocuments({ supplier: req.params.id });
    if (poCount > 0) throw new AppError('Cannot delete supplier with existing purchase orders', 400);
    await Supplier.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Supplier deleted' });
  })
);

// ==================== PURCHASE ORDERS ====================
router.get(
  '/orders',
  protect,
  requireAdminAccess,
  asyncHandler(async (req, res) => {
    const pos = await PurchaseOrder.find()
      .populate('supplier', 'name code gstin state')
      .populate('warehouse', 'name code state')
      .populate('items.product', 'name sku')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: pos });
  })
);

router.post(
  '/orders',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.INVENTORY_MANAGER),
  asyncHandler(async (req, res) => {
    const { supplierId, warehouseId, expectedDate, items, notes, status = 'Ordered' } = req.body;
    const [supplier, warehouse] = await Promise.all([
      Supplier.findById(supplierId),
      Warehouse.findById(warehouseId),
    ]);
    if (!supplier || !warehouse) throw new AppError('Valid supplier and warehouse required', 400);
    if (!Array.isArray(items) || !items.length) throw new AppError('At least one line item is required', 400);

    const isInterState = supplier.state.trim().toLowerCase() !== warehouse.state.trim().toLowerCase();
    let subtotal = 0;
    let totalGst = 0;
    const computedItems = [];

    for (const item of items) {
      const product = await Product.findById(item.productId);
      if (!product) throw new AppError('Product not found in PO', 404);
      const unit = await ProductUnit.findOne({ product: product._id, unitName: item.unitName });
      const conversionToBase = Number(item.conversionToBase || unit?.conversionToBase || 1);
      const orderedQty = Number(item.orderedQty || 1);
      const purchaseRate = Number(item.purchaseRate || product.wholesalePrice * conversionToBase * 0.85);
      const gstRate = Number(item.gstRate ?? product.gstRate ?? 12);

      const taxableAmount = Number((orderedQty * purchaseRate).toFixed(2));
      const gstAmount = Number(((taxableAmount * gstRate) / 100).toFixed(2));
      const totalAmount = Number((taxableAmount + gstAmount).toFixed(2));

      subtotal += taxableAmount;
      totalGst += gstAmount;

      computedItems.push({
        product: product._id,
        unitName: item.unitName || unit?.unitName || product.defaultOrderUnit,
        conversionToBase,
        orderedQty,
        receivedQty: 0,
        purchaseRate,
        gstRate,
        taxableAmount,
        gstAmount,
        totalAmount,
      });
    }

    const cgst = isInterState ? 0 : Number((totalGst / 2).toFixed(2));
    const sgst = isInterState ? 0 : Number((totalGst - cgst).toFixed(2));
    const igst = isInterState ? Number(totalGst.toFixed(2)) : 0;

    const po = await PurchaseOrder.create({
      poNumber: generateCode('RNT-PO'),
      supplier: supplier._id,
      warehouse: warehouse._id,
      expectedDate,
      items: computedItems,
      subtotal: Number(subtotal.toFixed(2)),
      cgst,
      sgst,
      igst,
      totalAmount: Number((subtotal + cgst + sgst + igst).toFixed(2)),
      status,
      createdBy: req.user._id,
      notes: notes || '',
    });

    await logAudit({ user: req.user, action: 'CREATE_PO', entityType: 'PurchaseOrder', entityId: po._id, description: `Created Purchase Order ${po.poNumber}` });
    res.status(201).json({ success: true, data: po });
  })
);

router.patch(
  '/orders/:id/status',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.INVENTORY_MANAGER),
  asyncHandler(async (req, res) => {
    const po = await PurchaseOrder.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true });
    if (!po) throw new AppError('Purchase order not found', 404);
    res.json({ success: true, data: po });
  })
);

// ==================== GOODS RECEIPTS (GRN) ====================
router.get(
  '/receipts',
  protect,
  requireAdminAccess,
  asyncHandler(async (req, res) => {
    const receipts = await GoodsReceipt.find()
      .populate('purchaseOrder', 'poNumber status')
      .populate('supplier', 'name code')
      .populate('warehouse', 'name code')
      .populate('items.product', 'name sku')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: receipts });
  })
);

// Create Draft GRN (does NOT update stock yet; stock updates ONLY on confirm)
router.post(
  '/receipts',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.INVENTORY_MANAGER),
  asyncHandler(async (req, res) => {
    const { purchaseOrderId, supplierInvoiceNumber, supplierInvoiceDate, items, notes, confirmImmediately } = req.body;
    const po = await PurchaseOrder.findById(purchaseOrderId).populate('supplier').populate('warehouse');
    if (!po) throw new AppError('Purchase Order not found', 404);

    const isInterState = po.supplier.state.trim().toLowerCase() !== po.warehouse.state.trim().toLowerCase();
    let subtotal = 0;
    let totalGst = 0;

    const grnItems = items.map((i) => {
      const poLine = po.items.find((p) => String(p.product) === String(i.productId));
      const conversionToBase = Number(i.conversionToBase || poLine?.conversionToBase || 1);
      const receivedQty = Number(i.receivedQty || 1);
      const purchaseRate = Number(i.purchaseRate ?? poLine?.purchaseRate ?? 0);
      const gstRate = Number(i.gstRate ?? poLine?.gstRate ?? 12);
      const taxableAmount = Number((receivedQty * purchaseRate).toFixed(2));
      const gstAmount = Number(((taxableAmount * gstRate) / 100).toFixed(2));
      const totalAmount = Number((taxableAmount + gstAmount).toFixed(2));
      subtotal += taxableAmount;
      totalGst += gstAmount;

      return {
        product: i.productId,
        unitName: i.unitName || poLine?.unitName || 'Box',
        conversionToBase,
        receivedQty,
        damagedQty: Number(i.damagedQty || 0),
        purchaseRate,
        gstRate,
        taxableAmount,
        gstAmount,
        totalAmount,
      };
    });

    const cgst = isInterState ? 0 : Number((totalGst / 2).toFixed(2));
    const sgst = isInterState ? 0 : Number((totalGst - cgst).toFixed(2));
    const igst = isInterState ? Number(totalGst.toFixed(2)) : 0;

    const grn = await GoodsReceipt.create({
      grnNumber: generateCode('RNT-GRN'),
      purchaseOrder: po._id,
      supplier: po.supplier._id,
      warehouse: po.warehouse._id,
      supplierInvoiceNumber,
      supplierInvoiceDate: supplierInvoiceDate || new Date(),
      items: grnItems,
      subtotal: Number(subtotal.toFixed(2)),
      cgst,
      sgst,
      igst,
      totalAmount: Number((subtotal + cgst + sgst + igst).toFixed(2)),
      status: 'Draft',
      receivedBy: req.user._id,
      notes: notes || '',
    });

    if (confirmImmediately) {
      const confirmed = await confirmGoodsReceipt(grn._id, req.user);
      return res.status(201).json({ success: true, data: confirmed });
    }

    res.status(201).json({ success: true, data: grn });
  })
);

async function confirmGoodsReceipt(grnId, user) {
  return withTransaction(async (session) => {
    const grn = await GoodsReceipt.findById(grnId).session(session);
    if (!grn) throw new AppError('Goods receipt not found', 404);
    if (grn.status === 'Confirmed') throw new AppError('Goods receipt is already confirmed', 400);

    const po = await PurchaseOrder.findById(grn.purchaseOrder).session(session);
    const supplier = await Supplier.findById(grn.supplier).session(session);

    for (const item of grn.items) {
      const baseGood = item.receivedQty * item.conversionToBase;
      const baseDamaged = (item.damagedQty || 0) * item.conversionToBase;
      await recordPurchaseInward({
        productId: item.product,
        warehouseId: grn.warehouse,
        qtyInBaseUnits: baseGood,
        damagedQtyInBase: baseDamaged,
        unitName: item.unitName,
        displayQty: item.receivedQty,
        referenceId: grn._id,
        referenceNumber: grn.grnNumber,
        userId: user._id,
        session,
      });

      if (po) {
        const poItem = po.items.find((p) => String(p.product) === String(item.product));
        if (poItem) {
          poItem.receivedQty = (poItem.receivedQty || 0) + item.receivedQty;
        }
      }
    }

    if (po) {
      const allReceived = po.items.every((p) => p.receivedQty >= p.orderedQty);
      po.status = allReceived ? 'Received' : 'Partial Received';
      await po.save({ session });
    }

    if (supplier) {
      supplier.totalPurchased = Number((supplier.totalPurchased + grn.totalAmount).toFixed(2));
      supplier.outstandingPayable = Number((supplier.outstandingPayable + grn.totalAmount).toFixed(2));
      await supplier.save({ session });
    }

    grn.status = 'Confirmed';
    grn.confirmedBy = user._id;
    grn.confirmedAt = new Date();
    await grn.save({ session });

    await logAudit(
      {
        user,
        action: 'CONFIRM_GRN',
        entityType: 'GoodsReceipt',
        entityId: grn._id,
        description: `Confirmed GRN ${grn.grnNumber} and updated warehouse inventory`,
      },
      session
    );

    return grn;
  });
}

// POST /api/purchases/receipts/:id/confirm
router.post(
  '/receipts/:id/confirm',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.INVENTORY_MANAGER),
  asyncHandler(async (req, res) => {
    const grn = await confirmGoodsReceipt(req.params.id, req.user);
    res.json({ success: true, data: grn });
  })
);

module.exports = router;
