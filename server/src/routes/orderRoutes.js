const express = require('express');
const {
  Order,
  OrderItem,
  Cart,
  Product,
  ProductUnit,
  Warehouse,
  Invoice,
  Shipment,
  Setting,
} = require('../models');
const { protect, authorize, requireAdminAccess, requireApprovedDistributor } = require('../middleware/auth');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { ROLES, ADMIN_ROLES, ORDER_TRANSITIONS } = require('../utils/constants');
const { withTransaction } = require('../config/db');
const { generateCode } = require('../utils/sequence');
const { calculateLinePricing } = require('../services/pricingService');
const { reserveStock, releaseReservedStock, commitSalesOutward } = require('../services/inventoryService');
const { addLedgerEntry } = require('../services/ledgerService');
const { createNotification, logAudit } = require('../services/auditService');
const { amountToWordsINR } = require('../utils/numberToWords');

const router = express.Router();

async function createInvoiceForOrder(order, orderItems, warehouse, distributor, userId, session) {
  const existing = await Invoice.findOne({ order: order._id }).session(session);
  if (existing) return existing;

  const setting = (await Setting.findOne({ key: 'global' }).session(session)) || {};
  const dueDays =
    order.paymentTerms === 'Advance' || order.paymentTerms === 'COD'
      ? 0
      : Number(String(order.paymentTerms || 'Net 30').replace(/\D/g, '')) || 30;
  const invoiceDate = new Date();
  const dueDate = new Date(invoiceDate.getTime() + dueDays * 86400000);

  const isInterState =
    Boolean(warehouse?.state && distributor?.billingAddress?.state) &&
    warehouse.state.trim().toLowerCase() !== distributor.billingAddress.state.trim().toLowerCase();

  const invNumber = generateCode(setting.invoicePrefix || 'RNT-INV');
  const totalAmount = Number(order.totalAmount.toFixed(2));

  const formatAddr = (a) => (a ? [a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean).join(', ') : '');

  const created = await Invoice.create(
    [
      {
        invoiceNumber: invNumber,
        invoiceDate,
        dueDate,
        order: order._id,
        distributor: distributor._id,
        warehouse: warehouse._id,
        companySnapshot: {
          name: setting.companyName || 'RNT Logistic Private Limited',
          gstin: setting.gstin || '27AAACR5055K1Z8',
          pan: setting.pan || 'AAACR5055K',
          address: setting.address || '9, Dharmatalla Road, Ghusuri, Howrah, Kolkata, West Bengal',
          state: warehouse?.state || setting.state || 'West Bengal',
          email: setting.email || 'orders@rntlogistic.in',
          phone: setting.phone || '+91 22 4890 7700',
          bankDetails: setting.bankDetails || {},
        },
        distributorSnapshot: {
          companyName: distributor.companyName,
          gstin: distributor.gstin,
          billingAddress: formatAddr(order.billingAddress),
          shippingAddress: formatAddr(order.shippingAddress),
          state: distributor.billingAddress?.state || '',
        },
        isInterState,
        items: orderItems.map((oi) => ({
          product: oi.product,
          productName: oi.productName,
          sku: oi.sku,
          hsnCode: oi.hsnCode,
          unitName: oi.unitName,
          quantity: oi.quantity,
          baseQuantity: oi.baseQuantity,
          unitPrice: oi.unitPrice,
          discountAmount: oi.discountAmount,
          taxableAmount: oi.taxableAmount,
          gstRate: oi.gstRate,
          cgst: oi.cgst,
          sgst: oi.sgst,
          igst: oi.igst,
          totalAmount: oi.totalAmount,
        })),
        subtotal: order.subtotal,
        discountTotal: order.discountAmount,
        taxableTotal: order.taxableAmount,
        cgstTotal: order.cgst,
        sgstTotal: order.sgst,
        igstTotal: order.igst,
        roundOff: 0,
        totalAmount,
        amountInWords: amountToWordsINR(totalAmount),
        paidAmount: 0,
        balanceDue: totalAmount,
        paymentStatus: 'Unpaid',
        createdBy: userId,
      },
    ],
    session ? { session } : {}
  );

  const invoice = created[0];
  order.invoice = invoice._id;
  await order.save({ session });

  // Post Debit entry to Distributor Ledger
  await addLedgerEntry(
    {
      distributorId: distributor._id,
      entryType: 'INVOICE',
      referenceType: 'Invoice',
      referenceId: invoice._id,
      referenceNumber: invoice.invoiceNumber,
      debit: totalAmount,
      credit: 0,
      description: `GST Tax Invoice ${invoice.invoiceNumber} against Order ${order.orderNumber}`,
      userId,
    },
    session
  );

  return invoice;
}

// POST /api/orders/checkout (Distributor places B2B order)
router.post(
  '/checkout',
  protect,
  requireApprovedDistributor,
  asyncHandler(async (req, res) => {
    const { shippingAddress, billingAddress, deliveryPreference, paymentTerms, notes, itemsOverride } = req.body;

    const setting = (await Setting.findOne({ key: 'global' })) || {};
    const distributor = req.distributor;
    const warehouse =
      (distributor.assignedWarehouse && (await Warehouse.findById(distributor.assignedWarehouse))) ||
      (await Warehouse.findOne({ isDefault: true })) ||
      (await Warehouse.findOne());

    if (!warehouse) throw new AppError('No active fulfillment warehouse configured', 500);

    let sourceItems = itemsOverride;
    if (!Array.isArray(sourceItems) || sourceItems.length === 0) {
      const cart = await Cart.findOne({ user: req.user._id });
      if (!cart || !cart.items.length) {
        throw new AppError('Your cart is empty', 400);
      }
      sourceItems = cart.items;
    }

    const chosenPaymentTerms = paymentTerms || distributor.paymentTerms || 'Net 30';
    const shipAddr = shippingAddress || distributor.shippingAddresses?.[0] || distributor.billingAddress;
    const billAddr = billingAddress || distributor.billingAddress;

    const result = await withTransaction(async (session) => {
      let subtotal = 0;
      let discountAmount = 0;
      let taxableAmount = 0;
      let cgst = 0;
      let sgst = 0;
      let igst = 0;
      let totalAmount = 0;
      let totalBaseUnits = 0;

      const preparedItems = [];
      const orderNumber = generateCode(setting.orderPrefix || 'RNT-ORD');

      for (const rawItem of sourceItems) {
        const productId = rawItem.product?._id || rawItem.product || rawItem.productId;
        const product = await Product.findById(productId).session(session);
        if (!product || !product.isActive) {
          throw new AppError('One or more products are unavailable', 400);
        }

        let unit = null;
        if (rawItem.productUnit) {
          unit = await ProductUnit.findById(rawItem.productUnit).session(session);
        } else if (rawItem.unitName) {
          unit = await ProductUnit.findOne({ product: product._id, unitName: rawItem.unitName }).session(session);
        }
        if (!unit) {
          unit = await ProductUnit.findOne({ product: product._id, isDefaultOrderUnit: true }).session(session);
        }

        const qty = Number(rawItem.quantity || 1);
        const calc = calculateLinePricing({
          product,
          productUnit: unit || { conversionToBase: rawItem.conversionToBase || 1 },
          quantity: qty,
          distributor,
          warehouseState: warehouse.state,
          distributorState: billAddr.state,
        });

        // Enforce MOQ (converted to base units vs product.minOrderQty)
        const minUnit = await ProductUnit.findOne({ product: product._id, unitName: product.minOrderUnitName }).session(session);
        const minBaseRequired = (product.minOrderQty || 1) * (minUnit?.conversionToBase || 1);
        if (calc.baseQuantity < minBaseRequired) {
          throw new AppError(
            `Minimum order quantity for ${product.name} is ${product.minOrderQty} ${product.minOrderUnitName} (${minBaseRequired} ${product.baseUnitName})`,
            400
          );
        }

        subtotal += calc.lineGross;
        discountAmount += calc.discountAmount;
        taxableAmount += calc.taxableAmount;
        cgst += calc.cgst;
        sgst += calc.sgst;
        igst += calc.igst;
        totalAmount += calc.totalAmount;
        totalBaseUnits += calc.baseQuantity;

        preparedItems.push({
          product: product._id,
          productName: product.name,
          sku: product.sku,
          hsnCode: product.hsnCode,
          productUnit: unit?._id || null,
          unitName: unit?.unitName || rawItem.unitName || product.defaultOrderUnit,
          conversionToBase: calc.conversionToBase,
          quantity: qty,
          baseQuantity: calc.baseQuantity,
          unitPrice: calc.unitPrice,
          discountPercent: calc.discountPercent,
          discountAmount: calc.discountAmount,
          taxableAmount: calc.taxableAmount,
          gstRate: calc.gstRate,
          cgst: calc.cgst,
          sgst: calc.sgst,
          igst: calc.igst,
          totalAmount: calc.totalAmount,
        });
      }

      const roundedTotal = Number(totalAmount.toFixed(2));
      const minOrderValue = distributor.minOrderValue ?? setting.defaultMinOrderValue ?? 5000;
      if (roundedTotal < minOrderValue) {
        throw new AppError(
          `Minimum wholesale order value is INR ${minOrderValue.toLocaleString('en-IN')}. Current total is INR ${roundedTotal.toLocaleString('en-IN')}.`,
          400
        );
      }

      const isCreditOrder = !['Advance', 'COD'].includes(chosenPaymentTerms);
      if (isCreditOrder && (setting.enforceCreditLimit ?? true)) {
        const projectedExposure = Number(distributor.creditUsed || 0) + roundedTotal;
        if (projectedExposure > distributor.creditLimit) {
          const available = Math.max(0, distributor.creditLimit - distributor.creditUsed);
          throw new AppError(
            `Order exceeds credit limit. Available credit: INR ${available.toLocaleString('en-IN')}, Order total: INR ${roundedTotal.toLocaleString('en-IN')}. Switch to Advance payment or request credit enhancement.`,
            400
          );
        }
      }

      const [order] = await Order.create(
        [
          {
            orderNumber,
            distributor: distributor._id,
            user: req.user._id,
            warehouse: warehouse._id,
            billingAddress: billAddr,
            shippingAddress: shipAddr,
            distributorGstin: distributor.gstin,
            itemsCount: preparedItems.length,
            totalBaseUnits,
            subtotal: Number(subtotal.toFixed(2)),
            discountAmount: Number(discountAmount.toFixed(2)),
            taxableAmount: Number(taxableAmount.toFixed(2)),
            cgst: Number(cgst.toFixed(2)),
            sgst: Number(sgst.toFixed(2)),
            igst: Number(igst.toFixed(2)),
            totalGst: Number((cgst + sgst + igst).toFixed(2)),
            totalAmount: roundedTotal,
            status: 'Pending',
            paymentTerms: chosenPaymentTerms,
            deliveryPreference: deliveryPreference || 'Standard Road Transport',
            creditChecked: true,
            stockReserved: true,
            notes: notes || '',
            timeline: [
              {
                status: 'Pending',
                note: 'Wholesale order submitted by distributor; stock reserved pending admin verification.',
                updatedBy: req.user._id,
              },
            ],
          },
        ],
        session ? { session } : {}
      );

      for (const item of preparedItems) {
        item.order = order._id;
        await reserveStock({
          productId: item.product,
          warehouseId: warehouse._id,
          qtyInBaseUnits: item.baseQuantity,
          unitName: item.unitName,
          displayQty: item.quantity,
          referenceId: order._id,
          referenceNumber: order.orderNumber,
          userId: req.user._id,
          session,
        });
      }

      const createdItems = await OrderItem.insertMany(preparedItems, session ? { session } : {});

      // Clear cart if not direct override
      if (!itemsOverride) {
        await Cart.findOneAndUpdate({ user: req.user._id }, { items: [] }, session ? { session } : {});
      }

      await createNotification(
        {
          recipientRole: ROLES.ADMIN,
          title: `New B2B Order: ${order.orderNumber}`,
          message: `${distributor.companyName} placed order ${order.orderNumber} worth INR ${roundedTotal.toLocaleString('en-IN')}.`,
          category: 'ORDER',
          link: `/admin/orders`,
          metadata: { orderId: order._id },
        },
        session
      );

      await logAudit(
        {
          user: req.user,
          action: 'PLACE_ORDER',
          entityType: 'Order',
          entityId: order._id,
          description: `Placed wholesale order ${order.orderNumber} (${roundedTotal})`,
        },
        session
      );

      return { order, items: createdItems };
    });

    res.status(201).json({ success: true, data: result.order, items: result.items });
  })
);

// GET /api/orders (Admin sees all; Distributor sees own)
router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const { status, q } = req.query;
    const filter = {};
    if (!ADMIN_ROLES.includes(req.user.role)) {
      if (!req.distributor) return res.json({ success: true, data: [] });
      filter.distributor = req.distributor._id;
    }
    if (status) filter.status = status;
    if (q && q.trim()) {
      const regex = new RegExp(q.trim(), 'i');
      filter.$or = [{ orderNumber: regex }, { distributorGstin: regex }];
    }
    const orders = await Order.find(filter)
      .populate('distributor', 'companyName code gstin priceTier phone')
      .populate('warehouse', 'name code state')
      .populate('invoice', 'invoiceNumber paymentStatus totalAmount balanceDue')
      .populate('shipment', 'shipmentNumber lrNumber status')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: orders });
  })
);

// GET /api/orders/:id
router.get(
  '/:id',
  protect,
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id)
      .populate('distributor', 'companyName code gstin contactPerson phone email priceTier')
      .populate('warehouse', 'name code address city state')
      .populate('invoice')
      .populate({ path: 'shipment', populate: { path: 'vehicle', select: 'vehicleNumber vehicleType driverName driverPhone transportCompany' } });

    if (!order) throw new AppError('Order not found', 404);
    if (!ADMIN_ROLES.includes(req.user.role) && String(order.distributor._id) !== String(req.distributor?._id)) {
      throw new AppError('Unauthorized to view this order', 403);
    }

    const items = await OrderItem.find({ order: order._id }).populate('product', 'name sku images brand');
    res.json({ success: true, data: { order, items } });
  })
);

// PATCH /api/orders/:id/status (Full order processing workflow)
router.patch(
  '/:id/status',
  protect,
  requireAdminAccess,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SALES_MANAGER, ROLES.INVENTORY_MANAGER, ROLES.TRANSPORT_MANAGER),
  asyncHandler(async (req, res) => {
    const { status, note = '' } = req.body;
    const order = await Order.findById(req.params.id).populate('distributor').populate('warehouse');
    if (!order) throw new AppError('Order not found', 404);

    const allowedNext = ORDER_TRANSITIONS[order.status] || [];
    if (!allowedNext.includes(status)) {
      throw new AppError(`Invalid order transition from "${order.status}" to "${status}". Allowed: ${allowedNext.join(', ') || 'None'}`, 400);
    }

    const updated = await withTransaction(async (session) => {
      const items = await OrderItem.find({ order: order._id }).session(session);

      if (status === 'Approved') {
        order.approvedBy = req.user._id;
        order.approvedAt = new Date();
      }

      if (['Cancelled', 'Rejected'].includes(status)) {
        if (status === 'Rejected') order.rejectionReason = note || 'Rejected by admin';
        if (order.stockReserved) {
          for (const item of items) {
            await releaseReservedStock({
              productId: item.product,
              warehouseId: order.warehouse._id,
              qtyInBaseUnits: item.baseQuantity,
              referenceId: order._id,
              referenceNumber: order.orderNumber,
              userId: req.user._id,
              reason: note || `Order ${status}`,
              session,
            });
          }
          order.stockReserved = false;
        }
      }

      // Generate GST invoice upon Packing or Dispatch if not created yet
      if (['Packed', 'Dispatched', 'Partially Dispatched'].includes(status)) {
        await createInvoiceForOrder(order, items, order.warehouse, order.distributor, req.user._id, session);
      }

      // Commit sales outward stock on Dispatch if still reserved
      if (['Dispatched', 'Partially Dispatched'].includes(status) && order.stockReserved) {
        for (const item of items) {
          await commitSalesOutward({
            productId: item.product,
            warehouseId: order.warehouse._id,
            qtyInBaseUnits: item.baseQuantity,
            unitName: item.unitName,
            displayQty: item.quantity,
            referenceId: order._id,
            referenceNumber: order.orderNumber,
            userId: req.user._id,
            session,
          });
          item.dispatchedQty = item.quantity;
          await item.save({ session });
        }
        order.stockReserved = false;
      }

      order.status = status;
      order.timeline.push({
        status,
        note: note || `Order status updated to ${status}`,
        updatedBy: req.user._id,
      });
      await order.save({ session });

      await createNotification(
        {
          recipientUser: order.user,
          title: `Order ${order.orderNumber} is ${status}`,
          message: note || `Your wholesale order ${order.orderNumber} moved to stage: ${status}.`,
          category: 'ORDER',
          link: `/account/orders/${order._id}`,
        },
        session
      );

      await logAudit(
        {
          user: req.user,
          action: 'UPDATE_ORDER_STATUS',
          entityType: 'Order',
          entityId: order._id,
          description: `Order ${order.orderNumber} transitioned to ${status}`,
        },
        session
      );

      return order;
    });

    res.json({ success: true, data: updated });
  })
);

// POST /api/orders/:id/cancel (Distributor cancels Pending order)
router.post(
  '/:id/cancel',
  protect,
  asyncHandler(async (req, res) => {
    const order = await Order.findById(req.params.id);
    if (!order) throw new AppError('Order not found', 404);
    if (!ADMIN_ROLES.includes(req.user.role) && String(order.distributor) !== String(req.distributor?._id)) {
      throw new AppError('Unauthorized', 403);
    }
    if (!['Pending', 'Approved'].includes(order.status)) {
      throw new AppError('Only Pending or Approved orders before warehouse processing can be cancelled', 400);
    }

    await withTransaction(async (session) => {
      const items = await OrderItem.find({ order: order._id }).session(session);
      if (order.stockReserved) {
        for (const item of items) {
          await releaseReservedStock({
            productId: item.product,
            warehouseId: order.warehouse,
            qtyInBaseUnits: item.baseQuantity,
            referenceId: order._id,
            referenceNumber: order.orderNumber,
            userId: req.user._id,
            reason: req.body.reason || 'Cancelled by distributor',
            session,
          });
        }
        order.stockReserved = false;
      }
      order.status = 'Cancelled';
      order.timeline.push({
        status: 'Cancelled',
        note: req.body.reason || 'Cancelled by user',
        updatedBy: req.user._id,
      });
      await order.save({ session });
    });

    res.json({ success: true, data: order });
  })
);

module.exports = router;
