const mongoose = require('mongoose');

const settingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    companyName: { type: String, default: 'RNT Logistic Private Limited' },
    tagline: { type: String, default: 'India’s Premier B2B Wholesale Stationery Distribution Network' },
    gstin: { type: String, default: '27AAACR5055K1Z8' },
    pan: { type: String, default: 'AAACR5055K' },
    cin: { type: String, default: 'U63090MH2020PTC341209' },
    email: { type: String, default: 'orders@rntlogistic.in' },
    phone: { type: String, default: '+91 22 4890 7700' },
    address: { type: String, default: '9, Dharmatalla Road, Ghusuri, Howrah, Kolkata, West Bengal' },
    state: { type: String, default: 'West Bengal' },
    bankDetails: {
      bankName: { type: String, default: 'HDFC Bank Ltd' },
      accountNumber: { type: String, default: '50200048910234' },
      ifsc: { type: String, default: 'HDFC0000142' },
      branch: { type: String, default: 'Ghusuri Howrah Branch' },
    },
    defaultMinOrderValue: { type: Number, default: 5000 },
    defaultPaymentTerms: { type: String, default: 'Net 30' },
    defaultLowStockThreshold: { type: Number, default: 100 },
    enforceCreditLimit: { type: Boolean, default: true },
    orderPrefix: { type: String, default: 'RNT-ORD' },
    invoicePrefix: { type: String, default: 'RNT-INV' },
    poPrefix: { type: String, default: 'RNT-PO' },
    grnPrefix: { type: String, default: 'RNT-GRN' },
    shipmentPrefix: { type: String, default: 'RNT-SHP' },
    taxRules: {
      stationeryPaperGst: { type: Number, default: 12 },
      pensInstrumentsGst: { type: Number, default: 18 },
      officeElectronicsGst: { type: Number, default: 18 },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Setting', settingSchema);
