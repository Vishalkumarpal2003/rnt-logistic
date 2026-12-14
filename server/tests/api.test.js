process.env.NODE_ENV = 'test';
process.env.USE_MEMORY_DB_FALLBACK = 'true';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const mongoose = require('mongoose');

const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const { seedDatabase } = require('../src/seed/seedData');
const { Inventory, Product, Warehouse, Distributor } = require('../src/models');

let replSet;
let adminToken;
let approvedDistToken;
let pendingDistToken;
let sampleProduct;
let sampleWarehouse;
let secondWarehouse;
let sampleVehicleId;

test.before(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await connectDB(replSet.getUri('rnt_test_db'));
  await seedDatabase(true);

  const adminLogin = await request(app).post('/api/auth/login').send({
    email: 'admin@rntlogistic.in',
    password: 'Password@123',
  });
  assert.equal(adminLogin.status, 200);
  adminToken = adminLogin.body.token;

  const distLogin = await request(app).post('/api/auth/login').send({
    email: 'distributor@mahalaxmi.in',
    password: 'Password@123',
  });
  assert.equal(distLogin.status, 200);
  approvedDistToken = distLogin.body.token;

  const pendingLogin = await request(app).post('/api/auth/login').send({
    email: 'neha@vidyabookdepot.in',
    password: 'Password@123',
  });
  assert.equal(pendingLogin.status, 200);
  pendingDistToken = pendingLogin.body.token;

  sampleProduct = await Product.findOne({ sku: 'CLM-NB-180S' });
  const whs = await Warehouse.find().sort({ isDefault: -1 });
  sampleWarehouse = whs[0];
  secondWarehouse = whs[1];
});

test.after(async () => {
  await disconnectDB();
  if (replSet) await replSet.stop();
});

test('1. Catalog search, autocomplete, and product detail enrichment', async () => {
  const res = await request(app).get('/api/catalog/products?q=Classmate');
  assert.equal(res.status, 200);
  assert.ok(res.body.data.length >= 2);
  assert.ok(res.body.data[0].units.length >= 2);
  assert.ok(res.body.data[0].stockSummary.available > 0);

  const sugg = await request(app).get('/api/catalog/search-suggestions?q=Octane');
  assert.equal(sugg.status, 200);
  assert.equal(sugg.body.data[0].sku, 'CLM-PEN-OCTB');

  const detail = await request(app).get(`/api/catalog/products/${sampleProduct._id}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.sku, 'CLM-NB-180S');
  assert.ok(Array.isArray(detail.body.related));
});

test('2. Authorization gates: Pending distributor cannot checkout; Distributor cannot access Admin ERP', async () => {
  const blockedAdmin = await request(app)
    .get('/api/admin/dashboard')
    .set('Authorization', `Bearer ${approvedDistToken}`);
  assert.equal(blockedAdmin.status, 403);

  const blockedCheckout = await request(app)
    .post('/api/orders/checkout')
    .set('Authorization', `Bearer ${pendingDistToken}`)
    .send({
      itemsOverride: [{ product: sampleProduct._id, unitName: 'Carton', quantity: 2 }],
    });
  assert.equal(blockedCheckout.status, 403);
  assert.match(blockedCheckout.body.message, /Pending/);
});

test('3. Cart persistence, MOV enforcement, Stock reservation, and Oversell guard', async () => {
  // Add 1 Box (~INR 804 < MOV 5000)
  const addRes = await request(app)
    .post('/api/cart/items')
    .set('Authorization', `Bearer ${approvedDistToken}`)
    .send({ productId: sampleProduct._id, unitName: 'Box', quantity: 1 });
  assert.equal(addRes.status, 200);
  assert.equal(addRes.body.data.summary.meetsMinOrderValue, false);

  const failMov = await request(app)
    .post('/api/orders/checkout')
    .set('Authorization', `Bearer ${approvedDistToken}`)
    .send({});
  assert.equal(failMov.status, 400);
  assert.match(failMov.body.message, /Minimum wholesale order value/);

  // Oversell check: attempt 1000 Cartons (120,000 pieces)
  const oversell = await request(app)
    .post('/api/orders/checkout')
    .set('Authorization', `Bearer ${approvedDistToken}`)
    .send({
      itemsOverride: [{ product: sampleProduct._id, unitName: 'Carton', quantity: 1000 }],
    });
  assert.equal(oversell.status, 400);
  assert.match(oversell.body.message, /Insufficient available stock|exceeds credit limit/);

  // Clear cart and add 2 Cartons (2 * 7800 = 15600 gross > MOV)
  await request(app).delete('/api/cart').set('Authorization', `Bearer ${approvedDistToken}`);
  const addCarton = await request(app)
    .post('/api/cart/items')
    .set('Authorization', `Bearer ${approvedDistToken}`)
    .send({ productId: sampleProduct._id, unitName: 'Carton', quantity: 2 });
  assert.equal(addCarton.status, 200);
  assert.equal(addCarton.body.data.summary.meetsMinOrderValue, true);
  assert.equal(addCarton.body.data.summary.totalBaseUnits, 240);

  const beforeInv = await Inventory.findOne({ product: sampleProduct._id, warehouse: sampleWarehouse._id });
  const checkout = await request(app)
    .post('/api/orders/checkout')
    .set('Authorization', `Bearer ${approvedDistToken}`)
    .send({ deliveryPreference: 'Express Fleet', paymentTerms: 'Net 30' });
  assert.equal(checkout.status, 201);
  const orderId = checkout.body.data._id;

  const afterInv = await Inventory.findOne({ product: sampleProduct._id, warehouse: sampleWarehouse._id });
  assert.equal(afterInv.reservedStock, beforeInv.reservedStock + 240);
  assert.equal(afterInv.availableStock, beforeInv.availableStock - 240);

  // 4. Workflow: Pending -> Approved -> Processing -> Packed (auto invoice & ledger)
  for (const status of ['Approved', 'Processing', 'Packed']) {
    const tr = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status });
    assert.equal(tr.status, 200);
    assert.equal(tr.body.data.status, status);
  }

  const orderDetail = await request(app)
    .get(`/api/orders/${orderId}`)
    .set('Authorization', `Bearer ${approvedDistToken}`);
  assert.equal(orderDetail.status, 200);
  const invoiceId = orderDetail.body.data.order.invoice._id;
  const invoiceTotal = orderDetail.body.data.order.invoice.totalAmount;
  assert.ok(invoiceId);

  // Download GST PDF
  const pdfRes = await request(app)
    .get(`/api/finance/invoices/${invoiceId}/pdf`)
    .set('Authorization', `Bearer ${approvedDistToken}`);
  assert.equal(pdfRes.status, 200);
  assert.match(pdfRes.headers['content-type'], /application\/pdf/);

  // 5. Transport assignment & delivery confirmation
  const vehRes = await request(app)
    .get('/api/transport/vehicles')
    .set('Authorization', `Bearer ${adminToken}`);
  const availVeh = vehRes.body.data.find((v) => v.status === 'Available');
  sampleVehicleId = availVeh._id;

  const shpRes = await request(app)
    .post('/api/transport/shipments')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ orderId, vehicleId: sampleVehicleId, freightCharges: 1200, totalPackages: 2 });
  assert.equal(shpRes.status, 201);
  const shipmentId = shpRes.body.data._id;

  const delivRes = await request(app)
    .patch(`/api/transport/shipments/${shipmentId}/tracking`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ status: 'Delivered', location: 'Mumbai Crawford Market', podSignedBy: 'Mahesh Agarwal' });
  assert.equal(delivRes.status, 200);
  assert.equal(delivRes.body.data.status, 'Delivered');

  // 6. Partial Payment & Ledger Verification
  const distBeforePay = await Distributor.findById(orderDetail.body.data.order.distributor._id);
  const payRes = await request(app)
    .post('/api/finance/payments')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      invoiceId,
      amount: 5000,
      paymentMode: 'NEFT',
      referenceNumber: 'TEST-NEFT-001',
    });
  assert.equal(payRes.status, 201);

  const invAfterPay = await request(app)
    .get(`/api/finance/invoices/${invoiceId}`)
    .set('Authorization', `Bearer ${approvedDistToken}`);
  assert.equal(invAfterPay.body.data.paymentStatus, 'Partial');
  assert.equal(invAfterPay.body.data.balanceDue, Number((invoiceTotal - 5000).toFixed(2)));

  const distAfterPay = await Distributor.findById(orderDetail.body.data.order.distributor._id);
  assert.equal(distAfterPay.outstandingBalance, Number((distBeforePay.outstandingBalance - 5000).toFixed(2)));
});

test('4. Purchase Order -> Draft GRN (no stock change) -> Confirm GRN (updates stock) & Transfer', async () => {
  const supRes = await request(app)
    .get('/api/purchases/suppliers')
    .set('Authorization', `Bearer ${adminToken}`);
  const supplierId = supRes.body.data[0]._id;

  const poRes = await request(app)
    .post('/api/purchases/orders')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      supplierId,
      warehouseId: sampleWarehouse._id,
      items: [{ productId: sampleProduct._id, unitName: 'Carton', orderedQty: 5, purchaseRate: 6900 }],
    });
  assert.equal(poRes.status, 201);
  const poId = poRes.body.data._id;

  const invBeforeGrn = await Inventory.findOne({ product: sampleProduct._id, warehouse: sampleWarehouse._id });

  const grnRes = await request(app)
    .post('/api/purchases/receipts')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      purchaseOrderId: poId,
      supplierInvoiceNumber: 'SUP-INV-991',
      items: [{ productId: sampleProduct._id, unitName: 'Carton', receivedQty: 5 }],
      confirmImmediately: false,
    });
  assert.equal(grnRes.status, 201);
  assert.equal(grnRes.body.data.status, 'Draft');

  const invDuringDraft = await Inventory.findOne({ product: sampleProduct._id, warehouse: sampleWarehouse._id });
  assert.equal(invDuringDraft.availableStock, invBeforeGrn.availableStock);

  const confirmRes = await request(app)
    .post(`/api/purchases/receipts/${grnRes.body.data._id}/confirm`)
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(confirmRes.status, 200);
  assert.equal(confirmRes.body.data.status, 'Confirmed');

  const invAfterConfirm = await Inventory.findOne({ product: sampleProduct._id, warehouse: sampleWarehouse._id });
  assert.equal(invAfterConfirm.availableStock, invBeforeGrn.availableStock + 5 * 120);

  // Inter-warehouse transfer
  const trfRes = await request(app)
    .post('/api/inventory/transfer')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      productId: sampleProduct._id,
      fromWarehouseId: sampleWarehouse._id,
      toWarehouseId: secondWarehouse._id,
      quantityInBaseUnits: 100,
    });
  assert.equal(trfRes.status, 200);
});
