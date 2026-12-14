const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    recipientUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    recipientRole: { type: String, default: null, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    category: {
      type: String,
      enum: ['ORDER', 'DISTRIBUTOR', 'INVENTORY', 'PAYMENT', 'SHIPMENT', 'SYSTEM'],
      default: 'SYSTEM',
    },
    link: { type: String, default: '' },
    isRead: { type: Boolean, default: false, index: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Notification', notificationSchema);
