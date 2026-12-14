const express = require('express');
const { Cart, Product, ProductUnit, Warehouse, Inventory, OrderItem, Setting } = require('../models');
const { protect } = require('../middleware/auth');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { calculateLinePricing } = require('../services/pricingService');

const router = express.Router();

async function buildCartResponse(cart, distributor) {
  const defaultWarehouse =
    (distributor?.assignedWarehouse && (await Warehouse.findById(distributor.assignedWarehouse))) ||
    (await Warehouse.findOne({ isDefault: true })) ||
    (await Warehouse.findOne());
  const setting = await Setting.findOne({ key: 'global' });

  const warehouseState = defaultWarehouse?.state || setting?.state || 'Maharashtra';
  const distributorState = distributor?.billingAddress?.state || warehouseState;

  const enrichedItems = [];
  let subtotal = 0;
  let discountTotal = 0;
  let taxableTotal = 0;
  let cgstTotal = 0;
  let sgstTotal = 0;
  let igstTotal = 0;
  let totalAmount = 0;
  let totalBaseUnits = 0;

  for (const item of cart.items) {
    const product = await Product.findById(item.product).populate('brand', 'name').populate('category', 'name');
    if (!product || !product.isActive) continue;

    let unit = item.productUnit ? await ProductUnit.findById(item.productUnit) : null;
    if (!unit) {
      unit = await ProductUnit.findOne({ product: product._id, unitName: item.unitName });
    }
    const conversionToBase = unit?.conversionToBase || item.conversionToBase || 1;
    const invRows = await Inventory.find({ product: product._id });
    const availableStock = invRows.reduce((s, r) => s + r.availableStock, 0);

    const calc = calculateLinePricing({
      product,
      productUnit: unit || { conversionToBase },
      quantity: item.quantity,
      distributor,
      warehouseState,
      distributorState,
    });

    subtotal += calc.lineGross;
    discountTotal += calc.discountAmount;
    taxableTotal += calc.taxableAmount;
    cgstTotal += calc.cgst;
    sgstTotal += calc.sgst;
    igstTotal += calc.igst;
    totalAmount += calc.totalAmount;
    totalBaseUnits += calc.baseQuantity;

    enrichedItems.push({
      _id: item._id,
      product: {
        _id: product._id,
        name: product.name,
        slug: product.slug,
        sku: product.sku,
        hsnCode: product.hsnCode,
        gstRate: product.gstRate,
        images: product.images,
        brand: product.brand,
        baseUnitName: product.baseUnitName,
        minOrderQty: product.minOrderQty,
        minOrderUnitName: product.minOrderUnitName,
      },
      productUnit: unit?._id || null,
      unitName: unit?.unitName || item.unitName,
      conversionToBase,
      quantity: item.quantity,
      baseQuantity: calc.baseQuantity,
      availableStock,
      unitPrice: calc.unitPrice,
      discountAmount: calc.discountAmount,
      taxableAmount: calc.taxableAmount,
      cgst: calc.cgst,
      sgst: calc.sgst,
      igst: calc.igst,
      totalAmount: calc.totalAmount,
    });
  }

  const minOrderValue = distributor?.minOrderValue ?? setting?.defaultMinOrderValue ?? 5000;
  const roundedTotal = Number(totalAmount.toFixed(2));

  return {
    _id: cart._id,
    items: enrichedItems,
    summary: {
      itemsCount: enrichedItems.length,
      totalBaseUnits,
      subtotal: Number(subtotal.toFixed(2)),
      discountTotal: Number(discountTotal.toFixed(2)),
      taxableTotal: Number(taxableTotal.toFixed(2)),
      cgstTotal: Number(cgstTotal.toFixed(2)),
      sgstTotal: Number(sgstTotal.toFixed(2)),
      igstTotal: Number(igstTotal.toFixed(2)),
      totalGst: Number((cgstTotal + sgstTotal + igstTotal).toFixed(2)),
      totalAmount: roundedTotal,
      minOrderValue,
      meetsMinOrderValue: roundedTotal >= minOrderValue || enrichedItems.length === 0,
      isInterState: warehouseState.toLowerCase() !== distributorState.toLowerCase(),
    },
  };
}

// GET /api/cart
router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      cart = await Cart.create({ user: req.user._id, distributor: req.distributor?._id || null, items: [] });
    }
    const payload = await buildCartResponse(cart, req.distributor);
    res.json({ success: true, data: payload });
  })
);

// POST /api/cart/items
router.post(
  '/items',
  protect,
  asyncHandler(async (req, res) => {
    const { productId, productUnitId, unitName, quantity = 1 } = req.body;
    const product = await Product.findById(productId);
    if (!product || !product.isActive) throw new AppError('Product not found', 404);

    let unit = null;
    if (productUnitId) {
      unit = await ProductUnit.findById(productUnitId);
    } else if (unitName) {
      unit = await ProductUnit.findOne({ product: productId, unitName });
    } else {
      unit = await ProductUnit.findOne({ product: productId, isDefaultOrderUnit: true }) || (await ProductUnit.findOne({ product: productId }));
    }

    const resolvedUnitName = unit?.unitName || unitName || product.defaultOrderUnit || 'Box';
    const conversionToBase = unit?.conversionToBase || 1;
    const qty = Math.max(1, Number(quantity));

    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      cart = await Cart.create({ user: req.user._id, distributor: req.distributor?._id || null, items: [] });
    }

    const existing = cart.items.find(
      (i) => String(i.product) === String(productId) && i.unitName === resolvedUnitName
    );
    if (existing) {
      existing.quantity += qty;
      existing.conversionToBase = conversionToBase;
      existing.productUnit = unit?._id || null;
    } else {
      cart.items.push({
        product: productId,
        productUnit: unit?._id || null,
        unitName: resolvedUnitName,
        conversionToBase,
        quantity: qty,
      });
    }

    await cart.save();
    const payload = await buildCartResponse(cart, req.distributor);
    res.json({ success: true, data: payload });
  })
);

// PUT /api/cart/items/:itemId
router.put(
  '/items/:itemId',
  protect,
  asyncHandler(async (req, res) => {
    const { quantity, unitName, productUnitId } = req.body;
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) throw new AppError('Cart not found', 404);

    const item = cart.items.id(req.params.itemId);
    if (!item) throw new AppError('Cart item not found', 404);

    if (quantity !== undefined) {
      if (Number(quantity) <= 0) {
        cart.items.pull(req.params.itemId);
      } else {
        item.quantity = Number(quantity);
      }
    }

    if (unitName || productUnitId) {
      const unit = productUnitId
        ? await ProductUnit.findById(productUnitId)
        : await ProductUnit.findOne({ product: item.product, unitName });
      if (unit) {
        item.productUnit = unit._id;
        item.unitName = unit.unitName;
        item.conversionToBase = unit.conversionToBase;
      }
    }

    await cart.save();
    const payload = await buildCartResponse(cart, req.distributor);
    res.json({ success: true, data: payload });
  })
);

// DELETE /api/cart/items/:itemId
router.delete(
  '/items/:itemId',
  protect,
  asyncHandler(async (req, res) => {
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) throw new AppError('Cart not found', 404);
    cart.items.pull(req.params.itemId);
    await cart.save();
    const payload = await buildCartResponse(cart, req.distributor);
    res.json({ success: true, data: payload });
  })
);

// DELETE /api/cart
router.delete(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const cart = await Cart.findOne({ user: req.user._id });
    if (cart) {
      cart.items = [];
      await cart.save();
    }
    const payload = await buildCartResponse(cart || { _id: null, items: [] }, req.distributor);
    res.json({ success: true, data: payload });
  })
);

// POST /api/cart/reorder/:orderId
router.post(
  '/reorder/:orderId',
  protect,
  asyncHandler(async (req, res) => {
    const orderItems = await OrderItem.find({ order: req.params.orderId });
    if (!orderItems.length) throw new AppError('No items found in previous order', 404);

    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      cart = await Cart.create({ user: req.user._id, distributor: req.distributor?._id || null, items: [] });
    }

    for (const oi of orderItems) {
      const existing = cart.items.find(
        (i) => String(i.product) === String(oi.product) && i.unitName === oi.unitName
      );
      if (existing) {
        existing.quantity += oi.quantity;
      } else {
        cart.items.push({
          product: oi.product,
          productUnit: oi.productUnit,
          unitName: oi.unitName,
          conversionToBase: oi.conversionToBase,
          quantity: oi.quantity,
        });
      }
    }

    await cart.save();
    const payload = await buildCartResponse(cart, req.distributor);
    res.json({ success: true, message: 'Previous order items added to cart', data: payload });
  })
);

module.exports = router;
