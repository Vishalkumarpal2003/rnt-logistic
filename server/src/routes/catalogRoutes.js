const express = require('express');
const { Brand, Category, Product, ProductUnit, Inventory } = require('../models');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { ROLES } = require('../utils/constants');
const { slugify } = require('../utils/sequence');
const { getDistributorBasePrice } = require('../services/pricingService');
const { logAudit } = require('../services/auditService');

const router = express.Router();

// ==================== BRANDS ====================
router.get(
  '/brands',
  asyncHandler(async (req, res) => {
    const filter = req.query.includeInactive === 'true' ? {} : { isActive: true };
    const brands = await Brand.find(filter).sort({ sortOrder: 1, name: 1 });
    res.json({ success: true, data: brands });
  })
);

router.post(
  '/brands',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.INVENTORY_MANAGER),
  asyncHandler(async (req, res) => {
    const { name, code, logo, description, manufacturer, isFeatured, sortOrder } = req.body;
    const brand = await Brand.create({
      name,
      slug: slugify(name),
      code: (code || name.slice(0, 4)).toUpperCase(),
      logo,
      description,
      manufacturer,
      isFeatured,
      sortOrder,
    });
    await logAudit({ user: req.user, action: 'CREATE_BRAND', entityType: 'Brand', entityId: brand._id, description: `Created brand ${brand.name}` });
    res.status(201).json({ success: true, data: brand });
  })
);

router.put(
  '/brands/:id',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.INVENTORY_MANAGER),
  asyncHandler(async (req, res) => {
    const updates = { ...req.body };
    if (updates.name) updates.slug = slugify(updates.name);
    const brand = await Brand.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!brand) throw new AppError('Brand not found', 404);
    res.json({ success: true, data: brand });
  })
);

router.delete(
  '/brands/:id',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const count = await Product.countDocuments({ brand: req.params.id });
    if (count > 0) throw new AppError('Cannot delete brand with active products', 400);
    await Brand.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Brand deleted' });
  })
);

// ==================== CATEGORIES ====================
router.get(
  '/categories',
  asyncHandler(async (req, res) => {
    const filter = req.query.includeInactive === 'true' ? {} : { isActive: true };
    const categories = await Category.find(filter).populate('parent', 'name slug').sort({ sortOrder: 1, name: 1 });
    res.json({ success: true, data: categories });
  })
);

router.post(
  '/categories',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.INVENTORY_MANAGER),
  asyncHandler(async (req, res) => {
    const { name, parent, image, icon, description, defaultGstRate, defaultHsnCode, isFeatured, sortOrder } = req.body;
    const category = await Category.create({
      name,
      slug: slugify(name),
      parent: parent || null,
      image,
      icon,
      description,
      defaultGstRate,
      defaultHsnCode,
      isFeatured,
      sortOrder,
    });
    await logAudit({ user: req.user, action: 'CREATE_CATEGORY', entityType: 'Category', entityId: category._id, description: `Created category ${category.name}` });
    res.status(201).json({ success: true, data: category });
  })
);

router.put(
  '/categories/:id',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.INVENTORY_MANAGER),
  asyncHandler(async (req, res) => {
    const updates = { ...req.body };
    if (updates.name) updates.slug = slugify(updates.name);
    if (updates.parent === '') updates.parent = null;
    const category = await Category.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!category) throw new AppError('Category not found', 404);
    res.json({ success: true, data: category });
  })
);

router.delete(
  '/categories/:id',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const count = await Product.countDocuments({ category: req.params.id });
    if (count > 0) throw new AppError('Cannot delete category with assigned products', 400);
    await Category.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Category deleted' });
  })
);

// ==================== PRODUCTS & SEARCH ====================
async function enrichProducts(products, distributor = null) {
  const productIds = products.map((p) => p._id);
  const [units, inventories] = await Promise.all([
    ProductUnit.find({ product: { $in: productIds }, isActive: true }).sort({ conversionToBase: 1 }),
    Inventory.find({ product: { $in: productIds } }),
  ]);

  const unitMap = new Map();
  units.forEach((u) => {
    const key = String(u.product);
    if (!unitMap.has(key)) unitMap.set(key, []);
    unitMap.get(key).push(u);
  });

  const stockMap = new Map();
  inventories.forEach((inv) => {
    const key = String(inv.product);
    const curr = stockMap.get(key) || { available: 0, reserved: 0, damaged: 0 };
    curr.available += inv.availableStock;
    curr.reserved += inv.reservedStock;
    curr.damaged += inv.damagedStock;
    stockMap.set(key, curr);
  });

  return products.map((p) => {
    const obj = p.toObject ? p.toObject({ flattenMaps: true }) : { ...p };
    const pUnits = unitMap.get(String(p._id)) || [];
    const stock = stockMap.get(String(p._id)) || { available: 0, reserved: 0, damaged: 0 };
    const { basePrice, tierDiscountPct } = getDistributorBasePrice(obj, distributor);
    const effectiveBasePrice = Number((basePrice * (1 - tierDiscountPct / 100)).toFixed(2));
    return {
      ...obj,
      units: pUnits,
      stockSummary: stock,
      distributorPricing: {
        basePrice,
        tierDiscountPct,
        effectiveBasePrice,
        tier: distributor?.priceTier || 'Standard',
      },
    };
  });
}

// GET /api/catalog/search-suggestions?q=...
router.get(
  '/search-suggestions',
  asyncHandler(async (req, res) => {
    const q = (req.query.q || '').trim();
    if (!q) return res.json({ success: true, data: [] });
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const products = await Product.find({
      isActive: true,
      $or: [{ name: regex }, { sku: regex }, { tags: regex }],
    })
      .select('name slug sku images wholesalePrice brand category')
      .populate('brand', 'name')
      .populate('category', 'name')
      .limit(8);
    res.json({ success: true, data: products });
  })
);

// GET /api/catalog/products
router.get(
  '/products',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const {
      q,
      brand,
      category,
      minPrice,
      maxPrice,
      inStock,
      bestSeller,
      recommended,
      featured,
      sort = 'newest',
      page = 1,
      limit = 24,
      includeInactive,
    } = req.query;

    const filter = includeInactive === 'true' ? {} : { isActive: true };

    if (q && q.trim()) {
      const regex = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { sku: regex }, { shortDescription: regex }, { tags: regex }];
    }

    if (brand) {
      const brandDocs = await Brand.find({
        $or: [{ slug: { $in: brand.split(',') } }, { _id: { $in: brand.split(',').filter((x) => /^[0-9a-fA-F]{24}$/.test(x)) } }],
      });
      if (brandDocs.length) filter.brand = { $in: brandDocs.map((b) => b._id) };
    }

    if (category) {
      const catDocs = await Category.find({
        $or: [{ slug: { $in: category.split(',') } }, { _id: { $in: category.split(',').filter((x) => /^[0-9a-fA-F]{24}$/.test(x)) } }],
      });
      if (catDocs.length) filter.category = { $in: catDocs.map((c) => c._id) };
    }

    if (minPrice || maxPrice) {
      filter.wholesalePrice = {};
      if (minPrice) filter.wholesalePrice.$gte = Number(minPrice);
      if (maxPrice) filter.wholesalePrice.$lte = Number(maxPrice);
    }

    if (bestSeller === 'true') filter.isBestSeller = true;
    if (recommended === 'true') filter.isRecommended = true;
    if (featured === 'true') filter.isFeatured = true;

    const sortMap = {
      newest: { createdAt: -1 },
      price_asc: { wholesalePrice: 1 },
      price_desc: { wholesalePrice: -1 },
      popular: { totalSoldUnits: -1 },
      name_asc: { name: 1 },
    };
    const sortQuery = sortMap[sort] || sortMap.newest;

    const skip = (Number(page) - 1) * Number(limit);
    const [products, total] = await Promise.all([
      Product.find(filter)
        .populate('brand', 'name slug code')
        .populate('category', 'name slug')
        .sort(sortQuery)
        .skip(skip)
        .limit(Number(limit)),
      Product.countDocuments(filter),
    ]);

    let enriched = await enrichProducts(products, req.distributor);
    if (inStock === 'true') {
      enriched = enriched.filter((p) => p.stockSummary.available > 0);
    }

    res.json({
      success: true,
      data: enriched,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        pages: Math.ceil(total / Number(limit)),
      },
    });
  })
);

// GET /api/catalog/products/:idOrSlug
router.get(
  '/products/:idOrSlug',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const val = req.params.idOrSlug;
    const query = /^[0-9a-fA-F]{24}$/.test(val) ? { _id: val } : { slug: val };
    const product = await Product.findOne(query)
      .populate('brand', 'name slug code logo')
      .populate('category', 'name slug');
    if (!product) throw new AppError('Product not found', 404);

    const [enriched] = await enrichProducts([product], req.distributor);
    const relatedDocs = await Product.find({
      _id: { $ne: product._id },
      isActive: true,
      $or: [{ category: product.category._id }, { brand: product.brand._id }],
    })
      .populate('brand', 'name slug')
      .populate('category', 'name slug')
      .limit(6);

    const related = await enrichProducts(relatedDocs, req.distributor);
    res.json({ success: true, data: enriched, related });
  })
);

// POST /api/catalog/products
router.post(
  '/products',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.INVENTORY_MANAGER),
  asyncHandler(async (req, res) => {
    const { units = [], ...body } = req.body;
    const product = await Product.create({
      ...body,
      slug: body.slug || `${slugify(body.name)}-${slugify(body.sku)}`,
    });

    if (Array.isArray(units) && units.length > 0) {
      await ProductUnit.insertMany(
        units.map((u, idx) => ({
          ...u,
          product: product._id,
          unitLevel: u.unitLevel || idx + 1,
        }))
      );
    } else {
      // Create default Piece & Box unit conversions
      await ProductUnit.insertMany([
        {
          product: product._id,
          unitName: product.baseUnitName || 'Piece',
          unitLevel: 1,
          parentUnitName: product.baseUnitName || 'Piece',
          unitsPerParent: 1,
          conversionToBase: 1,
          unitWholesalePrice: product.wholesalePrice,
          isDefaultOrderUnit: false,
        },
        {
          product: product._id,
          unitName: 'Box',
          unitLevel: 2,
          parentUnitName: product.baseUnitName || 'Piece',
          unitsPerParent: 10,
          conversionToBase: 10,
          unitWholesalePrice: Number((product.wholesalePrice * 10).toFixed(2)),
          isDefaultOrderUnit: true,
        },
        {
          product: product._id,
          unitName: 'Carton',
          unitLevel: 3,
          parentUnitName: 'Box',
          unitsPerParent: 20,
          conversionToBase: 200,
          unitWholesalePrice: Number((product.wholesalePrice * 200 * 0.96).toFixed(2)),
          isDefaultOrderUnit: false,
        },
      ]);
    }

    await logAudit({ user: req.user, action: 'CREATE_PRODUCT', entityType: 'Product', entityId: product._id, description: `Created product ${product.name} (${product.sku})` });
    const [enriched] = await enrichProducts([product]);
    res.status(201).json({ success: true, data: enriched });
  })
);

// PUT /api/catalog/products/:id
router.put(
  '/products/:id',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.INVENTORY_MANAGER),
  asyncHandler(async (req, res) => {
    const { units, ...updates } = req.body;
    const product = await Product.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true })
      .populate('brand', 'name slug code')
      .populate('category', 'name slug');
    if (!product) throw new AppError('Product not found', 404);

    if (Array.isArray(units)) {
      await ProductUnit.deleteMany({ product: product._id });
      if (units.length > 0) {
        await ProductUnit.insertMany(units.map((u) => ({ ...u, product: product._id })));
      }
    }

    await logAudit({ user: req.user, action: 'UPDATE_PRODUCT', entityType: 'Product', entityId: product._id, description: `Updated product ${product.sku}` });
    const [enriched] = await enrichProducts([product]);
    res.json({ success: true, data: enriched });
  })
);

// DELETE /api/catalog/products/:id
router.delete(
  '/products/:id',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) throw new AppError('Product not found', 404);
    await ProductUnit.deleteMany({ product: product._id });
    await Inventory.deleteMany({ product: product._id });
    res.json({ success: true, message: 'Product deleted' });
  })
);

// ProductUnit management endpoints
router.post(
  '/products/:id/units',
  protect,
  authorize(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.INVENTORY_MANAGER),
  asyncHandler(async (req, res) => {
    const unit = await ProductUnit.create({ ...req.body, product: req.params.id });
    res.status(201).json({ success: true, data: unit });
  })
);

module.exports = router;
