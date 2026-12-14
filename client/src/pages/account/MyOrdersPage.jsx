import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { Package, RefreshCw, Eye, Truck } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { reorderToCart } from '../../store/cartSlice';
import { pushToast } from '../../store/uiSlice';
import { formatDate, formatINR } from '../../utils/formatters';
import { Button, Card, StatusBadge } from '../../components/ui/UiPrimitives';

export default function MyOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  useEffect(() => {
    axiosClient
      .get('/orders')
      .then(({ data }) => setOrders(data.data || []))
      .finally(() => setLoading(false));
  }, []);

  const handleReorder = async (orderId) => {
    try {
      await dispatch(reorderToCart(orderId)).unwrap();
      dispatch(pushToast({ type: 'success', title: 'Added to Cart', message: 'Items from previous order added to your cart.' }));
      navigate('/cart');
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Reorder Failed', message: err.message }));
    }
  };

  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Package className="w-5 h-5 text-[#2874f0]" />
          My Wholesale Orders & Tracking
        </h2>
      </div>

      {loading ? (
        <div className="h-48 bg-slate-100 animate-pulse rounded" />
      ) : orders.length === 0 ? (
        <div className="text-center py-10 text-sm text-slate-500">No wholesale orders placed yet.</div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <div key={order._id} className="border border-slate-200 rounded-lg p-4 hover:border-blue-300 transition-colors">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                <div>
                  <span className="font-mono font-bold text-sm text-slate-900">{order.orderNumber}</span>
                  <span className="text-xs text-slate-500 ml-3">{formatDate(order.createdAt)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={order.status} />
                  {order.shipment?.lrNumber && (
                    <span className="text-[11px] bg-sky-50 text-sky-800 px-2 py-0.5 rounded font-semibold flex items-center gap-1">
                      <Truck className="w-3 h-3" /> LR: {order.shipment.lrNumber}
                    </span>
                  )}
                </div>
              </div>

              <div className="pt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5 text-slate-600">
                  <div>
                    SKUs: <strong>{order.itemsCount}</strong> • Total Units: <strong>{order.totalBaseUnits}</strong> • Terms:{' '}
                    <strong>{order.paymentTerms}</strong>
                  </div>
                  <div>Hub: {order.warehouse?.name || 'Central Hub'}</div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="text-right mr-3">
                    <div className="text-sm font-extrabold text-slate-900">{formatINR(order.totalAmount)}</div>
                    <div className="text-[11px] text-slate-500">incl. GST</div>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => handleReorder(order._id)}>
                    <RefreshCw className="w-3.5 h-3.5" /> Reorder
                  </Button>
                  <Link
                    to={`/account/orders/${order._id}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md bg-[#2874f0] text-white hover:bg-[#1c54b2]"
                  >
                    <Eye className="w-3.5 h-3.5" /> Track & Details
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
