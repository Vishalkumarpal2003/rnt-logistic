import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ShieldCheck, MapPin, Truck, CreditCard, CheckCircle2, AlertCircle } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { fetchCart, resetCartState } from '../../store/cartSlice';
import { fetchMe } from '../../store/authSlice';
import { pushToast } from '../../store/uiSlice';
import { formatINR } from '../../utils/formatters';
import { Button, Card } from '../../components/ui/UiPrimitives';

export default function CheckoutPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((s) => s.auth);
  const { items, summary } = useSelector((s) => s.cart);

  const distributor = user?.distributor;
  const addresses = distributor?.shippingAddresses?.length ? distributor.shippingAddresses : [distributor?.billingAddress].filter(Boolean);

  const [selectedAddrIdx, setSelectedAddrIdx] = useState(0);
  const [deliveryPreference, setDeliveryPreference] = useState('Standard Road Transport');
  const [paymentTerms, setPaymentTerms] = useState(distributor?.paymentTerms || 'Net 30');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    dispatch(fetchCart());
    dispatch(fetchMe());
  }, [dispatch]);

  if (!user || user.role !== 'Distributor' || distributor?.approvalStatus !== 'Approved') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <Card className="p-8 text-center space-y-3">
          <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900">Wholesale Checkout Restricted</h2>
          <p className="text-sm text-slate-600">
            RNT Logistic Private Limited supplies exclusively to approved B2B distributors. Retail checkout is not permitted.
          </p>
          <Button onClick={() => navigate('/')}>Return to Storefront</Button>
        </Card>
      </div>
    );
  }

  const availableCredit = Math.max(0, (distributor.creditLimit || 0) - (distributor.creditUsed || 0));
  const isCreditMode = !['Advance', 'COD'].includes(paymentTerms);
  const exceedsCredit = isCreditMode && summary.totalAmount > availableCredit;

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    if (!items.length) return;
    setSubmitting(true);
    try {
      const shippingAddress = addresses[selectedAddrIdx] || distributor.billingAddress;
      const { data } = await axiosClient.post('/orders/checkout', {
        shippingAddress,
        billingAddress: distributor.billingAddress,
        deliveryPreference,
        paymentTerms,
        notes,
      });
      dispatch(resetCartState());
      dispatch(fetchMe());
      dispatch(
        pushToast({
          type: 'success',
          title: 'Wholesale Order Submitted',
          message: `Order ${data.data.orderNumber} sent for stock verification & approval.`,
        })
      );
      navigate(`/account/orders/${data.data._id}`);
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Checkout Failed', message: err.message }));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6">
      <h1 className="text-xl font-extrabold text-slate-900 mb-4">B2B Wholesale Checkout</h1>

      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-4">
          {/* 1. Distributor & GSTIN */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#2874f0]" />
                1. Approved Distributor & GSTIN Details
              </h2>
              <span className="text-xs font-bold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
                {distributor.priceTier} Tier ({distributor.tierDiscountPercent}% Off)
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-lg border border-slate-200">
              <div>
                <div className="text-slate-500">Company Name</div>
                <div className="font-bold text-slate-900 text-sm">{distributor.companyName}</div>
              </div>
              <div>
                <div className="text-slate-500">Registered GSTIN</div>
                <div className="font-mono font-bold text-slate-900 text-sm">{distributor.gstin}</div>
              </div>
              <div>
                <div className="text-slate-500">Billing Address</div>
                <div className="text-slate-700">
                  {distributor.billingAddress?.line1}, {distributor.billingAddress?.city}, {distributor.billingAddress?.state} -{' '}
                  {distributor.billingAddress?.pincode}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Credit Facility</div>
                <div className="text-slate-700">
                  Available: <strong className="text-emerald-700">{formatINR(availableCredit)}</strong> / Limit:{' '}
                  {formatINR(distributor.creditLimit)}
                </div>
              </div>
            </div>
          </Card>

          {/* 2. Shipping Address */}
          <Card className="p-5">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
              <MapPin className="w-4 h-4 text-[#2874f0]" />
              2. Select Delivery Warehouse / Godown Address
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {addresses.map((addr, idx) => (
                <label
                  key={idx}
                  className={`p-3.5 rounded-lg border cursor-pointer flex items-start gap-2.5 ${
                    selectedAddrIdx === idx ? 'border-[#2874f0] bg-blue-50/60 ring-1 ring-[#2874f0]' : 'border-slate-200'
                  }`}
                >
                  <input
                    type="radio"
                    name="shippingAddr"
                    checked={selectedAddrIdx === idx}
                    onChange={() => setSelectedAddrIdx(idx)}
                    className="mt-1"
                  />
                  <div className="text-xs">
                    <div className="font-bold text-slate-900">{addr.label || 'Delivery Address'}</div>
                    <div className="text-slate-600 mt-0.5">
                      {addr.line1}, {addr.city}, {addr.state} - {addr.pincode}
                    </div>
                    {addr.contactPhone && <div className="text-slate-500 mt-0.5">Ph: {addr.contactPhone}</div>}
                  </div>
                </label>
              ))}
            </div>
          </Card>

          {/* 3. Transport & Payment Terms */}
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#2874f0]" />
              3. Transport & Payment Terms
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Delivery Preference</label>
                <select
                  value={deliveryPreference}
                  onChange={(e) => setDeliveryPreference(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                >
                  <option>Standard Road Transport</option>
                  <option>Express Fleet</option>
                  <option>Priority Dispatch</option>
                  <option>Self Pickup</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Terms</label>
                <select
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                >
                  <option value="Advance">Advance (100% NEFT/RTGS)</option>
                  <option value="COD">COD (Pay on Delivery)</option>
                  <option value="Net 15">Net 15 Credit</option>
                  <option value="Net 30">Net 30 Credit</option>
                  <option value="Net 45">Net 45 Credit</option>
                </select>
              </div>
            </div>

            {exceedsCredit && (
              <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs p-3 rounded flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>
                  Credit total ({formatINR(summary.totalAmount)}) exceeds your available credit ({formatINR(availableCredit)}). Select
                  <strong> Advance</strong> or reduce order size.
                </span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Order Dispatch Notes / PO Reference</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional internal PO number, unloading gate timing, or transport remarks..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </Card>
        </div>

        {/* Order Summary */}
        <div className="lg:col-span-4">
          <Card className="p-5 space-y-4 sticky top-24">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2">
              Order Summary ({items.length} SKUs)
            </h2>
            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
              {items.map((item) => (
                <div key={item._id} className="flex justify-between text-xs border-b border-slate-100 pb-2">
                  <div className="min-w-0 pr-2">
                    <div className="font-semibold text-slate-800 truncate">{item.product?.name}</div>
                    <div className="text-slate-500">
                      {item.quantity} {item.unitName} ({item.baseQuantity} pcs)
                    </div>
                  </div>
                  <div className="font-bold text-slate-900 shrink-0">{formatINR(item.totalAmount)}</div>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 text-sm border-t border-slate-200 pt-3">
              <div className="flex justify-between text-slate-600">
                <span>Taxable Value</span>
                <span>{formatINR(summary.taxableTotal)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Total GST (CGST/SGST/IGST)</span>
                <span>{formatINR(summary.totalGst)}</span>
              </div>
              <div className="flex justify-between font-extrabold text-base text-slate-900 pt-2 border-t border-dashed">
                <span>Grand Total</span>
                <span>{formatINR(summary.totalAmount)}</span>
              </div>
            </div>

            <Button
              type="submit"
              variant="orange"
              size="lg"
              disabled={submitting || !items.length || exceedsCredit || !summary.meetsMinOrderValue}
              className="w-full"
            >
              <CheckCircle2 className="w-4 h-4" />
              {submitting ? 'Submitting Wholesale Order...' : 'SUBMIT WHOLESALE ORDER'}
            </Button>

            <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-[#2874f0] shrink-0" />
              Stock is reserved immediately upon order submission until Admin approval & dispatch.
            </p>
          </Card>
        </div>
      </form>
    </div>
  );
}
