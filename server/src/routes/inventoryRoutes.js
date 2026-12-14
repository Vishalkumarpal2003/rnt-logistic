const express = require('express');
const { Warehouse, Inventory, StockMovement, Product } = require('../models');
const { protect, authorize, requireAdminAccess } = require('../middleware/auth');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { ROLES } = require('../utils/constants');
const { withTransaction } = require('../config/db');
const { getOrCreateInventory, transferStock } = require('../services/inventoryService');
const { logAudit } = require('../services/auditService');

const router = express.Router();

// ==================== WAREHOUSES ====================
router.get(
  '/warehouses',
  protect,
  asyncHandler(async (req, res) => {
    const warehouses = await Warehouse.find().populate('manager', 'name email').sort({ isDefault: -1, name: 1 });
    res.json({ success: true, data: warehouses });
  })
);

router.post(
  '/warehouses',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.INVENTORY_MANAGER),
  asyncHandler(async (req, res) => {
    if (req.body.isDefault) {
      await Warehouse.updateMany({}, { isDefault: false });
    }
    const wh = await Warehouse.create(req.body);
    await logAudit({ user: req.user, action: 'CREATE_WAREHOUSE', entityType: 'Warehouse', entityId: wh._id, description: `Created warehouse ${wh.name}` });
    res.status(201).json({ success: true, data: wh });
  })
);

router.put(
  '/warehouses/:id',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.INVENTORY_MANAGER),
  asyncHandler(async (req, res) => {
    if (req.body.isDefault) {
      await Warehouse.updateMany({ _id: { $ne: req.params.id } }, { isDefault: false });
    }
    const wh = await Warehouse.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!wh) throw new AppError('Warehouse not found', 404);
    res.json({ success: true, data: wh });
  })
);

router.delete(
  '/warehouses/:id',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const stockCount = await Inventory.countDocuments({ warehouse: req.params.id, availableStock: { $gt: 0 } });
    if (stockCount > 0) throw new AppError('Cannot delete warehouse with positive stock', 400);
    await Warehouse.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Warehouse deleted' });
  })
);

// ==================== INVENTORY ====================
router.get(
  '/',
  protect,
  requireAdminAccess,
  asyncHandler(async (req, res) => {
    const { warehouse, lowStock, q } = req.query;
    const filter = {};
    if (warehouse) filter.warehouse = warehouse;

    let rows = await Inventory.find(filter)
      .populate({
        path: 'product',
        select: 'name sku baseUnitName defaultOrderUnit wholesalePrice lowStockThreshold brand category',
        populate: [
          { path: 'brand', select: 'name' },
          { path: 'category', select: 'name' },
        ],
      })
      .populate('warehouse', 'name code state')
      .sort({ updatedAt: -1 });

    rows = rows.filter((r) => r.product && r.warehouse);
    if (lowStock === 'true') {
      rows = rows.filter((r) => r.availableStock <= r.reorderLevel);
    }
    if (q && q.trim()) {
      const lower = q.trim().toLowerCase();
      rows = rows.filter(
        (r) => r.product.name.toLowerCase().includes(lower) || r.product.sku.toLowerCase().includes(lower)
      );
    }

    res.json({ success: true, data: rows });
  })
);

// POST /api/inventory/adjust (Opening stock / damage / manual adjustment)
router.post(
  '/adjust',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.INVENTORY_MANAGER),
  asyncHandler(async (req, res) => {
    const { productId, warehouseId, type, quantityInBaseUnits, binLocation, reorderLevel, notes } = req.body;
    const qty = Number(quantityInBaseUnits || 0);
    if (!productId || !warehouseId) throw new AppError('Product and warehouse are required', 400);

    const inv = await withTransaction(async (session) => {
      const record = await getOrCreateInventory(productId, warehouseId, session);
      if (type === 'OPENING') {
        record.openingStock += qty;
      } else if (type === 'DAMAGE') {
        if (record.availableStock < qty) throw new AppError('Damaged quantity exceeds available stock', 400);
        record.damagedStock += qty;
      } else if (type === 'ADJUSTMENT') {
        if (qty >= 0) {
          record.purchaseInward += qty;
        } else {
          if (record.availableStock < Math.abs(qty)) throw new AppError('Adjustment exceeds available stock', 400);
          record.salesOutward += Math.abs(qty);
        }
      } else {
        throw new AppError('Unsupported stock adjustment type', 400);
      }

      if (binLocation) record.binLocation = binLocation;
      if (reorderLevel !== undefined) record.reorderLevel = Number(reorderLevel);
      record.recalculateAvailable();
      record.lastMovementAt = new Date();
      await record.save({ session });

      await StockMovement.create(
        [
          {
            product: productId,
            warehouse: warehouseId,
            type,
            quantityInBaseUnits: Math.abs(qty),
            balanceAfter: record.availableStock,
            referenceType: 'ManualAdjustment',
            performedBy: req.user._id,
            notes: notes || `Inventory ${type} update`,
          },
        ],
        session ? { session } : {}
      );

      return record;
    });

    await logAudit({
      user: req.user,
      action: 'ADJUST_INVENTORY',
      entityType: 'Inventory',
      entityId: inv._id,
      description: `${type} (${qty} base units) for product ${productId}`,
    });

    res.json({ success: true, data: inv });
  })
);

// POST /api/inventory/transfer
router.post(
  '/transfer',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.INVENTORY_MANAGER),
  asyncHandler(async (req, res) => {
    const { productId, fromWarehouseId, toWarehouseId, quantityInBaseUnits, notes } = req.body;
    const qty = Number(quantityInBaseUnits || 0);
    if (qty <= 0) throw new AppError('Transfer quantity must be greater than zero', 400);

    const result = await withTransaction(async (session) =>
      transferStock({
        productId,
        fromWarehouseId,
        toWarehouseId,
        qtyInBaseUnits: qty,
        userId: req.user._id,
        notes,
        session,
      })
    );

    await logAudit({
      user: req.user,
      action: 'STOCK_TRANSFER',
      entityType: 'Inventory',
      entityId: productId,
      description: `Transferred ${qty} base units (${result.transferRef})`,
    });

    res.json({ success: true, data: result });
  })
);

// GET /api/inventory/movements
router.get(
  '/movements',
  protect,
  requireAdminAccess,
  asyncHandler(async (req, res) => {
    const { product, warehouse, type } = req.query;
    const filter = {};
    if (product) filter.product = product;
    if (warehouse) filter.warehouse = warehouse;
    if (type) filter.type = type;

    const movements = await StockMovement.find(filter)
      .populate('product', 'name sku baseUnitName')
      .populate('warehouse', 'name code')
      .populate('targetWarehouse', 'name code')
      .populate('performedBy', 'name role')
      .sort({ createdAt: -1 })
      .limit(150);

    res.json({ success: true, data: movements });
  })
);

module.exports = router;
