import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Plus, ArrowLeftRight, AlertTriangle, Edit2, Trash2 } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { pushToast } from '../../store/uiSlice';
import { formatDateTime } from '../../utils/formatters';
import { Button, Card, InputField, Modal, SelectField } from '../../components/ui/UiPrimitives';

// ==================== MODULE 7: INVENTORY & MOVEMENTS ====================
export function AdminInventoryPage() {
  const dispatch = useDispatch();
  const [inventory, setInventory] = useState([]);
  const [movements, setMovements] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);
  const [tab, setTab] = useState('stock');
  const [whFilter, setWhFilter] = useState('');
  const [lowOnly, setLowOnly] = useState(false);

  const [adjustModal, setAdjustModal] = useState(false);
  const [transferModal, setTransferModal] = useState(false);

  const [adjForm, setAdjForm] = useState({ productId: '', warehouseId: '', type: 'OPENING', quantityInBaseUnits: 100, binLocation: 'A-01', notes: '' });
  const [trfForm, setTrfForm] = useState({ productId: '', fromWarehouseId: '', toWarehouseId: '', quantityInBaseUnits: 50, notes: '' });

  const load = async () => {
    const [invRes, movRes, whRes, pRes] = await Promise.all([
      axiosClient.get(`/inventory?${whFilter ? `warehouse=${whFilter}&` : ''}${lowOnly ? 'lowStock=true' : ''}`),
      axiosClient.get('/inventory/movements'),
      axiosClient.get('/inventory/warehouses'),
      axiosClient.get('/catalog/products?limit=100'),
    ]);
    setInventory(invRes.data.data || []);
    setMovements(movRes.data.data || []);
    const whs = whRes.data.data || [];
    const prods = pRes.data.data || [];
    setWarehouses(whs);
    setProducts(prods);
    if (!adjForm.productId && prods[0]) {
      setAdjForm((f) => ({ ...f, productId: prods[0]._id, warehouseId: whs[0]?._id || '' }));
      setTrfForm((f) => ({ ...f, productId: prods[0]._id, fromWarehouseId: whs[0]?._id || '', toWarehouseId: whs[1]?._id || whs[0]?._id || '' }));
    }
  };

  useEffect(() => {
    load();
  }, [whFilter, lowOnly]);

  const handleAdjust = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.post('/inventory/adjust', adjForm);
      dispatch(pushToast({ type: 'success', title: 'Stock Updated' }));
      setAdjustModal(false);
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Error', message: err.message }));
    }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.post('/inventory/transfer', trfForm);
      dispatch(pushToast({ type: 'success', title: 'Stock Transferred' }));
      setTransferModal(false);
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Transfer Failed', message: err.message }));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">Warehouse Inventory & Stock Ledger</h1>
          <p className="text-xs text-slate-500">Opening, Purchase Inward, Reserved, Sales Outward, Damaged & Inter-Warehouse Transfers</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setTransferModal(true)}>
            <ArrowLeftRight className="w-4 h-4" /> Stock Transfer
          </Button>
          <Button onClick={() => setAdjustModal(true)}>
            <Plus className="w-4 h-4" /> Adjust / Damage / Opening
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-lg border border-slate-200">
        <div className="flex gap-2">
          <Button size="sm" variant={tab === 'stock' ? 'primary' : 'outline'} onClick={() => setTab('stock')}>
            Live Warehouse Stock
          </Button>
          <Button size="sm" variant={tab === 'movements' ? 'primary' : 'outline'} onClick={() => setTab('movements')}>
            Stock Movement History
          </Button>
        </div>
        {tab === 'stock' && (
          <div className="flex items-center gap-3 text-xs">
            <select value={whFilter} onChange={(e) => setWhFilter(e.target.value)} className="px-2.5 py-1.5 border rounded bg-white">
              <option value="">All Warehouses</option>
              {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
            </select>
            <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
              <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
              Low Stock Only
            </label>
          </div>
        )}
      </div>

      {tab === 'stock' ? (
        <Card className="p-4 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b text-slate-600">
              <tr>
                <th className="py-2.5 px-3">Product / SKU</th>
                <th className="py-2.5 px-3">Warehouse</th>
                <th className="py-2.5 px-3 text-right">Opening</th>
                <th className="py-2.5 px-3 text-right">Inward</th>
                <th className="py-2.5 px-3 text-right">Outward</th>
                <th className="py-2.5 px-3 text-right">Reserved</th>
                <th className="py-2.5 px-3 text-right">Damaged</th>
                <th className="py-2.5 px-3 text-right">Available</th>
              </tr>
            </thead>
            <tbody>
              {inventory.map((row) => {
                const isLow = row.availableStock <= row.reorderLevel;
                return (
                  <tr key={row._id} className="border-b border-slate-100">
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-900">{row.product?.name}</div>
                      <div className="font-mono text-[11px] text-slate-500">{row.product?.sku} • Bin {row.binLocation}</div>
                    </td>
                    <td className="py-2.5 px-3">{row.warehouse?.name}</td>
                    <td className="py-2.5 px-3 text-right">{row.openingStock}</td>
                    <td className="py-2.5 px-3 text-right text-emerald-700">+{row.purchaseInward}</td>
                    <td className="py-2.5 px-3 text-right text-blue-700">-{row.salesOutward}</td>
                    <td className="py-2.5 px-3 text-right text-amber-700">{row.reservedStock}</td>
                    <td className="py-2.5 px-3 text-right text-rose-700">{row.damagedStock}</td>
                    <td className="py-2.5 px-3 text-right font-extrabold">
                      <span className={isLow ? 'text-rose-600 inline-flex items-center gap-1' : 'text-emerald-700'}>
                        {isLow && <AlertTriangle className="w-3.5 h-3.5" />}
                        {row.availableStock}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      ) : (
        <Card className="p-4 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b text-slate-600">
              <tr>
                <th className="py-2 px-3">Time</th>
                <th className="py-2 px-3">Type</th>
                <th className="py-2 px-3">Product</th>
                <th className="py-2 px-3">Warehouse</th>
                <th className="py-2 px-3 text-right">Qty (Base)</th>
                <th className="py-2 px-3 text-right">Avail After</th>
                <th className="py-2 px-3">Reference / Notes</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((m) => (
                <tr key={m._id} className="border-b border-slate-100">
                  <td className="py-2 px-3">{formatDateTime(m.createdAt)}</td>
                  <td className="py-2 px-3 font-bold">{m.type}</td>
                  <td className="py-2 px-3">{m.product?.name} ({m.product?.sku})</td>
                  <td className="py-2 px-3">{m.warehouse?.name}</td>
                  <td className="py-2 px-3 text-right font-bold">{m.quantityInBaseUnits}</td>
                  <td className="py-2 px-3 text-right">{m.balanceAfter}</td>
                  <td className="py-2 px-3 text-slate-500">{m.referenceNumber} {m.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Adjust / Damage Modal */}
      <Modal open={adjustModal} onClose={() => setAdjustModal(false)} title="Adjust Warehouse Stock">
        <form onSubmit={handleAdjust} className="space-y-3">
          <SelectField label="Product *" value={adjForm.productId} onChange={(e) => setAdjForm({ ...adjForm, productId: e.target.value })}>
            {products.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.sku})</option>)}
          </SelectField>
          <SelectField label="Warehouse *" value={adjForm.warehouseId} onChange={(e) => setAdjForm({ ...adjForm, warehouseId: e.target.value })}>
            {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
          </SelectField>
          <div className="grid grid-cols-2 gap-3">
            <SelectField label="Adjustment Type" value={adjForm.type} onChange={(e) => setAdjForm({ ...adjForm, type: e.target.value })}>
              <option value="OPENING">Add Opening Stock</option>
              <option value="ADJUSTMENT">Stock Audit Adjustment (+/-)</option>
              <option value="DAMAGE">Mark Damaged Stock</option>
            </SelectField>
            <InputField label="Quantity (Base Units)" type="number" required value={adjForm.quantityInBaseUnits} onChange={(e) => setAdjForm({ ...adjForm, quantityInBaseUnits: Number(e.target.value) })} />
          </div>
          <InputField label="Notes" value={adjForm.notes} onChange={(e) => setAdjForm({ ...adjForm, notes: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAdjustModal(false)}>Cancel</Button>
            <Button type="submit">Apply Stock Update</Button>
          </div>
        </form>
      </Modal>

      {/* Transfer Modal */}
      <Modal open={transferModal} onClose={() => setTransferModal(false)} title="Inter-Warehouse Stock Transfer">
        <form onSubmit={handleTransfer} className="space-y-3">
          <SelectField label="Product *" value={trfForm.productId} onChange={(e) => setTrfForm({ ...trfForm, productId: e.target.value })}>
            {products.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.sku})</option>)}
          </SelectField>
          <div className="grid grid-cols-2 gap-3">
            <SelectField label="From Warehouse" value={trfForm.fromWarehouseId} onChange={(e) => setTrfForm({ ...trfForm, fromWarehouseId: e.target.value })}>
              {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
            </SelectField>
            <SelectField label="To Warehouse" value={trfForm.toWarehouseId} onChange={(e) => setTrfForm({ ...trfForm, toWarehouseId: e.target.value })}>
              {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
            </SelectField>
          </div>
          <InputField label="Quantity in Base Units *" type="number" min={1} required value={trfForm.quantityInBaseUnits} onChange={(e) => setTrfForm({ ...trfForm, quantityInBaseUnits: Number(e.target.value) })} />
          <InputField label="Transfer Note" value={trfForm.notes} onChange={(e) => setTrfForm({ ...trfForm, notes: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setTransferModal(false)}>Cancel</Button>
            <Button type="submit">Transfer Stock</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ==================== MODULE 8: WAREHOUSES ====================
export function AdminWarehousesPage() {
  const dispatch = useDispatch();
  const [warehouses, setWarehouses] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', code: '', address: '', city: '', state: 'Maharashtra', pincode: '', gstin: '', contactPerson: '', phone: '', capacitySqFt: 25000 });

  const load = () => axiosClient.get('/inventory/warehouses').then(({ data }) => setWarehouses(data.data || []));
  useEffect(() => { load(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) await axiosClient.put(`/inventory/warehouses/${editing._id}`, form);
      else await axiosClient.post('/inventory/warehouses', form);
      setModalOpen(false);
      dispatch(pushToast({ type: 'success', title: 'Warehouse Saved' }));
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Error', message: err.message }));
    }
  };

  const handleDelete = async (id) => {
    try {
      await axiosClient.delete(`/inventory/warehouses/${id}`);
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Cannot Delete', message: err.message }));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-extrabold text-slate-900">Warehouses & Fulfillment Hubs</h1>
        <Button onClick={() => { setEditing(null); setForm({ name: '', code: '', address: '', city: '', state: 'Maharashtra', pincode: '', gstin: '', contactPerson: '', phone: '', capacitySqFt: 25000 }); setModalOpen(true); }}>
          <Plus className="w-4 h-4" /> Add Warehouse
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {warehouses.map((w) => (
          <Card key={w._id} className="p-4 space-y-2 text-xs">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="font-bold text-sm text-slate-900">{w.name}</h3>
                <span className="font-mono text-[#2874f0] font-semibold">{w.code}</span>
              </div>
              {w.isDefault && <span className="bg-blue-100 text-[#2874f0] px-2 py-0.5 rounded font-bold">Default</span>}
            </div>
            <p className="text-slate-600">{w.address}, {w.city}, {w.state} - {w.pincode}</p>
            <div className="text-slate-500">Contact: {w.contactPerson} • {w.phone}</div>
            <div className="flex justify-end gap-1.5 pt-2 border-t">
              <Button size="xs" variant="outline" onClick={() => { setEditing(w); setForm(w); setModalOpen(true); }}><Edit2 className="w-3.5 h-3.5" /></Button>
              <Button size="xs" variant="danger" onClick={() => handleDelete(w._id)}><Trash2 className="w-3.5 h-3.5" /></Button>
            </div>
          </Card>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Warehouse' : 'Add Warehouse'}>
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <InputField label="Warehouse Name *" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <InputField label="Code *" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
            <InputField label="Address *" required className="col-span-2" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <InputField label="City *" required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            <InputField label="State *" required value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
            <InputField label="Pincode *" required value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} />
            <InputField label="Contact Person" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Warehouse</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
