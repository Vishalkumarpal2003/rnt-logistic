const mongoose = require('mongoose');

const trackingEventSchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    location: { type: String, default: '' },
    remarks: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: false }
);

const shipmentSchema = new mongoose.Schema(
  {
    shipmentNumber: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    invoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice', default: null },
    distributor: { type: mongoose.Schema.Types.ObjectId, ref: 'Distributor', required: true, index: true },
    warehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true },
    vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    transportCompany: { type: String, required: true },
    driverName: { type: String, required: true },
    driverPhone: { type: String, required: true },
    lrNumber: { type: String, required: true, uppercase: true, trim: true },
    dispatchDate: { type: Date, default: Date.now },
    estimatedDelivery: { type: Date },
    deliveredDate: { type: Date },
    destination: { type: String, required: true },
    freightCharges: { type: Number, default: 0, min: 0 },
    totalPackages: { type: Number, default: 1, min: 1 },
    weightKg: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['Assigned', 'Dispatched', 'In Transit', 'Out for Delivery', 'Delivered', 'Shortage/Damaged', 'Returned'],
      default: 'Dispatched',
      index: true,
    },
    podSignedBy: { type: String, default: '' },
    podUrl: { type: String, default: '' },
    podNotes: { type: String, default: '' },
    shortageReported: { type: Boolean, default: false },
    shortageUnits: { type: Number, default: 0 },
    damageUnits: { type: Number, default: 0 },
    damageNotes: { type: String, default: '' },
    trackingEvents: { type: [trackingEventSchema], default: [] },
    dispatchedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Shipment', shipmentSchema);
