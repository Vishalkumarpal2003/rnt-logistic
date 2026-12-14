const mongoose = require('mongoose');

const inventorySchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true, index: true },
    openingStock: { type: Number, default: 0, min: 0 },
    purchaseInward: { type: Number, default: 0, min: 0 },
    salesOutward: { type: Number, default: 0, min: 0 },
    reservedStock: { type: Number, default: 0, min: 0 },
    availableStock: { type: Number, default: 0, min: 0 },
    damagedStock: { type: Number, default: 0, min: 0 },
    reorderLevel: { type: Number, default: 100, min: 0 },
    binLocation: { type: String, default: 'A-01' },
    lastMovementAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

inventorySchema.index({ product: 1, warehouse: 1 }, { unique: true });

inventorySchema.methods.recalculateAvailable = function recalculateAvailable() {
  const net = this.openingStock + this.purchaseInward - this.salesOutward - this.damagedStock - this.reservedStock;
  this.availableStock = Math.max(0, net);
  return this.availableStock;
};

module.exports = mongoose.model('Inventory', inventorySchema);
