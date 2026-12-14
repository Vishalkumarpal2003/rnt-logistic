const { Inventory, StockMovement, Product } = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { createNotification } = require('./auditService');

async function getOrCreateInventory(productId, warehouseId, session = null) {
  let inv = await Inventory.findOne({ product: productId, warehouse: warehouseId }).session(session);
  if (!inv) {
    const product = await Product.findById(productId).session(session);
    const created = await Inventory.create(
      [
        {
          product: productId,
          warehouse: warehouseId,
          openingStock: 0,
          purchaseInward: 0,
          salesOutward: 0,
          reservedStock: 0,
          availableStock: 0,
          damagedStock: 0,
          reorderLevel: product?.lowStockThreshold || 100,
        },
      ],
      session ? { session } : {}
    );
    inv = created[0];
  }
  return inv;
}

async function getProductTotalStock(productId) {
  const rows = await Inventory.find({ product: productId });
  return rows.reduce(
    (acc, r) => {
      acc.available += r.availableStock;
      acc.reserved += r.reservedStock;
      acc.damaged += r.damagedStock;
      return acc;
    },
    { available: 0, reserved: 0, damaged: 0 }
  );
}

async function maybeNotifyLowStock(inv, product, session = null) {
  if (inv.availableStock <= inv.reorderLevel) {
    await createNotification(
      {
        recipientRole: 'Inventory Manager',
        title: `Low Stock Alert: ${product?.sku || 'Product'}`,
        message: `${product?.name || 'Item'} available stock (${inv.availableStock} base units) fell to/below reorder level (${inv.reorderLevel}).`,
        category: 'INVENTORY',
        link: '/admin/inventory',
        metadata: { productId: inv.product, warehouseId: inv.warehouse, availableStock: inv.availableStock },
      },
      session
    );
  }
}

async function reserveStock({ productId, warehouseId, qtyInBaseUnits, unitName, displayQty, referenceId, referenceNumber, userId, session }) {
  const inv = await getOrCreateInventory(productId, warehouseId, session);
  const product = await Product.findById(productId).session(session);
  if (inv.availableStock < qtyInBaseUnits) {
    throw new AppError(
      `Insufficient available stock for ${product?.name || productId} (${product?.sku || ''}). Requested: ${qtyInBaseUnits} ${product?.baseUnitName || 'units'}, Available: ${inv.availableStock}.`,
      400
    );
  }
  inv.reservedStock += qtyInBaseUnits;
  inv.recalculateAvailable();
  inv.lastMovementAt = new Date();
  await inv.save({ session });

  await StockMovement.create(
    [
      {
        product: productId,
        warehouse: warehouseId,
        type: 'RESERVE',
        quantityInBaseUnits: qtyInBaseUnits,
        unitName,
        displayQuantity: displayQty,
        balanceAfter: inv.availableStock,
        referenceType: 'Order',
        referenceId,
        referenceNumber,
        performedBy: userId,
        notes: `Stock reserved for order ${referenceNumber}`,
      },
    ],
    session ? { session } : {}
  );

  await maybeNotifyLowStock(inv, product, session);
  return inv;
}

async function releaseReservedStock({ productId, warehouseId, qtyInBaseUnits, referenceId, referenceNumber, userId, reason, session }) {
  const inv = await getOrCreateInventory(productId, warehouseId, session);
  const releaseAmt = Math.min(inv.reservedStock, qtyInBaseUnits);
  if (releaseAmt <= 0) return inv;

  inv.reservedStock -= releaseAmt;
  inv.recalculateAvailable();
  inv.lastMovementAt = new Date();
  await inv.save({ session });

  await StockMovement.create(
    [
      {
        product: productId,
        warehouse: warehouseId,
        type: 'RELEASE_RESERVE',
        quantityInBaseUnits: releaseAmt,
        balanceAfter: inv.availableStock,
        referenceType: 'Order',
        referenceId,
        referenceNumber,
        performedBy: userId,
        notes: reason || `Reserved stock released for ${referenceNumber}`,
      },
    ],
    session ? { session } : {}
  );
  return inv;
}

async function commitSalesOutward({ productId, warehouseId, qtyInBaseUnits, unitName, displayQty, referenceId, referenceNumber, userId, session }) {
  const inv = await getOrCreateInventory(productId, warehouseId, session);
  const product = await Product.findById(productId).session(session);

  if (inv.reservedStock >= qtyInBaseUnits) {
    inv.reservedStock -= qtyInBaseUnits;
  } else {
    const shortfall = qtyInBaseUnits - inv.reservedStock;
    if (inv.availableStock < shortfall) {
      throw new AppError(`Insufficient stock to dispatch ${product?.name || productId}`, 400);
    }
    inv.reservedStock = 0;
  }
  inv.salesOutward += qtyInBaseUnits;
  inv.recalculateAvailable();
  inv.lastMovementAt = new Date();
  await inv.save({ session });

  if (product) {
    product.totalSoldUnits = (product.totalSoldUnits || 0) + qtyInBaseUnits;
    await product.save({ session });
  }

  await StockMovement.create(
    [
      {
        product: productId,
        warehouse: warehouseId,
        type: 'SALES_OUTWARD',
        quantityInBaseUnits: qtyInBaseUnits,
        unitName,
        displayQuantity: displayQty,
        balanceAfter: inv.availableStock,
        referenceType: 'Order',
        referenceId,
        referenceNumber,
        performedBy: userId,
        notes: `Dispatched against order ${referenceNumber}`,
      },
    ],
    session ? { session } : {}
  );

  await maybeNotifyLowStock(inv, product, session);
  return inv;
}

async function recordPurchaseInward({ productId, warehouseId, qtyInBaseUnits, damagedQtyInBase = 0, unitName, displayQty, referenceId, referenceNumber, userId, session }) {
  const inv = await getOrCreateInventory(productId, warehouseId, session);
  inv.purchaseInward += qtyInBaseUnits;
  if (damagedQtyInBase > 0) {
    inv.damagedStock += damagedQtyInBase;
  }
  inv.recalculateAvailable();
  inv.lastMovementAt = new Date();
  await inv.save({ session });

  await StockMovement.create(
    [
      {
        product: productId,
        warehouse: warehouseId,
        type: 'PURCHASE_INWARD',
        quantityInBaseUnits: qtyInBaseUnits,
        unitName,
        displayQuantity: displayQty,
        balanceAfter: inv.availableStock,
        referenceType: 'GoodsReceipt',
        referenceId,
        referenceNumber,
        performedBy: userId,
        notes: `Goods receipt confirmed (${referenceNumber})`,
      },
    ],
    session ? { session } : {}
  );
  return inv;
}

async function transferStock({ productId, fromWarehouseId, toWarehouseId, qtyInBaseUnits, userId, notes = '', session }) {
  if (String(fromWarehouseId) === String(toWarehouseId)) {
    throw new AppError('Source and destination warehouses must be different', 400);
  }
  const src = await getOrCreateInventory(productId, fromWarehouseId, session);
  if (src.availableStock < qtyInBaseUnits) {
    throw new AppError(`Insufficient available stock in source warehouse (${src.availableStock} available)`, 400);
  }
  const dst = await getOrCreateInventory(productId, toWarehouseId, session);

  src.salesOutward += qtyInBaseUnits;
  src.recalculateAvailable();
  src.lastMovementAt = new Date();
  await src.save({ session });

  dst.purchaseInward += qtyInBaseUnits;
  dst.recalculateAvailable();
  dst.lastMovementAt = new Date();
  await dst.save({ session });

  const refNum = `TRF-${Date.now().toString().slice(-6)}`;
  await StockMovement.create(
    [
      {
        product: productId,
        warehouse: fromWarehouseId,
        targetWarehouse: toWarehouseId,
        type: 'TRANSFER_OUT',
        quantityInBaseUnits: qtyInBaseUnits,
        balanceAfter: src.availableStock,
        referenceType: 'StockTransfer',
        referenceNumber: refNum,
        performedBy: userId,
        notes: notes || `Transferred to warehouse ${toWarehouseId}`,
      },
      {
        product: productId,
        warehouse: toWarehouseId,
        targetWarehouse: fromWarehouseId,
        type: 'TRANSFER_IN',
        quantityInBaseUnits: qtyInBaseUnits,
        balanceAfter: dst.availableStock,
        referenceType: 'StockTransfer',
        referenceNumber: refNum,
        performedBy: userId,
        notes: notes || `Received from warehouse ${fromWarehouseId}`,
      },
    ],
    session ? { session, ordered: true } : {}
  );

  return { source: src, destination: dst, transferRef: refNum };
}

module.exports = {
  getOrCreateInventory,
  getProductTotalStock,
  reserveStock,
  releaseReservedStock,
  commitSalesOutward,
  recordPurchaseInward,
  transferStock,
};
