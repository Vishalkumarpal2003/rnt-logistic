import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Plus, CheckCircle2, Edit2, Trash2 } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { pushToast } from '../../store/uiSlice';
import { formatDate, formatINR } from '../../utils/formatters';
import { Button, Card, InputField, Modal, SelectField, StatusBadge } from '../../components/ui/UiPrimitives';

// ==================== MODULE 9: SUPPLIERS ====================
export function AdminSuppliersPage() {
  const dispatch = useDispatch();
  const [suppliers, setSuppliers] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', gstin: '', contactPerson: '', email: '', phone: '', address: '', city: '', state: 'Maharashtra', pincode: '', paymentTerms: 'Net 30' });

  const load = () => axiosClient.get('/purchases/suppliers').then(({ data }) => setSuppliers(data.data || []));
  useEffect(() => { load(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) await axiosClient.put(`/purchases/suppliers/${editing._id}`, form);
      else await axiosClient.post('/purchases/suppliers', form);
      setModalOpen(false);
      dispatch(pushToast({ type: 'success', title: 'Supplier Saved' }));
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Error', message: err.message }));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-extrabold text-slate-900">Suppliers & Manufacturers</h1>
        <Button onClick={() => { setEditing(null); setForm({ name: '', gstin: '', contactPerson: '', email: '', phone: '', address: '', city: '', state: 'Maharashtra', pincode: '', paymentTerms: 'Net 30' }); setModalOpen(true); }}>
          <Plus className="w-4 h-4" /> Register Supplier
        </Button>
      </div>

      <Card className="p-4 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b">
            <tr>
              <th className="py-2.5 px-3">Supplier Name</th>
              <th className="py-2.5 px-3">GSTIN</th>
              <th className="py-2.5 px-3">Contact</th>
              <th className="py-2.5 px-3">Purchased</th>
              <th className="py-2.5 px-3">Payable</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {suppliers.map((s) => (
              <tr key={s._id} className="border-b border-slate-100">
                <td className="py-2.5 px-3 font-bold text-slate-900">{s.name} <div className="font-mono text-[11px] text-slate-400">{s.code}</div></td>
                <td className="py-2.5 px-3 font-mono">{s.gstin}</td>
                <td className="py-2.5 px-3">{s.contactPerson} • {s.phone}</td>
                <td className="py-2.5 px-3">{formatINR(s.totalPurchased)}</td>
                <td className="py-2.5 px-3 font-bold text-rose-700">{formatINR(s.outstandingPayable)}</td>
                <td className="py-2.5 px-3 text-right space-x-1">
                  <Button size="xs" variant="outline" onClick={() => { setEditing(s); setForm(s); setModalOpen(true); }}><Edit2 className="w-3.5 h-3.5" /></Button>
                  <Button size="xs" variant="danger" onClick={async () => { try { await axiosClient.delete(`/purchases/suppliers/${s._id}`); load(); } catch (err) { dispatch(pushToast({ type: 'error', title: 'Blocked', message: err.message })); } }}><Trash2 className="w-3.5 h-3.5" /></Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Supplier' : 'Register Supplier'}>
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <InputField label="Supplier Name *" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <InputField label="GSTIN *" required value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} />
            <InputField label="Contact Person *" required value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} />
            <InputField label="Phone *" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <InputField label="Email *" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <InputField label="Payment Terms" value={form.paymentTerms} onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })} />
            <InputField label="Address *" required className="col-span-2" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <InputField label="City *" required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            <InputField label="State *" required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
            <InputField label="Pincode *" required value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Supplier</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ==================== MODULE 10: PURCHASE ORDERS & GOODS RECEIPT (GRN) ====================
export function AdminPurchaseOrdersPage() {
  const dispatch = useDispatch();
  const [pos, setPos] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);
  const [tab, setTab] = useState('po');
  const [poModal, setPoModal] = useState(false);
  const [grnModal, setGrnModal] = useState(null);

  const [poForm, setPoForm] = useState({ supplierId: '', warehouseId: '', productId: '', unitName: 'Carton', orderedQty: 10, purchaseRate: 6500 });
  const [grnForm, setGrnForm] = useState({ supplierInvoiceNumber: '', receivedQty: 10, damagedQty: 0, confirmImmediately: true });

  const load = async () => {
    const [poRes, grnRes, sRes, wRes, pRes] = await Promise.all([
      axiosClient.get('/purchases/orders'),
      axiosClient.get('/purchases/receipts'),
      axiosClient.get('/purchases/suppliers'),
      axiosClient.get('/inventory/warehouses'),
      axiosClient.get('/catalog/products?limit=100'),
    ]);
    setPos(poRes.data.data || []);
    setReceipts(grnRes.data.data || []);
    const sups = sRes.data.data || [];
    const whs = wRes.data.data || [];
    const prods = pRes.data.data || [];
    setSuppliers(sups);
    setWarehouses(whs);
    setProducts(prods);
    if (!poForm.supplierId && sups[0]) {
      setPoForm((f) => ({ ...f, supplierId: sups[0]._id, warehouseId: whs[0]?._id || '', productId: prods[0]?._id || '' }));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createPO = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.post('/purchases/orders', {
        supplierId: poForm.supplierId,
        warehouseId: poForm.warehouseId,
        items: [{ productId: poForm.productId, unitName: poForm.unitName, orderedQty: Number(poForm.orderedQty), purchaseRate: Number(poForm.purchaseRate) }],
      });
      dispatch(pushToast({ type: 'success', title: 'Purchase Order Created' }));
      setPoModal(false);
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Error', message: err.message }));
    }
  };

  const openGrn = (po) => {
    setGrnModal(po);
    setGrnForm({
      supplierInvoiceNumber: `SUP/${Date.now().toString().slice(-5)}`,
      receivedQty: po.items[0]?.orderedQty || 1,
      damagedQty: 0,
      confirmImmediately: false,
    });
  };

  const createGRN = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.post('/purchases/receipts', {
        purchaseOrderId: grnModal._id,
        supplierInvoiceNumber: grnForm.supplierInvoiceNumber,
        confirmImmediately: grnForm.confirmImmediately,
        items: grnModal.items.map((it) => ({
          productId: it.product?._id || it.product,
          unitName: it.unitName,
          conversionToBase: it.conversionToBase,
          receivedQty: Number(grnForm.receivedQty),
          damagedQty: Number(grnForm.damagedQty),
          purchaseRate: it.purchaseRate,
        })),
      });
      dispatch(pushToast({ type: 'success', title: 'GRN Logged', message: grnForm.confirmImmediately ? 'Inventory updated immediately.' : 'Saved as Draft. Confirm GRN to update stock.' }));
      setGrnModal(null);
      setTab('grn');
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'GRN Failed', message: err.message }));
    }
  };

  const confirmGRN = async (id) => {
    try {
      await axiosClient.post(`/purchases/receipts/${id}/confirm`);
      dispatch(pushToast({ type: 'success', title: 'GRN Confirmed', message: 'Warehouse stock updated via Purchase Inward.' }));
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Error', message: err.message }));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">Purchase Orders & Goods Receipt (GRN)</h1>
          <p className="text-xs text-slate-500">Stock updates strictly after Goods Receipt Note confirmation</p>
        </div>
        <Button onClick={() => setPoModal(true)}>
          <Plus className="w-4 h-4" /> New Purchase Order
        </Button>
      </div>

      <div className="flex gap-2">
        <Button size="sm" variant={tab === 'po' ? 'primary' : 'outline'} onClick={() => setTab('po')}>Purchase Orders ({pos.length})</Button>
        <Button size="sm" variant={tab === 'grn' ? 'primary' : 'outline'} onClick={() => setTab('grn')}>Goods Receipts / GRN ({receipts.length})</Button>
      </div>

      {tab === 'po' ? (
        <Card className="p-4 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b">
              <tr>
                <th className="py-2.5 px-3">PO Number</th>
                <th className="py-2.5 px-3">Supplier</th>
                <th className="py-2.5 px-3">Warehouse</th>
                <th className="py-2.5 px-3">Total (incl. GST)</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pos.map((po) => (
                <tr key={po._id} className="border-b border-slate-100">
                  <td className="py-2.5 px-3 font-mono font-bold">{po.poNumber}<div className="text-[11px] font-sans font-normal text-slate-500">{formatDate(po.orderDate)}</div></td>
                  <td className="py-2.5 px-3">{po.supplier?.name}</td>
                  <td className="py-2.5 px-3">{po.warehouse?.name}</td>
                  <td className="py-2.5 px-3 font-bold">{formatINR(po.totalAmount)}</td>
                  <td className="py-2.5 px-3"><StatusBadge status={po.status} /></td>
                  <td className="py-2.5 px-3 text-right">
                    {po.status !== 'Received' && po.status !== 'Cancelled' && (
                      <Button size="xs" onClick={() => openGrn(po)}>Receive Goods (GRN)</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : (
        <Card className="p-4 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b">
              <tr>
                <th className="py-2.5 px-3">GRN Number</th>
                <th className="py-2.5 px-3">PO / Supplier Inv</th>
                <th className="py-2.5 px-3">Supplier</th>
                <th className="py-2.5 px-3">Amount</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {receipts.map((g) => (
                <tr key={g._id} className="border-b border-slate-100">
                  <td className="py-2.5 px-3 font-mono font-bold">{g.grnNumber}</td>
                  <td className="py-2.5 px-3">{g.purchaseOrder?.poNumber} • {g.supplierInvoiceNumber}</td>
                  <td className="py-2.5 px-3">{g.supplier?.name}</td>
                  <td className="py-2.5 px-3 font-bold">{formatINR(g.totalAmount)}</td>
                  <td className="py-2.5 px-3"><StatusBadge status={g.status} /></td>
                  <td className="py-2.5 px-3 text-right">
                    {g.status === 'Draft' && (
                      <Button size="xs" variant="success" onClick={() => confirmGRN(g._id)}>
                        <CheckCircle2 className="w-3.5 h-3.5" /> Confirm & Update Stock
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      <Modal open={poModal} onClose={() => setPoModal(false)} title="Create Purchase Order">
        <form onSubmit={createPO} className="space-y-3">
          <SelectField label="Supplier *" value={poForm.supplierId} onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })}>
            {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </SelectField>
          <SelectField label="Destination Warehouse *" value={poForm.warehouseId} onChange={(e) => setPoForm({ ...poForm, warehouseId: e.target.value })}>
            {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
          </SelectField>
          <SelectField label="Product *" value={poForm.productId} onChange={(e) => setPoForm({ ...poForm, productId: e.target.value })}>
            {products.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.sku})</option>)}
          </SelectField>
          <div className="grid grid-cols-3 gap-3">
            <InputField label="Unit" value={poForm.unitName} onChange={(e) => setPoForm({ ...poForm, unitName: e.target.value })} />
            <InputField label="Qty" type="number" value={poForm.orderedQty} onChange={(e) => setPoForm({ ...poForm, orderedQty: e.target.value })} />
            <InputField label="Purchase Rate" type="number" value={poForm.purchaseRate} onChange={(e) => setPoForm({ ...poForm, purchaseRate: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPoModal(false)}>Cancel</Button>
            <Button type="submit">Issue Purchase Order</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(grnModal)} onClose={() => setGrnModal(null)} title={`Goods Receipt for ${grnModal?.poNumber || ''}`}>
        <form onSubmit={createGRN} className="space-y-3">
          <InputField label="Supplier Tax Invoice No *" required value={grnForm.supplierInvoiceNumber} onChange={(e) => setGrnForm({ ...grnForm, supplierInvoiceNumber: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <InputField label="Received Quantity" type="number" required value={grnForm.receivedQty} onChange={(e) => setGrnForm({ ...grnForm, receivedQty: e.target.value })} />
            <InputField label="Damaged Quantity" type="number" value={grnForm.damagedQty} onChange={(e) => setGrnForm({ ...grnForm, damagedQty: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input type="checkbox" checked={grnForm.confirmImmediately} onChange={(e) => setGrnForm({ ...grnForm, confirmImmediately: e.target.checked })} />
            Confirm GRN immediately & post to warehouse inventory
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setGrnModal(null)}>Cancel</Button>
            <Button type="submit">Create GRN</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
