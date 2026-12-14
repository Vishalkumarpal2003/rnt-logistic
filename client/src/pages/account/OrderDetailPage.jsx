import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { ArrowLeft, Download, Truck, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { pushToast } from '../../store/uiSlice';
import { formatDateTime, formatINR } from '../../utils/formatters';
import { Button, Card, Modal, StatusBadge } from '../../components/ui/UiPrimitives';

export default function OrderDetailPage() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [returnModal, setReturnModal] = useState(false);
  const [returnReason, setReturnReason] = useState('');

  const load = () => {
    setLoading(true);
    axiosClient
      .get(`/orders/${id}`)
      .then((res) => setData(res.data.data))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [id]);

  const handleDownloadPdf = async (invoiceId, invoiceNumber) => {
    try {
      const res = await axiosClient.get(`/finance/invoices/${invoiceId}/pdf`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${invoiceNumber}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'PDF Failed', message: err.message }));
    }
  };

  const handleCancelOrder = async () => {
    try {
      await axiosClient.post(`/orders/${id}/cancel`, { reason: 'Cancelled by distributor before dispatch' });
      dispatch(pushToast({ type: 'info', title: 'Order Cancelled', message: 'Reserved stock has been released.' }));
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Cannot Cancel', message: err.message }));
    }
  };

  const handleReturnSubmit = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.post('/finance/returns', {
        orderId: data.order._id,
        reason: returnReason,
        items: data.items.map((i) => ({
          product: i.product?._id || i.product,
          productName: i.productName,
          sku: i.sku,
          unitName: i.unitName,
          conversionToBase: i.conversionToBase,
          quantity: 1,
          unitPrice: i.unitPrice,
          gstRate: i.gstRate,
          condition: 'Damaged',
        })),
      });
      setReturnModal(false);
      dispatch(pushToast({ type: 'success', title: 'Return Requested', message: 'Credit note/return request logged for inspection.' }));
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Failed', message: err.message }));
    }
  };

  if (loading || !data) return <Card className="p-8 text-center text-sm text-slate-500">Loading order details...</Card>;

  const { order, items } = data;
  const shipment = order.shipment;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/account/orders" className="text-xs font-semibold text-[#2874f0] flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to My Orders
        </Link>
        <div className="flex items-center gap-2">
          {order.invoice && (
            <Button size="sm" onClick={() => handleDownloadPdf(order.invoice._id, order.invoice.invoiceNumber)}>
              <Download className="w-3.5 h-3.5" /> Download GST Invoice PDF
            </Button>
          )}
          {['Pending', 'Approved'].includes(order.status) && (
            <Button size="sm" variant="danger" onClick={handleCancelOrder}>
              <XCircle className="w-3.5 h-3.5" /> Cancel Order
            </Button>
          )}
          {order.status === 'Delivered' && (
            <Button size="sm" variant="outline" onClick={() => setReturnModal(true)}>
              <RotateCcw className="w-3.5 h-3.5" /> Request Return / Credit Note
            </Button>
          )}
        </div>
      </div>

      {/* Header Card */}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h1 className="text-lg font-extrabold text-slate-900">Order {order.orderNumber}</h1>
            <p className="text-xs text-slate-500">
              Placed on {formatDateTime(order.createdAt)} • Terms: {order.paymentTerms} • Delivery: {order.deliveryPreference}
            </p>
          </div>
          <StatusBadge status={order.status} />
        </div>

        {/* Visual Timeline */}
        <div className="mt-4 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Order Processing Timeline</h3>
          <div className="space-y-2">
            {(order.timeline || []).map((ev, idx) => (
              <div key={idx} className="flex items-start gap-3 text-xs">
                <CheckCircle2 className="w-4 h-4 text-[#2874f0] shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-slate-900">{ev.status}</span>
                  <span className="text-slate-400 ml-2">{formatDateTime(ev.timestamp)}</span>
                  <p className="text-slate-600">{ev.note}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* Shipment / Fleet Tracking */}
      {shipment && (
        <Card className="p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Truck className="w-4 h-4 text-[#2874f0]" />
            Transport & Fleet Tracking ({shipment.shipmentNumber})
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-sky-50/70 p-3.5 rounded border border-sky-100">
            <div>
              <div className="text-slate-500">LR / GR Number</div>
              <div className="font-bold text-slate-900">{shipment.lrNumber}</div>
            </div>
            <div>
              <div className="text-slate-500">Vehicle & Carrier</div>
              <div className="font-bold text-slate-900">
                {shipment.vehicle?.vehicleNumber} ({shipment.transportCompany})
              </div>
            </div>
            <div>
              <div className="text-slate-500">Driver Contact</div>
              <div className="font-bold text-slate-900">
                {shipment.driverName} ({shipment.driverPhone})
              </div>
            </div>
            <div>
              <div className="text-slate-500">POD / Status</div>
              <div className="font-bold text-emerald-700">{shipment.podSignedBy ? `Signed: ${shipment.podSignedBy}` : shipment.status}</div>
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            {(shipment.trackingEvents || []).map((te, idx) => (
              <div key={idx} className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                <div>
                  <span className="font-semibold text-slate-800">{te.status}</span> — {te.location} ({te.remarks})
                </div>
                <span className="text-slate-400">{formatDateTime(te.timestamp)}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Line Items */}
      <Card className="p-5 overflow-x-auto">
        <h2 className="text-sm font-bold text-slate-900 mb-3">Ordered Items & GST Split</h2>
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-600 border-b">
            <tr>
              <th className="py-2 px-3">Product / SKU</th>
              <th className="py-2 px-3">HSN</th>
              <th className="py-2 px-3">Qty & Unit</th>
              <th className="py-2 px-3">Rate</th>
              <th className="py-2 px-3">Taxable</th>
              <th className="py-2 px-3">GST</th>
              <th className="py-2 px-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item._id} className="border-b border-slate-100">
                <td className="py-2.5 px-3">
                  <div className="font-semibold text-slate-900">{item.productName}</div>
                  <div className="text-slate-500">{item.sku}</div>
                </td>
                <td className="py-2.5 px-3 font-mono">{item.hsnCode}</td>
                <td className="py-2.5 px-3">
                  {item.quantity} {item.unitName} ({item.baseQuantity} pcs)
                </td>
                <td className="py-2.5 px-3">{formatINR(item.unitPrice)}</td>
                <td className="py-2.5 px-3">{formatINR(item.taxableAmount)}</td>
                <td className="py-2.5 px-3">{formatINR(item.cgst + item.sgst + item.igst)} ({item.gstRate}%)</td>
                <td className="py-2.5 px-3 text-right font-bold">{formatINR(item.totalAmount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal open={returnModal} onClose={() => setReturnModal(false)} title="Submit Return / Credit Note Request">
        <form onSubmit={handleReturnSubmit} className="space-y-3">
          <label className="block text-xs font-semibold text-slate-700">Reason for Return / Shortage / Damage</label>
          <textarea
            required
            rows={3}
            value={returnReason}
            onChange={(e) => setReturnReason(e.target.value)}
            placeholder="Describe damaged cartons or shortage quantity..."
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setReturnModal(false)}>Cancel</Button>
            <Button type="submit">Submit Request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
