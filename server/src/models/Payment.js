const mongoose = require('mongoose');
const { PAYMENT_MODES } = require('../utils/constants');

const paymentSchema = new mongoose.Schema(
  {
    receiptNumber: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    partyType: { type: String, enum: ['Distributor', 'Supplier'], default: 'Distributor' },
    distributor: { type: mongoose.Schema.Types.ObjectId, ref: 'Distributor', default: null, index: true },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', default: null, index: true },
    invoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', default: null, index: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', default: null },
    paymentType: {
      type: String,
      enum: ['Advance', 'Invoice Payment', 'Partial Payment', 'Supplier Payment', 'Refund'],
      default: 'Invoice Payment',
    },
    amount: { type: Number, required: true, min: 0.01 },
    paymentMode: { type: String, enum: PAYMENT_MODES, default: 'NEFT' },
    referenceNumber: { type: String, trim: true, default: '' },
    paymentDate: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['Verified', 'Pending', 'Failed', 'Reversed'],
      default: 'Verified',
    },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Payment', paymentSchema);
