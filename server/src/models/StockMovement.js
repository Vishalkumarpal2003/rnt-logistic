const mongoose = require('mongoose');

const stockMovementSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    targetWarehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', default: null },
    type: {
      type: String,
      enum: [
        'OPENING',
        'PURCHASE_INWARD',
        'RESERVE',
        'RELEASE_RESERVE',
        'SALES_OUTWARD',
        'TRANSFER_OUT',
        'TRANSFER_IN',
        'DAMAGE',
        'RETURN_INWARD',
        'ADJUSTMENT',
      ],
      required: true,
      index: true,
    },
    quantityInBaseUnits: { type: Number, required: true },
    unitName: { type: String, default: 'Piece' },
    displayQuantity: { type: Number, default: 0 },
    balanceAfter: { type: Number, default: 0 },
    referenceType: { type: String, default: '' },
    referenceId: { type: mongoose.Schema.Types.ObjectId, default: null },
    referenceNumber: { type: String, default: '' },
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

stockMovementSchema.index({ createdAt: -1 });

module.exports = mongoose.model('StockMovement', stockMovementSchema);
