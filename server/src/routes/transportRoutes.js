const express = require('express');
const { Vehicle, Shipment, Order, OrderItem, Invoice } = require('../models');
const { protect, authorize, requireAdminAccess } = require('../middleware/auth');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { ROLES, ADMIN_ROLES } = require('../utils/constants');
const { withTransaction } = require('../config/db');
const { generateCode } = require('../utils/sequence');
const { commitSalesOutward } = require('../services/inventoryService');
const { createNotification, logAudit } = require('../services/auditService');

const router = express.Router();

// ==================== VEHICLES ====================
router.get(
  '/vehicles',
  protect,
  requireAdminAccess,
  asyncHandler(async (req, res) => {
    const vehicles = await Vehicle.find().sort({ createdAt: -1 });
    res.json({ success: true, data: vehicles });
  })
);

router.post(
  '/vehicles',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.TRANSPORT_MANAGER),
  asyncHandler(async (req, res) => {
    const vehicle = await Vehicle.create(req.body);
    await logAudit({ user: req.user, action: 'CREATE_VEHICLE', entityType: 'Vehicle', entityId: vehicle._id, description: `Added vehicle ${vehicle.vehicleNumber}` });
    res.status(201).json({ success: true, data: vehicle });
  })
);

router.put(
  '/vehicles/:id',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.TRANSPORT_MANAGER),
  asyncHandler(async (req, res) => {
    const vehicle = await Vehicle.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!vehicle) throw new AppError('Vehicle not found', 404);
    res.json({ success: true, data: vehicle });
  })
);

router.delete(
  '/vehicles/:id',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.TRANSPORT_MANAGER),
  asyncHandler(async (req, res) => {
    await Vehicle.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Vehicle deleted' });
  })
);

// ==================== SHIPMENTS ====================
router.get(
  '/shipments',
  protect,
  asyncHandler(async (req, res) => {
    const filter = {};
    if (!ADMIN_ROLES.includes(req.user.role)) {
      if (!req.distributor) return res.json({ success: true, data: [] });
      filter.distributor = req.distributor._id;
    }
    const shipments = await Shipment.find(filter)
      .populate('order', 'orderNumber status totalAmount')
      .populate('distributor', 'companyName code phone')
      .populate('vehicle', 'vehicleNumber vehicleType driverName driverPhone transportCompany')
      .populate('warehouse', 'name code city')
      .sort({ createdAt: -1 });
    res.json({ success: true, data: shipments });
  })
);

// Assign vehicle & dispatch order
router.post(
  '/shipments',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.TRANSPORT_MANAGER),
  asyncHandler(async (req, res) => {
    const {
      orderId,
      vehicleId,
      lrNumber,
      dispatchDate,
      estimatedDelivery,
      freightCharges = 0,
      totalPackages = 1,
      weightKg = 0,
      remarks = '',
    } = req.body;

    const shipment = await withTransaction(async (session) => {
      const order = await Order.findById(orderId).session(session);
      if (!order) throw new AppError('Order not found', 404);
      const vehicle = await Vehicle.findById(vehicleId).session(session);
      if (!vehicle) throw new AppError('Vehicle not found', 404);

      if (order.stockReserved) {
        const items = await OrderItem.find({ order: order._id }).session(session);
        for (const item of items) {
          await commitSalesOutward({
            productId: item.product,
            warehouseId: order.warehouse,
            qtyInBaseUnits: item.baseQuantity,
            unitName: item.unitName,
            displayQty: item.quantity,
            referenceId: order._id,
            referenceNumber: order.orderNumber,
            userId: req.user._id,
            session,
          });
          item.dispatchedQty = item.quantity;
          await item.save({ session });
        }
        order.stockReserved = false;
      }

      const destination = [order.shippingAddress?.city, order.shippingAddress?.state, order.shippingAddress?.pincode]
        .filter(Boolean)
        .join(', ');

      const invoice = await Invoice.findOne({ order: order._id }).session(session);

      const [created] = await Shipment.create(
        [
          {
            shipmentNumber: generateCode('RNT-SHP'),
            order: order._id,
            invoice: invoice?._id || null,
            distributor: order.distributor,
            warehouse: order.warehouse,
            vehicle: vehicle._id,
            transportCompany: vehicle.transportCompany,
            driverName: vehicle.driverName,
            driverPhone: vehicle.driverPhone,
            lrNumber: (lrNumber || generateCode('LR')).toUpperCase(),
            dispatchDate: dispatchDate || new Date(),
            estimatedDelivery: estimatedDelivery || new Date(Date.now() + 3 * 86400000),
            destination: destination || 'Distributor Destination',
            freightCharges: Number(freightCharges || 0),
            totalPackages: Number(totalPackages || 1),
            weightKg: Number(weightKg || 0),
            status: 'Dispatched',
            dispatchedBy: req.user._id,
            trackingEvents: [
              {
                status: 'Dispatched',
                location: 'Origin Warehouse',
                remarks: remarks || `Dispatched via ${vehicle.vehicleNumber} (${vehicle.transportCompany})`,
                updatedBy: req.user._id,
              },
            ],
          },
        ],
        session ? { session } : {}
      );

      vehicle.status = 'On Trip';
      await vehicle.save({ session });

      order.shipment = created._id;
      order.freightCharges = Number(freightCharges || 0);
      order.status = 'Dispatched';
      order.timeline.push({
        status: 'Dispatched',
        note: `Vehicle ${vehicle.vehicleNumber} assigned. LR No: ${created.lrNumber}`,
        updatedBy: req.user._id,
      });
      await order.save({ session });

      await createNotification(
        {
          recipientUser: order.user,
          title: `Order ${order.orderNumber} Dispatched`,
          message: `LR No: ${created.lrNumber} via ${vehicle.transportCompany} (${vehicle.vehicleNumber}). Driver: ${vehicle.driverName} (${vehicle.driverPhone}).`,
          category: 'SHIPMENT',
          link: `/account/orders/${order._id}`,
        },
        session
      );

      return created;
    });

    res.status(201).json({ success: true, data: shipment });
  })
);

// Update shipment tracking / POD / shortage & damage
router.patch(
  '/shipments/:id/tracking',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.TRANSPORT_MANAGER),
  asyncHandler(async (req, res) => {
    const {
      status,
      location = '',
      remarks = '',
      podSignedBy,
      podUrl,
      podNotes,
      shortageReported,
      shortageUnits,
      damageUnits,
      damageNotes,
    } = req.body;

    const shipment = await withTransaction(async (session) => {
      const shp = await Shipment.findById(req.params.id).session(session);
      if (!shp) throw new AppError('Shipment not found', 404);

      if (status) {
        shp.status = status;
        shp.trackingEvents.push({
          status,
          location,
          remarks: remarks || `Shipment marked ${status}`,
          updatedBy: req.user._id,
        });
      }

      if (podSignedBy !== undefined) shp.podSignedBy = podSignedBy;
      if (podUrl !== undefined) shp.podUrl = podUrl;
      if (podNotes !== undefined) shp.podNotes = podNotes;
      if (typeof shortageReported === 'boolean') shp.shortageReported = shortageReported;
      if (shortageUnits !== undefined) shp.shortageUnits = Number(shortageUnits);
      if (damageUnits !== undefined) shp.damageUnits = Number(damageUnits);
      if (damageNotes !== undefined) shp.damageNotes = damageNotes;

      if (status === 'Delivered') {
        shp.deliveredDate = new Date();
        await Vehicle.findByIdAndUpdate(shp.vehicle, { status: 'Available' }, session ? { session } : {});
        const order = await Order.findById(shp.order).session(session);
        if (order) {
          order.status = 'Delivered';
          order.timeline.push({
            status: 'Delivered',
            note: `Delivered at ${location || shp.destination}. Signed by: ${podSignedBy || 'Receiver'}`,
            updatedBy: req.user._id,
          });
          await order.save({ session });
        }
      } else if (status === 'In Transit' || status === 'Out for Delivery') {
        const order = await Order.findById(shp.order).session(session);
        if (order && order.status !== 'In Transit') {
          order.status = 'In Transit';
          order.timeline.push({
            status: 'In Transit',
            note: remarks || `Shipment in transit (${location})`,
            updatedBy: req.user._id,
          });
          await order.save({ session });
        }
      }

      await shp.save({ session });
      return shp;
    });

    res.json({ success: true, data: shipment });
  })
);

module.exports = router;
