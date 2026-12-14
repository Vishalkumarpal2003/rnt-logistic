const mongoose = require('mongoose');

const vehicleSchema = new mongoose.Schema(
  {
    vehicleNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    vehicleType: {
      type: String,
      enum: ['LCV', '14ft Truck', '17ft Truck', '20ft Container', 'Tempo', 'Cargo Van'],
      default: '14ft Truck',
    },
    capacityKg: { type: Number, default: 3500 },
    transportCompany: { type: String, required: true, trim: true },
    driverName: { type: String, required: true, trim: true },
    driverPhone: { type: String, required: true, trim: true },
    driverLicense: { type: String, trim: true, default: '' },
    rcExpiry: { type: Date },
    status: {
      type: String,
      enum: ['Available', 'On Trip', 'Maintenance', 'Inactive'],
      default: 'Available',
      index: true,
    },
    currentLocation: { type: String, default: 'Central Hub' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Vehicle', vehicleSchema);
