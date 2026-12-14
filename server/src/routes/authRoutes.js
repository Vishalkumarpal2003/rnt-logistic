const express = require('express');
const jwt = require('jsonwebtoken');
const { User, Distributor, Warehouse, Setting } = require('../models');
const { protect, authorize, requireAdminAccess } = require('../middleware/auth');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { ROLES, ADMIN_ROLES } = require('../utils/constants');
const { logAudit, createNotification } = require('../services/auditService');
const { generateCode } = require('../utils/sequence');

const router = express.Router();

function signToken(user) {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET || 'rnt_logistic_super_secure_jwt_secret_key_2026',
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

// POST /api/auth/login
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
      throw new AppError('Email and password are required', 400);
    }
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      throw new AppError('Invalid email or password', 401);
    }
    if (!user.isActive) {
      throw new AppError('Your account has been deactivated. Contact RNT Logistic Admin.', 403);
    }
    user.lastLoginAt = new Date();
    await user.save();

    const distributor = user.distributor ? await Distributor.findById(user.distributor) : null;
    const token = signToken(user);

    await logAudit({
      user,
      action: 'LOGIN',
      entityType: 'User',
      entityId: user._id,
      description: `${user.email} logged in as ${user.role}`,
      ipAddress: req.ip,
    });

    res.json({
      success: true,
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        employeeCode: user.employeeCode,
        department: user.department,
        distributor,
      },
    });
  })
);

// POST /api/auth/register-distributor
router.post(
  '/register-distributor',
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
      shippingAddress,
    } = req.body;

    if (!name || !email || !phone || !password || !companyName || !gstin || !billingAddress) {
      throw new AppError('All required business, GSTIN, and address fields must be provided', 400);
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      throw new AppError('An account with this email already exists', 409);
    }

    const defaultWarehouse = await Warehouse.findOne({ isDefault: true }) || (await Warehouse.findOne());
    const setting = await Setting.findOne({ key: 'global' });

    const user = await User.create({
      name,
      email: email.toLowerCase().trim(),
      phone,
      password,
      role: ROLES.DISTRIBUTOR,
    });

    const shippingEntry = shippingAddress?.line1
      ? { ...shippingAddress, isDefault: true, label: shippingAddress.label || 'Main Godown' }
      : { ...billingAddress, isDefault: true, label: 'Primary Delivery' };

    const distributor = await Distributor.create({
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
      shippingAddresses: [shippingEntry],
      approvalStatus: 'Pending',
      creditLimit: 100000,
      minOrderValue: setting?.defaultMinOrderValue || 5000,
      paymentTerms: setting?.defaultPaymentTerms || 'Net 30',
      assignedWarehouse: defaultWarehouse?._id || null,
    });

    user.distributor = distributor._id;
    await user.save();

    await createNotification({
      recipientRole: ROLES.ADMIN,
      title: 'New Distributor Registration',
      message: `${companyName} (${gstin.toUpperCase()}) registered and awaits verification.`,
      category: 'DISTRIBUTOR',
      link: '/admin/distributors',
      metadata: { distributorId: distributor._id },
    });

    await logAudit({
      user,
      action: 'REGISTER_DISTRIBUTOR',
      entityType: 'Distributor',
      entityId: distributor._id,
      description: `Distributor registration submitted for ${companyName}`,
    });

    const token = signToken(user);

    res.status(201).json({
      success: true,
      message: 'Registration submitted. Your distributor account is pending admin approval.',
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        distributor,
      },
    });
  })
);

// GET /api/auth/me
router.get(
  '/me',
  protect,
  asyncHandler(async (req, res) => {
    const distributor = req.user.distributor
      ? await Distributor.findById(req.user.distributor).populate('assignedWarehouse', 'name code state')
      : null;

    res.json({
      success: true,
      user: {
        _id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        phone: req.user.phone,
        role: req.user.role,
        employeeCode: req.user.employeeCode,
        department: req.user.department,
        distributor,
      },
    });
  })
);

// PUT /api/auth/profile
router.put(
  '/profile',
  protect,
  asyncHandler(async (req, res) => {
    const { name, phone, contactPerson, billingAddress } = req.body;
    if (name) req.user.name = name;
    if (phone) req.user.phone = phone;
    await req.user.save();

    let distributor = null;
    if (req.user.distributor) {
      distributor = await Distributor.findById(req.user.distributor);
      if (distributor) {
        if (contactPerson) distributor.contactPerson = contactPerson;
        if (phone) distributor.phone = phone;
        if (billingAddress) distributor.billingAddress = billingAddress;
        await distributor.save();
      }
    }

    res.json({
      success: true,
      user: {
        _id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        phone: req.user.phone,
        role: req.user.role,
        distributor,
      },
    });
  })
);

// POST /api/auth/addresses
router.post(
  '/addresses',
  protect,
  asyncHandler(async (req, res) => {
    if (!req.distributor) throw new AppError('Distributor profile not found', 404);
    const addr = req.body;
    if (addr.isDefault) {
      req.distributor.shippingAddresses.forEach((a) => {
        a.isDefault = false;
      });
    }
    req.distributor.shippingAddresses.push(addr);
    await req.distributor.save();
    res.status(201).json({ success: true, addresses: req.distributor.shippingAddresses });
  })
);

// DELETE /api/auth/addresses/:addressId
router.delete(
  '/addresses/:addressId',
  protect,
  asyncHandler(async (req, res) => {
    if (!req.distributor) throw new AppError('Distributor profile not found', 404);
    req.distributor.shippingAddresses = req.distributor.shippingAddresses.filter(
      (a) => String(a._id) !== req.params.addressId
    );
    await req.distributor.save();
    res.json({ success: true, addresses: req.distributor.shippingAddresses });
  })
);

// Employee Management CRUD (Admin Users)
router.get(
  '/employees',
  protect,
  requireAdminAccess,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const employees = await User.find({ role: { $in: ADMIN_ROLES } }).sort({ createdAt: -1 });
    res.json({ success: true, data: employees });
  })
);

router.post(
  '/employees',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const { name, email, phone, password, role, employeeCode, department } = req.body;
    if (!ADMIN_ROLES.includes(role)) {
      throw new AppError('Invalid employee role', 400);
    }
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) throw new AppError('Email already registered', 409);

    const emp = await User.create({
      name,
      email: email.toLowerCase().trim(),
      phone,
      password: password || 'RntStaff@123',
      role,
      employeeCode: employeeCode || generateCode('EMP'),
      department: department || 'Operations',
    });

    await logAudit({
      user: req.user,
      action: 'CREATE_EMPLOYEE',
      entityType: 'User',
      entityId: emp._id,
      description: `Created employee ${emp.name} (${emp.role})`,
    });

    res.status(201).json({ success: true, data: emp });
  })
);

router.put(
  '/employees/:id',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const { name, phone, role, department, isActive, password } = req.body;
    const emp = await User.findById(req.params.id);
    if (!emp) throw new AppError('Employee not found', 404);
    if (name) emp.name = name;
    if (phone !== undefined) emp.phone = phone;
    if (role && ADMIN_ROLES.includes(role)) emp.role = role;
    if (department !== undefined) emp.department = department;
    if (typeof isActive === 'boolean') emp.isActive = isActive;
    if (password) emp.password = password;
    await emp.save();
    res.json({ success: true, data: emp });
  })
);

router.delete(
  '/employees/:id',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    if (String(req.user._id) === req.params.id) {
      throw new AppError('You cannot delete your own account', 400);
    }
    const emp = await User.findByIdAndDelete(req.params.id);
    if (!emp) throw new AppError('Employee not found', 404);
    res.json({ success: true, message: 'Employee removed' });
  })
);

module.exports = router;
