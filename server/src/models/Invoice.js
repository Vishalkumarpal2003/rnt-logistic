const mongoose = require('mongoose');

const invoiceItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    productName: String,
    sku: String,
    hsnCode: String,
    unitName: String,
    quantity: Number,
    baseQuantity: Number,
    unitPrice: Number,
    discountAmount: Number,
    taxableAmount: Number,
    gstRate: Number,
    cgst: Number,
    sgst: Number,
    igst: Number,
    totalAmount: Number,
  },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    invoiceDate: { type: Date, default: Date.now },
    dueDate: { type: Date, required: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true, index: true },
    distributor: { type: mongoose.Schema.Types.ObjectId, ref: 'Distributor', required: true, index: true },
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true },
    companySnapshot: {
      name: String,
      gstin: String,
      pan: String,
      address: String,
      state: String,
      email: String,
      phone: String,
      bankDetails: {
        bankName: String,
        accountNumber: String,
        ifsc: String,
        branch: String,
      },
    },
    distributorSnapshot: {
      companyName: String,
      gstin: String,
      billingAddress: String,
      shippingAddress: String,
      state: String,
    },
    isInterState: { type: Boolean, default: false },
    items: { type: [invoiceItemSchema], required: true },
    subtotal: { type: Number, required: true },
    discountTotal: { type: Number, default: 0 },
    taxableTotal: { type: Number, required: true },
    cgstTotal: { type: Number, default: 0 },
    sgstTotal: { type: Number, default: 0 },
    igstTotal: { type: Number, default: 0 },
    roundOff: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    amountInWords: { type: String, required: true },
    paidAmount: { type: Number, default: 0 },
    balanceDue: { type: Number, required: true },
    paymentStatus: {
      type: String,
      enum: ['Unpaid', 'Partial', 'Paid', 'Overdue'],
      default: 'Unpaid',
      index: true,
    },
    notes: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Invoice', invoiceSchema);
