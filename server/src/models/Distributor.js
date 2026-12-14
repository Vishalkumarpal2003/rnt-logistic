const mongoose = require('mongoose');
const { DISTRIBUTOR_STATUSES, PAYMENT_TERMS } = require('../utils/constants');

const addressSchema = new mongoose.Schema(
  {
    label: { type: String, default: 'Primary' },
    line1: { type: String, required: true, trim: true },
    line2: { type: String, trim: true, default: '' },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    pincode: { type: String, required: true, trim: true },
    contactName: { type: String, trim: true, default: '' },
    contactPhone: { type: String, trim: true, default: '' },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true }
);

const distributorSchema = new mongoose.Schema(
  {
    companyName: { type: String, required: true, trim: true, index: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    contactPerson: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    gstin: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      match: [/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, 'Invalid GSTIN format'],
    },
    pan: { type: String, uppercase: true, trim: true, default: '' },
    businessType: {
      type: String,
      enum: ['Wholesaler', 'Regional Distributor', 'Institutional Supplier', 'Retail Chain'],
      default: 'Regional Distributor',
    },
    billingAddress: { type: addressSchema, required: true },
    shippingAddresses: { type: [addressSchema], default: [] },
    approvalStatus: {
      type: String,
      enum: DISTRIBUTOR_STATUSES,
      default: 'Pending',
      index: true,
    },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    rejectionReason: { type: String, default: '' },
    priceTier: {
      type: String,
      enum: ['Standard', 'Silver', 'Gold', 'Platinum'],
      default: 'Standard',
    },
    tierDiscountPercent: { type: Number, default: 0, min: 0, max: 40 },
    creditLimit: { type: Number, default: 100000, min: 0 },
    creditUsed: { type: Number, default: 0, min: 0 },
    outstandingBalance: { type: Number, default: 0 },
    paymentTerms: { type: String, enum: PAYMENT_TERMS, default: 'Net 30' },
    minOrderValue: { type: Number, default: 5000, min: 0 },
    assignedWarehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

distributorSchema.index({ companyName: 'text', code: 'text', gstin: 'text' });

module.exports = mongoose.model('Distributor', distributorSchema);
