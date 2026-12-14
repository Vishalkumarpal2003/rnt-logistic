const mongoose = require('mongoose');

const returnItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    productName: String,
    sku: String,
    unitName: String,
    conversionToBase: Number,
    quantity: { type: Number, required: true, min: 1 },
    baseQuantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true },
    gstRate: { type: Number, default: 12 },
    lineTotal: { type: Number, required: true },
    condition: { type: String, enum: ['Resalable', 'Damaged'], default: 'Resalable' },
  },
  { _id: false }
);

const returnSchema = new mongoose.Schema(
  {
    returnNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    invoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', default: null },
    distributor: { type: mongoose.Schema.Types.ObjectId, ref: 'Distributor', required: true, index: true },
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true },
    noteType: {
      type: String,
      enum: ['Credit Note', 'Debit Note', 'Sales Return'],
      default: 'Credit Note',
    },
    items: { type: [returnItemSchema], required: true },
    reason: { type: String, required: true },
    subtotal: { type: Number, required: true },
    taxAmount: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    status: {
      type: String,
      enum: ['Requested', 'Approved', 'Received', 'Settled', 'Rejected'],
      default: 'Requested',
      index: true,
    },
    inspectionNotes: { type: String, default: '' },
    processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    settledAt: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Return', returnSchema);
