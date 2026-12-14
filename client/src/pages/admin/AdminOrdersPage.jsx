import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Eye, Truck, ArrowRight, Download } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { pushToast } from '../../store/uiSlice';
import { exportToCSV, exportToExcel, formatDate, formatINR } from '../../utils/formatters';
import { Button, Card, InputField, Modal, SelectField, StatusBadge } from '../../components/ui/UiPrimitives';

const TRANSITIONS = {
  Pending: ['Approved', 'Rejected', 'Cancelled'],
  Approved: ['Processing', 'Cancelled'],
  Processing: ['Packed', 'Partially Dispatched', 'Cancelled'],
  Packed: ['Dispatched', 'Partially Dispatched'],
  'Partially Dispatched': ['Dispatched', 'In Transit', 'Delivered'],
  Dispatched: ['In Transit', 'Delivered'],
  'In Transit': ['Delivered'],
  Delivered: ['Returned'],
};

// ==================== MODULE 6: ORDERS WORKFLOW ====================
export function AdminOrdersPage() {
  const dispatch = useDispatch();
  const [orders, setOrders] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [detailModal, setDetailModal] = useState(null);
  const [dispatchModal, setDispatchModal] = useState(null);
  const [dispatchForm, setDispatchForm] = useState({ vehicleId: '', lrNumber: '', freightCharges: 1200, totalPackages: 5, remarks: '' });

  const load = async () => {
    const [oRes, vRes] = await Promise.all([
      axiosClient.get(`/orders${statusFilter ? `?status=${statusFilter}` : ''}`),
      axiosClient.get('/transport/vehicles'),
    ]);
    setOrders(oRes.data.data || []);
    setVehicles(vRes.data.data || []);
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const openDetail = async (id) => {
    const { data } = await axiosClient.get(`/orders/${id}`);
    setDetailModal(data.data);
  };

  const handleTransition = async (orderId, nextStatus) => {
    try {
      await axiosClient.patch(`/orders/${orderId}/status`, { status: nextStatus });
      dispatch(pushToast({ type: 'success', title: 'Status Updated', message: `Order moved to ${nextStatus}.` }));
      load();
      if (detailModal?.order?._id === orderId) openDetail(orderId);
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Transition Error', message: err.message }));
    }
  };

  const openDispatch = (order) => {
    const avail = vehicles.find((v) => v.status === 'Available') || vehicles[0];
    setDispatchModal(order);
    setDispatchForm({
      vehicleId: avail?._id || '',
      lrNumber: `LR-${Date.now().toString().slice(-5)}`,
      freightCharges: 1200,
      totalPackages: order.itemsCount || 1,
      remarks: 'Dispatched from warehouse',
    });
  };

  const submitDispatch = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.post('/transport/shipments', { orderId: dispatchModal._id, ...dispatchForm });
      dispatch(pushToast({ type: 'success', title: 'Vehicle Assigned & Dispatched' }));
      setDispatchModal(null);
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Dispatch Failed', message: err.message }));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">B2B Order Processing Workflow</h1>
          <p className="text-xs text-slate-500">Approve → Warehouse Pick → Pack (Auto GST Invoice) → Vehicle Dispatch → Delivery</p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
        >
          <option value="">All Order Statuses</option>
          {['Pending', 'Approved', 'Processing', 'Packed', 'Dispatched', 'In Transit', 'Delivered', 'Cancelled', 'Rejected'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <Card className="p-4 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b text-slate-600">
            <tr>
              <th className="py-2.5 px-3">Order No / Date</th>
              <th className="py-2.5 px-3">Distributor</th>
              <th className="py-2.5 px-3">Terms / Hub</th>
              <th className="py-2.5 px-3">Total (incl. GST)</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Workflow Actions</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => {
              const nextOpts = TRANSITIONS[o.status] || [];
              return (
                <tr key={o._id} className="border-b border-slate-100">
                  <td className="py-2.5 px-3">
                    <div className="font-mono font-bold text-slate-900">{o.orderNumber}</div>
                    <div className="text-[11px] text-slate-500">{formatDate(o.createdAt)}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-slate-900">{o.distributor?.companyName}</div>
                    <div className="text-[11px] text-slate-500">{o.distributorGstin}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div>{o.paymentTerms}</div>
                    <div className="text-[11px] text-slate-500">{o.warehouse?.name}</div>
                  </td>
                  <td className="py-2.5 px-3 font-extrabold text-slate-900">{formatINR(o.totalAmount)}</td>
                  <td className="py-2.5 px-3"><StatusBadge status={o.status} /></td>
                  <td className="py-2.5 px-3 text-right space-x-1">
                    {nextOpts.slice(0, 2).map((st) => (
                      <Button
                        key={st}
                        size="xs"
                        variant={st === 'Rejected' || st === 'Cancelled' ? 'danger' : 'primary'}
                        onClick={() => handleTransition(o._id, st)}
                      >
                        <ArrowRight className="w-3 h-3" /> {st}
                      </Button>
                    ))}
                    {['Packed', 'Processing', 'Partially Dispatched'].includes(o.status) && !o.shipment && (
                      <Button size="xs" variant="orange" onClick={() => openDispatch(o)}>
                        <Truck className="w-3 h-3" /> Dispatch
                      </Button>
                    )}
                    <Button size="xs" variant="outline" onClick={() => openDetail(o._id)}>
                      <Eye className="w-3 h-3" />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      {/* Order Detail Modal */}
      <Modal open={Boolean(detailModal)} onClose={() => setDetailModal(null)} title={`Order ${detailModal?.order?.orderNumber || ''}`} maxWidth="max-w-3xl">
        {detailModal && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap justify-between gap-2 bg-slate-50 p-3 rounded border">
              <div>
                <div className="font-bold text-slate-900">{detailModal.order.distributor?.companyName}</div>
                <div className="text-slate-500">GSTIN: {detailModal.order.distributorGstin}</div>
              </div>
              <div className="text-right">
                <StatusBadge status={detailModal.order.status} />
                <div className="font-extrabold text-sm mt-1">{formatINR(detailModal.order.totalAmount)}</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {(TRANSITIONS[detailModal.order.status] || []).map((st) => (
                <Button key={st} size="xs" onClick={() => handleTransition(detailModal.order._id, st)}>
                  Move to {st}
                </Button>
              ))}
            </div>

            <table className="w-full text-left border">
              <thead className="bg-slate-50 border-b">
                <tr>
                  <th className="p-2">Product</th>
                  <th className="p-2">Unit Qty</th>
                  <th className="p-2">Taxable</th>
                  <th className="p-2">GST</th>
                  <th className="p-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {detailModal.items.map((it) => (
                  <tr key={it._id} className="border-b">
                    <td className="p-2">{it.productName} ({it.sku})</td>
                    <td className="p-2">{it.quantity} {it.unitName} ({it.baseQuantity} pcs)</td>
                    <td className="p-2">{formatINR(it.taxableAmount)}</td>
                    <td className="p-2">{formatINR(it.cgst + it.sgst + it.igst)}</td>
                    <td className="p-2 text-right font-bold">{formatINR(it.totalAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      {/* Assign Vehicle & Dispatch Modal */}
      <Modal open={Boolean(dispatchModal)} onClose={() => setDispatchModal(null)} title={`Assign Vehicle & Dispatch ${dispatchModal?.orderNumber || ''}`}>
        <form onSubmit={submitDispatch} className="space-y-3">
          <SelectField label="Select Fleet Vehicle *" required value={dispatchForm.vehicleId} onChange={(e) => setDispatchForm({ ...dispatchForm, vehicleId: e.target.value })}>
            {vehicles.map((v) => (
              <option key={v._id} value={v._id}>
                {v.vehicleNumber} — {v.transportCompany} ({v.driverName}) [{v.status}]
              </option>
            ))}
          </SelectField>
          <div className="grid grid-cols-3 gap-3">
            <InputField label="LR / GR Number *" required value={dispatchForm.lrNumber} onChange={(e) => setDispatchForm({ ...dispatchForm, lrNumber: e.target.value.toUpperCase() })} />
            <InputField label="Freight Charges" type="number" value={dispatchForm.freightCharges} onChange={(e) => setDispatchForm({ ...dispatchForm, freightCharges: Number(e.target.value) })} />
            <InputField label="Total Cartons/Pkgs" type="number" value={dispatchForm.totalPackages} onChange={(e) => setDispatchForm({ ...dispatchForm, totalPackages: Number(e.target.value) })} />
          </div>
          <InputField label="Dispatch Remarks" value={dispatchForm.remarks} onChange={(e) => setDispatchForm({ ...dispatchForm, remarks: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDispatchModal(null)}>Cancel</Button>
            <Button type="submit" variant="orange">Confirm Dispatch</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ==================== MODULE 11: SALES REGISTER ====================
export function AdminSalesPage() {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    axiosClient.get('/admin/reports?type=sales').then(({ data }) => setRows(data.data || []));
  }, []);

  const validRows = rows.filter((r) => !['Cancelled', 'Rejected'].includes(r.status));
  const totalSales = validRows.reduce((s, r) => s + r.totalAmount, 0);
  const totalGst = validRows.reduce((s, r) => s + r.gst, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">B2B Sales Register & Analytics</h1>
          <p className="text-xs text-slate-500">Confirmed wholesale sales, tax breakdowns, and distributor trade volume</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => exportToCSV(rows, 'rnt-sales.csv')}>
            <Download className="w-3.5 h-3.5" /> CSV
          </Button>
          <Button size="sm" variant="outline" onClick={() => exportToExcel(rows, 'rnt-sales.xlsx')}>
            <Download className="w-3.5 h-3.5" /> Excel
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4">
          <div className="text-xs text-slate-500">Gross B2B Sales Value</div>
          <div className="text-xl font-extrabold text-[#2874f0] mt-1">{formatINR(totalSales)}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">Total GST Output Tax</div>
          <div className="text-xl font-extrabold text-slate-900 mt-1">{formatINR(totalGst)}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">Active Wholesale Orders</div>
          <div className="text-xl font-extrabold text-emerald-700 mt-1">{validRows.length}</div>
        </Card>
      </div>

      <Card className="p-4 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b">
            <tr>
              <th className="py-2 px-3">Order No</th>
              <th className="py-2 px-3">Date</th>
              <th className="py-2 px-3">Distributor</th>
              <th className="py-2 px-3">Subtotal</th>
              <th className="py-2 px-3">GST</th>
              <th className="py-2 px-3">Grand Total</th>
              <th className="py-2 px-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.orderNumber} className="border-b border-slate-100">
                <td className="py-2 px-3 font-mono font-bold">{r.orderNumber}</td>
                <td className="py-2 px-3">{r.date}</td>
                <td className="py-2 px-3">{r.distributor}</td>
                <td className="py-2 px-3">{formatINR(r.subtotal)}</td>
                <td className="py-2 px-3">{formatINR(r.gst)}</td>
                <td className="py-2 px-3 font-bold">{formatINR(r.totalAmount)}</td>
                <td className="py-2 px-3"><StatusBadge status={r.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
