const mongoose = require('mongoose');

const productUnitSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    unitName: { type: String, required: true, trim: true },
    unitLevel: { type: Number, default: 1 },
    parentUnitName: { type: String, default: 'Piece' },
    unitsPerParent: { type: Number, default: 1, min: 1 },
    conversionToBase: { type: Number, required: true, min: 1 },
    unitWholesalePrice: { type: Number, min: 0 },
    barcode: { type: String, trim: true, default: '' },
    weightKg: { type: Number, default: 0 },
    isDefaultOrderUnit: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

productUnitSchema.index({ product: 1, unitName: 1 }, { unique: true });

module.exports = mongoose.model('ProductUnit', productUnitSchema);
