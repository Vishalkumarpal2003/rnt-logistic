const mongoose = require('mongoose');

const cartItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    productUnit: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductUnit', default: null },
    unitName: { type: String, required: true, default: 'Box' },
    conversionToBase: { type: Number, required: true, min: 1, default: 1 },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: true }
);

const cartSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    distributor: { type: mongoose.Schema.Types.ObjectId, ref: 'Distributor', default: null },
    items: { type: [cartItemSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Cart', cartSchema);
