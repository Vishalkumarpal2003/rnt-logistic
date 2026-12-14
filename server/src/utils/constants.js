const ROLES = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  INVENTORY_MANAGER: 'Inventory Manager',
  SALES_MANAGER: 'Sales Manager',
  ACCOUNTS_MANAGER: 'Accounts Manager',
  TRANSPORT_MANAGER: 'Transport Manager',
  STAFF: 'Staff',
  DISTRIBUTOR: 'Distributor',
};

const ADMIN_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.ADMIN,
  ROLES.INVENTORY_MANAGER,
  ROLES.SALES_MANAGER,
  ROLES.ACCOUNTS_MANAGER,
  ROLES.TRANSPORT_MANAGER,
  ROLES.STAFF,
];

const ORDER_STATUSES = [
  'Pending',
  'Approved',
  'Processing',
  'Packed',
  'Dispatched',
  'In Transit',
  'Delivered',
  'Cancelled',
  'Rejected',
  'Partially Dispatched',
  'Returned',
];

const ORDER_TRANSITIONS = {
  Pending: ['Approved', 'Rejected', 'Cancelled'],
  Approved: ['Processing', 'Cancelled'],
  Processing: ['Packed', 'Partially Dispatched', 'Cancelled'],
  Packed: ['Dispatched', 'Partially Dispatched', 'Cancelled'],
  'Partially Dispatched': ['Dispatched', 'In Transit', 'Delivered'],
  Dispatched: ['In Transit', 'Delivered', 'Returned'],
  'In Transit': ['Delivered', 'Returned'],
  Delivered: ['Returned'],
  Cancelled: [],
  Rejected: [],
  Returned: [],
};

const DISTRIBUTOR_STATUSES = ['Pending', 'Approved', 'Suspended', 'Rejected'];

const PAYMENT_TERMS = ['Advance', 'COD', 'Net 15', 'Net 30', 'Net 45', 'Net 60'];

const PAYMENT_MODES = ['NEFT', 'RTGS', 'IMPS', 'UPI', 'Cheque', 'Cash', 'Credit Adjustment'];

module.exports = {
  ROLES,
  ADMIN_ROLES,
  ORDER_STATUSES,
  ORDER_TRANSITIONS,
  DISTRIBUTOR_STATUSES,
  PAYMENT_TERMS,
  PAYMENT_MODES,
};
