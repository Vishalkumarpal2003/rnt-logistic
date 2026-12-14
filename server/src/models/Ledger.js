const mongoose = require('mongoose');

const ledgerSchema = new mongoose.Schema(
  {
    distributor: { type: mongoose.Schema.Types.ObjectId, ref: 'Distributor', required: true, index: true },
    transactionDate: { type: Date, default: Date.now, index: true },
    entryType: {
      type: String,
      enum: ['OPENING_BALANCE', 'INVOICE', 'PAYMENT', 'ADVANCE', 'CREDIT_NOTE', 'DEBIT_NOTE', 'ADJUSTMENT'],
      required: true,
    },
    referenceType: { type: String, default: '' },
    referenceId: { type: mongoose.Schema.Types.ObjectId, default: null },
    referenceNumber: { type: String, default: '' },
    debit: { type: Number, default: 0, min: 0 },
    credit: { type: Number, default: 0, min: 0 },
    runningBalance: { type: Number, required: true },
    description: { type: String, required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

ledgerSchema.index({ distributor: 1, transactionDate: -1, createdAt: -1 });

module.exports = mongoose.model('Ledger', ledgerSchema);
