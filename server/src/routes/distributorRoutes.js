const express = require('express');
const { Distributor, Order, Invoice, Ledger, User } = require('../models');
const { protect, authorize, requireAdminAccess } = require('../middleware/auth');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { ROLES } = require('../utils/constants');
const { logAudit, createNotification } = require('../services/auditService');
const { generateCode } = require('../utils/sequence');

const router = express.Router();

// GET /api/distributors (Admin)
router.get(
  '/',
  protect,
  requireAdminAccess,
  asyncHandler(async (req, res) => {
    const { status, q } = req.query;
    const filter = {};
    if (status) filter.approvalStatus = status;
    if (q && q.trim()) {
      const regex = new RegExp(q.trim(), 'i');
      filter.$or = [{ companyName: regex }, { code: regex }, { gstin: regex }, { contactPerson: regex }];
    }
    const distributors = await Distributor.find(filter)
      .populate('assignedWarehouse', 'name code state')
      .populate('user', 'name email isActive')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: distributors });
  })
);

// POST /api/distributors (Admin creates distributor directly)
router.post(
  '/',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SALES_MANAGER),
  asyncHandler(async (req, res) => {
    const {
      name,
      email,
      phone,
      password,
      companyName,
      contactPerson,
      gstin,
      pan,
      businessType,
      billingAddress,
      priceTier,
      tierDiscountPercent,
      creditLimit,
      paymentTerms,
      minOrderValue,
      assignedWarehouse,
      approvalStatus = 'Approved',
    } = req.body;

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) throw new AppError('Email already exists', 409);

    const user = await User.create({
      name: name || contactPerson,
      email: email.toLowerCase().trim(),
      phone,
      password: password || 'Distributor@123',
      role: ROLES.DISTRIBUTOR,
    });

    const dist = await Distributor.create({
      companyName,
      code: generateCode('DIST'),
      user: user._id,
      contactPerson: contactPerson || name,
      email: email.toLowerCase().trim(),
      phone,
      gstin: gstin.toUpperCase().trim(),
      pan: (pan || gstin.slice(2, 12)).toUpperCase(),
      businessType: businessType || 'Regional Distributor',
      billingAddress,
      shippingAddresses: [{ ...billingAddress, isDefault: true, label: 'Main Godown' }],
      approvalStatus,
      approvedBy: approvalStatus === 'Approved' ? req.user._id : null,
      approvedAt: approvalStatus === 'Approved' ? new Date() : null,
      priceTier: priceTier || 'Standard',
      tierDiscountPercent: tierDiscountPercent || 0,
      creditLimit: creditLimit ?? 200000,
      paymentTerms: paymentTerms || 'Net 30',
      minOrderValue: minOrderValue ?? 5000,
      assignedWarehouse: assignedWarehouse || null,
    });

    user.distributor = dist._id;
    await user.save();

    await logAudit({ user: req.user, action: 'CREATE_DISTRIBUTOR', entityType: 'Distributor', entityId: dist._id, description: `Created distributor ${dist.companyName}` });
    res.status(201).json({ success: true, data: dist });
  })
);

// GET /api/distributors/my-summary (Logged-in distributor)
router.get(
  '/my-summary',
  protect,
  asyncHandler(async (req, res) => {
    if (!req.distributor) throw new AppError('Distributor profile not linked to user', 404);
    const [ordersCount, pendingOrders, invoices, recentLedger] = await Promise.all([
      Order.countDocuments({ distributor: req.distributor._id }),
      Order.countDocuments({ distributor: req.distributor._id, status: { $in: ['Pending', 'Approved', 'Processing', 'Packed', 'Dispatched', 'In Transit'] } }),
      Invoice.find({ distributor: req.distributor._id }),
      Ledger.find({ distributor: req.distributor._id }).sort({ transactionDate: -1, createdAt: -1 }).limit(10),
    ]);

    const totalInvoiced = invoices.reduce((s, i) => s + i.totalAmount, 0);
    const totalPaid = invoices.reduce((s, i) => s + i.paidAmount, 0);

    res.json({
      success: true,
      data: {
        distributor: req.distributor,
        ordersCount,
        pendingOrders,
        totalInvoiced,
        totalPaid,
        outstandingBalance: req.distributor.outstandingBalance,
        availableCredit: Math.max(0, req.distributor.creditLimit - req.distributor.creditUsed),
        recentLedger,
      },
    });
  })
);

// GET /api/distributors/:id
router.get(
  '/:id',
  protect,
  requireAdminAccess,
  asyncHandler(async (req, res) => {
    const dist = await Distributor.findById(req.params.id).populate('assignedWarehouse', 'name code state');
    if (!dist) throw new AppError('Distributor not found', 404);
    res.json({ success: true, data: dist });
  })
);

// PUT /api/distributors/:id
router.put(
  '/:id',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SALES_MANAGER, ROLES.ACCOUNTS_MANAGER),
  asyncHandler(async (req, res) => {
    const dist = await Distributor.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!dist) throw new AppError('Distributor not found', 404);
    await logAudit({ user: req.user, action: 'UPDATE_DISTRIBUTOR', entityType: 'Distributor', entityId: dist._id, description: `Updated ${dist.companyName}` });
    res.json({ success: true, data: dist });
  })
);

// PATCH /api/distributors/:id/approval
router.patch(
  '/:id/approval',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SALES_MANAGER),
  asyncHandler(async (req, res) => {
    const { approvalStatus, rejectionReason, creditLimit, priceTier, tierDiscountPercent, paymentTerms, assignedWarehouse } = req.body;
    const dist = await Distributor.findById(req.params.id);
    if (!dist) throw new AppError('Distributor not found', 404);

    dist.approvalStatus = approvalStatus;
    if (approvalStatus === 'Approved') {
      dist.approvedBy = req.user._id;
      dist.approvedAt = new Date();
      dist.rejectionReason = '';
    } else if (rejectionReason) {
      dist.rejectionReason = rejectionReason;
    }
    if (creditLimit !== undefined) dist.creditLimit = Number(creditLimit);
    if (priceTier) dist.priceTier = priceTier;
    if (tierDiscountPercent !== undefined) dist.tierDiscountPercent = Number(tierDiscountPercent);
    if (paymentTerms) dist.paymentTerms = paymentTerms;
    if (assignedWarehouse) dist.assignedWarehouse = assignedWarehouse;

    await dist.save();

    await createNotification({
      recipientUser: dist.user,
      title: `Distributor Account ${approvalStatus}`,
      message:
        approvalStatus === 'Approved'
          ? `Congratulations! ${dist.companyName} is approved for B2B wholesale ordering with credit limit INR ${dist.creditLimit.toLocaleString('en-IN')}.`
          : `Your distributor account status was updated to ${approvalStatus}. ${rejectionReason || ''}`,
      category: 'DISTRIBUTOR',
      link: '/account',
    });

    await logAudit({
      user: req.user,
      action: 'APPROVE_DISTRIBUTOR',
      entityType: 'Distributor',
      entityId: dist._id,
      description: `${dist.companyName} status set to ${approvalStatus}`,
    });

    res.json({ success: true, data: dist });
  })
);

module.exports = router;
