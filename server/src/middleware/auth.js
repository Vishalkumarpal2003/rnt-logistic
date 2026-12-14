const jwt = require('jsonwebtoken');
const { User, Distributor } = require('../models');
const { ROLES, ADMIN_ROLES } = require('../utils/constants');

async function protect(req, res, next) {
  try {
    let token = null;
    const authHeader = req.headers.authorization || '';
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7);
    } else if (req.query.token) {
      token = req.query.token;
    }
    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'rnt_logistic_super_secure_jwt_secret_key_2026');
    const user = await User.findById(decoded.id).select('-password');
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'Account is inactive or not found' });
    }
    req.user = user;
    if (user.distributor) {
      req.distributor = await Distributor.findById(user.distributor);
    }
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired authentication token' });
  }
}

async function optionalAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) return next();
    const token = authHeader.slice(7);
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'rnt_logistic_super_secure_jwt_secret_key_2026');
    const user = await User.findById(decoded.id).select('-password');
    if (user && user.isActive) {
      req.user = user;
      if (user.distributor) {
        req.distributor = await Distributor.findById(user.distributor);
      }
    }
  } catch {
    // Ignore invalid optional token on public browse endpoints
  }
  next();
}

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    if (req.user.role === ROLES.SUPER_ADMIN) return next();
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied for role ${req.user.role}`,
      });
    }
    next();
  };
}

function requireAdminAccess(req, res, next) {
  if (!req.user || !ADMIN_ROLES.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: 'ERP Admin access required' });
  }
  next();
}

function requireApprovedDistributor(req, res, next) {
  if (!req.user || req.user.role !== ROLES.DISTRIBUTOR || !req.distributor) {
    return res.status(403).json({
      success: false,
      message: 'Only registered approved distributors can place B2B wholesale orders. Retail checkout is disabled.',
    });
  }
  if (req.distributor.approvalStatus !== 'Approved') {
    return res.status(403).json({
      success: false,
      message: `Distributor account status is "${req.distributor.approvalStatus}". Approval from RNT Logistic Admin is required before ordering.`,
    });
  }
  next();
}

module.exports = {
  protect,
  optionalAuth,
  authorize,
  requireAdminAccess,
  requireApprovedDistributor,
};
