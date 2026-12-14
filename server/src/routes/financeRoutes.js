const express = require('express');
const { Invoice, Payment, Ledger, Return, Order, Supplier, Inventory, StockMovement } = require('../models');
const { protect, authorize, requireAdminAccess } = require('../middleware/auth');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { ROLES, ADMIN_ROLES } = require('../utils/constants');
const { withTransaction } = require('../config/db');
const { generateCode } = require('../utils/sequence');
const { addLedgerEntry } = require('../services/ledgerService');
const { generateInvoicePdfBuffer } = require('../services/pdfService');
const { getOrCreateInventory } = require('../services/inventoryService');
const { createNotification, logAudit } = require('../services/auditService');

const router = express.Router();

// ==================== GST INVOICES ====================
router.get(
  '/invoices',
  protect,
  asyncHandler(async (req, res) => {
    const filter = {};
    if (!ADMIN_ROLES.includes(req.user.role)) {
      if (!req.distributor) return res.json({ success: true, data: [] });
      filter.distributor = req.distributor._id;
    }
    if (req.query.paymentStatus) filter.paymentStatus = req.query.paymentStatus;
    const invoices = await Invoice.find(filter)
      .populate('distributor', 'companyName code gstin')
      .populate('order', 'orderNumber status')
      .sort({ invoiceDate: -1 });
    res.json({ success: true, data: invoices });
  })
);

router.get(
  '/invoices/:id',
  protect,
  asyncHandler(async (req, res) => {
    const invoice = await Invoice.findById(req.params.id)
      .populate('distributor', 'companyName code gstin phone email')
      .populate('order', 'orderNumber status paymentTerms');
    if (!invoice) throw new AppError('Invoice not found', 404);
    if (!ADMIN_ROLES.includes(req.user.role) && String(invoice.distributor._id) !== String(req.distributor?._id)) {
      throw new AppError('Unauthorized', 403);
    }
    res.json({ success: true, data: invoice });
  })
);

router.get(
  '/invoices/:id/pdf',
  protect,
  asyncHandler(async (req, res) => {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) throw new AppError('Invoice not found', 404);
    if (!ADMIN_ROLES.includes(req.user.role) && String(invoice.distributor) !== String(req.distributor?._id)) {
      throw new AppError('Unauthorized', 403);
    }
    const buffer = await generateInvoicePdfBuffer(invoice);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${invoice.invoiceNumber}.pdf"`);
    res.send(buffer);
  })
);

// ==================== PAYMENTS ====================
router.get(
  '/payments',
  protect,
  asyncHandler(async (req, res) => {
    const filter = {};
    if (!ADMIN_ROLES.includes(req.user.role)) {
      if (!req.distributor) return res.json({ success: true, data: [] });
      filter.distributor = req.distributor._id;
    }
    if (req.query.partyType) filter.partyType = req.query.partyType;
    const payments = await Payment.find(filter)
      .populate('distributor', 'companyName code')
      .populate('supplier', 'name code')
      .populate('invoice', 'invoiceNumber totalAmount')
      .sort({ paymentDate: -1 });
    res.json({ success: true, data: payments });
  })
);

router.post(
  '/payments',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.ACCOUNTS_MANAGER),
  asyncHandler(async (req, res) => {
    const {
      partyType = 'Distributor',
      distributorId,
      supplierId,
      invoiceId,
      paymentType = 'Invoice Payment',
      amount,
      paymentMode = 'NEFT',
      referenceNumber = '',
      paymentDate,
      notes = '',
    } = req.body;

    const amt = Number(amount || 0);
    if (amt <= 0) throw new AppError('Payment amount must be greater than zero', 400);

    const payment = await withTransaction(async (session) => {
      const receiptNumber = generateCode('RNT-RCP');

      if (partyType === 'Supplier') {
        const supplier = await Supplier.findById(supplierId).session(session);
        if (!supplier) throw new AppError('Supplier not found', 404);
        supplier.totalPaid = Number((supplier.totalPaid + amt).toFixed(2));
        supplier.outstandingPayable = Math.max(0, Number((supplier.outstandingPayable - amt).toFixed(2)));
        await supplier.save({ session });

        const [created] = await Payment.create(
          [
            {
              receiptNumber,
              partyType: 'Supplier',
              supplier: supplier._id,
              paymentType: 'Supplier Payment',
              amount: amt,
              paymentMode,
              referenceNumber,
              paymentDate: paymentDate || new Date(),
              recordedBy: req.user._id,
              notes,
            },
          ],
          session ? { session } : {}
        );
        return created;
      }

      // Distributor payment
      let targetDistributorId = distributorId;
      let invoice = null;
      if (invoiceId) {
        invoice = await Invoice.findById(invoiceId).session(session);
        if (!invoice) throw new AppError('Invoice not found', 404);
        targetDistributorId = invoice.distributor;
      }
      if (!targetDistributorId) throw new AppError('Distributor is required', 400);

      if (invoice) {
        invoice.paidAmount = Number((invoice.paidAmount + amt).toFixed(2));
        invoice.balanceDue = Math.max(0, Number((invoice.totalAmount - invoice.paidAmount).toFixed(2)));
        invoice.paymentStatus = invoice.balanceDue <= 0 ? 'Paid' : 'Partial';
        await invoice.save({ session });
      }

      const [created] = await Payment.create(
        [
          {
            receiptNumber,
            partyType: 'Distributor',
            distributor: targetDistributorId,
            invoice: invoice?._id || null,
            order: invoice?.order || null,
            paymentType: invoice ? (invoice.balanceDue <= 0 ? 'Invoice Payment' : 'Partial Payment') : paymentType,
            amount: amt,
            paymentMode,
            referenceNumber,
            paymentDate: paymentDate || new Date(),
            recordedBy: req.user._id,
            notes,
          },
        ],
        session ? { session } : {}
      );

      await addLedgerEntry(
        {
          distributorId: targetDistributorId,
          entryType: paymentType === 'Advance' ? 'ADVANCE' : 'PAYMENT',
          referenceType: 'Payment',
          referenceId: created._id,
          referenceNumber: receiptNumber,
          debit: 0,
          credit: amt,
          description: `Payment received via ${paymentMode}${referenceNumber ? ` (Ref: ${referenceNumber})` : ''}${invoice ? ` for ${invoice.invoiceNumber}` : ''}`,
          userId: req.user._id,
          transactionDate: paymentDate || new Date(),
        },
        session
      );

      await logAudit(
        {
          user: req.user,
          action: 'RECORD_PAYMENT',
          entityType: 'Payment',
          entityId: created._id,
          description: `Recorded ${paymentMode} receipt ${receiptNumber} of INR ${amt}`,
        },
        session
      );

      return created;
    });

    res.status(201).json({ success: true, data: payment });
  })
);

// ==================== DISTRIBUTOR LEDGER ====================
router.get(
  '/ledger',
  protect,
  asyncHandler(async (req, res) => {
    const distributorId = ADMIN_ROLES.includes(req.user.role)
      ? req.query.distributorId
      : req.distributor?._id;

    const filter = distributorId ? { distributor: distributorId } : {};
    const entries = await Ledger.find(filter)
      .populate('distributor', 'companyName code gstin creditLimit outstandingBalance')
      .sort({ transactionDate: -1, createdAt: -1 })
      .limit(250);
    res.json({ success: true, data: entries });
  })
);

// Manual Credit/Debit Note Ledger Adjustment
router.post(
  '/ledger/note',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.ACCOUNTS_MANAGER),
  asyncHandler(async (req, res) => {
    const { distributorId, noteType, amount, description } = req.body;
    const amt = Number(amount || 0);
    if (!distributorId || amt <= 0) throw new AppError('Valid distributor and positive amount required', 400);

    const entry = await withTransaction(async (session) =>
      addLedgerEntry(
        {
          distributorId,
          entryType: noteType === 'DEBIT_NOTE' ? 'DEBIT_NOTE' : 'CREDIT_NOTE',
          referenceType: 'AdjustmentNote',
          referenceNumber: generateCode(noteType === 'DEBIT_NOTE' ? 'DN' : 'CN'),
          debit: noteType === 'DEBIT_NOTE' ? amt : 0,
          credit: noteType === 'DEBIT_NOTE' ? 0 : amt,
          description: description || `${noteType} adjustment`,
          userId: req.user._id,
        },
        session
      )
    );

    res.status(201).json({ success: true, data: entry });
  })
);

// ==================== RETURNS / CREDIT & DEBIT NOTES ====================
router.get(
  '/returns',
  protect,
  asyncHandler(async (req, res) => {
    const filter = {};
    if (!ADMIN_ROLES.includes(req.user.role)) {
      if (!req.distributor) return res.json({ success: true, data: [] });
      filter.distributor = req.distributor._id;
    }
    const returns = await Return.find(filter)
      .populate('distributor', 'companyName code')
      .populate('order', 'orderNumber')
      .populate('warehouse', 'name code')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: returns });
  })
);

router.post(
  '/returns',
  protect,
  asyncHandler(async (req, res) => {
    const { orderId, noteType = 'Sales Return', items, reason } = req.body;
    const order = await Order.findById(orderId);
    if (!order) throw new AppError('Order not found', 404);
    if (!ADMIN_ROLES.includes(req.user.role) && String(order.distributor) !== String(req.distributor?._id)) {
      throw new AppError('Unauthorized', 403);
    }

    let subtotal = 0;
    let taxAmount = 0;
    const normalizedItems = (items || []).map((i) => {
      const lineSub = Number(i.unitPrice || 0) * Number(i.quantity || 1);
      const gst = Number(((lineSub * Number(i.gstRate ?? 12)) / 100).toFixed(2));
      subtotal += lineSub;
      taxAmount += gst;
      return {
        product: i.product,
        productName: i.productName,
        sku: i.sku,
        unitName: i.unitName || 'Box',
        conversionToBase: Number(i.conversionToBase || 1),
        quantity: Number(i.quantity || 1),
        baseQuantity: Number(i.quantity || 1) * Number(i.conversionToBase || 1),
        unitPrice: Number(i.unitPrice || 0),
        gstRate: Number(i.gstRate ?? 12),
        lineTotal: Number((lineSub + gst).toFixed(2)),
        condition: i.condition || 'Resalable',
      };
    });

    const ret = await Return.create({
      returnNumber: generateCode('RNT-RET'),
      order: order._id,
      invoice: order.invoice || null,
      distributor: order.distributor,
      warehouse: order.warehouse,
      noteType,
      items: normalizedItems,
      reason: reason || 'Damaged or excess stock return',
      subtotal: Number(subtotal.toFixed(2)),
      taxAmount: Number(taxAmount.toFixed(2)),
      totalAmount: Number((subtotal + taxAmount).toFixed(2)),
      status: 'Requested',
    });

    await createNotification({
      recipientRole: ROLES.ADMIN,
      title: `Return / Credit Note Request: ${ret.returnNumber}`,
      message: `Return request submitted for order ${order.orderNumber}`,
      category: 'ORDER',
      link: '/admin/returns',
    });

    res.status(201).json({ success: true, data: ret });
  })
);

router.patch(
  '/returns/:id/status',
  protect,
  requireAdminAccess,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.ACCOUNTS_MANAGER, ROLES.INVENTORY_MANAGER),
  asyncHandler(async (req, res) => {
    const { status, inspectionNotes } = req.body;
    const ret = await withTransaction(async (session) => {
      const doc = await Return.findById(req.params.id).session(session);
      if (!doc) throw new AppError('Return record not found', 404);

      if (status === 'Settled' && doc.status !== 'Settled') {
        for (const item of doc.items) {
          const inv = await getOrCreateInventory(item.product, doc.warehouse, session);
          if (item.condition === 'Resalable') {
            inv.purchaseInward += item.baseQuantity;
          } else {
            inv.damagedStock += item.baseQuantity;
          }
          inv.recalculateAvailable();
          await inv.save({ session });

          await StockMovement.create(
            [
              {
                product: item.product,
                warehouse: doc.warehouse,
                type: 'RETURN_INWARD',
                quantityInBaseUnits: item.baseQuantity,
                balanceAfter: inv.availableStock,
                referenceType: 'Return',
                referenceId: doc._id,
                referenceNumber: doc.returnNumber,
                performedBy: req.user._id,
                notes: `Return settled (${item.condition})`,
              },
            ],
            session ? { session } : {}
          );
        }

        await addLedgerEntry(
          {
            distributorId: doc.distributor,
            entryType: 'CREDIT_NOTE',
            referenceType: 'Return',
            referenceId: doc._id,
            referenceNumber: doc.returnNumber,
            debit: 0,
            credit: doc.totalAmount,
            description: `Credit Note settled for ${doc.returnNumber}`,
            userId: req.user._id,
          },
          session
        );

        doc.settledAt = new Date();
        await Order.findByIdAndUpdate(doc.order, { status: 'Returned' }, session ? { session } : {});
      }

      doc.status = status;
      if (inspectionNotes) doc.inspectionNotes = inspectionNotes;
      doc.processedBy = req.user._id;
      await doc.save({ session });
      return doc;
    });

    res.json({ success: true, data: ret });
  })
);

module.exports = router;
