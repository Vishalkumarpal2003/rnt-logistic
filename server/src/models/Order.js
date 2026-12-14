const mongoose = require('mongoose');
const { ORDER_STATUSES, PAYMENT_TERMS } = require('../utils/constants');

const orderTimelineSchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    note: { type: String, default: '' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    distributor: { type: mongoose.Schema.Types.ObjectId, ref: 'Distributor', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true },
    billingAddress: {
      line1: String,
      line2: String,
      city: String,
      state: String,
      pincode: String,
    },
    shippingAddress: {
      label: String,
      line1: String,
      line2: String,
      city: String,
      state: String,
      pincode: String,
      contactName: String,
      contactPhone: String,
    },
    distributorGstin: { type: String, required: true },
    itemsCount: { type: Number, default: 0 },
    totalBaseUnits: { type: Number, default: 0 },
    subtotal: { type: Number, required: true, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    taxableAmount: { type: Number, required: true, min: 0 },
    cgst: { type: Number, default: 0 },
    sgst: { type: Number, default: 0 },
    igst: { type: Number, default: 0 },
    totalGst: { type: Number, default: 0 },
    freightCharges: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: 'Pending',
      index: true,
    },
    paymentTerms: { type: String, enum: PAYMENT_TERMS, default: 'Net 30' },
    deliveryPreference: {
      type: String,
      enum: ['Standard Road Transport', 'Express Fleet', 'Self Pickup', 'Priority Dispatch'],
      default: 'Standard Road Transport',
    },
    creditChecked: { type: Boolean, default: false },
    stockReserved: { type: Boolean, default: false },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    rejectionReason: { type: String, default: '' },
    invoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', default: null },
    shipment: { type: mongoose.Schema.Types.ObjectId, ref: 'Shipment', default: null },
    notes: { type: String, default: '' },
    timeline: { type: [orderTimelineSchema], default: [] },
  },
  { timestamps: true }
);

orderSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Order', orderSchema);
