const mongoose = require('mongoose');

const tierPriceSchema = new mongoose.Schema(
  {
    tier: { type: String, enum: ['Standard', 'Silver', 'Gold', 'Platinum'], required: true },
    pricePerBaseUnit: { type: Number, required: true, min: 0 },
    minQtyInBaseUnits: { type: Number, default: 1 },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    brand: { type: mongoose.Schema.Types.ObjectId, ref: 'Brand', required: true, index: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    hsnCode: { type: String, required: true, trim: true, default: '48201020' },
    gstRate: { type: Number, required: true, default: 12, enum: [0, 5, 12, 18, 28] },
    shortDescription: { type: String, default: '' },
    description: { type: String, default: '' },
    images: { type: [String], default: [] },
    specifications: {
      type: Map,
      of: String,
      default: {},
    },
    baseUnitName: { type: String, default: 'Piece', trim: true },
    defaultOrderUnit: { type: String, default: 'Box', trim: true },
    mrp: { type: Number, required: true, min: 0 },
    wholesalePrice: { type: Number, required: true, min: 0 },
    tierPricing: { type: [tierPriceSchema], default: [] },
    minOrderQty: { type: Number, default: 1, min: 1 },
    minOrderUnitName: { type: String, default: 'Box' },
    lowStockThreshold: { type: Number, default: 100 },
    tags: { type: [String], default: [] },
    isBestSeller: { type: Boolean, default: false, index: true },
    isRecommended: { type: Boolean, default: false, index: true },
    isFeatured: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
    ratingAverage: { type: Number, default: 4.6, min: 0, max: 5 },
    totalSoldUnits: { type: Number, default: 0 },
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', sku: 'text', shortDescription: 'text', tags: 'text' });

module.exports = mongoose.model('Product', productSchema);
