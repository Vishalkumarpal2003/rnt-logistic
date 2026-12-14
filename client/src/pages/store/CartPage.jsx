import React, { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Trash2, ShoppingBag, ArrowRight, AlertTriangle, CheckCircle2, Minus, Plus } from 'lucide-react';
import { fetchCart, removeCartItem, updateCartItem } from '../../store/cartSlice';
import { pushToast } from '../../store/uiSlice';
import { formatINR } from '../../utils/formatters';

export default function CartPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((s) => s.auth);
  const { items, summary } = useSelector((s) => s.cart);

  useEffect(() => {
    if (user) dispatch(fetchCart());
  }, [dispatch, user]);

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center bg-white rounded-lg border border-slate-200 my-8">
        <ShoppingBag className="w-12 h-12 text-[#2874f0] mx-auto mb-3" />
        <h2 className="text-xl font-bold text-slate-900">Sign in to Access Wholesale Cart</h2>
        <p className="text-sm text-slate-500 mt-1">
          Only approved B2B distributors of RNT Logistic Private Limited can maintain bulk carts and place orders.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Link to="/login" className="px-6 py-2.5 bg-[#2874f0] text-white font-bold text-sm rounded">
            Distributor Login
          </Link>
          <Link to="/register-distributor" className="px-6 py-2.5 border border-slate-300 text-slate-700 font-bold text-sm rounded">
            Register Company
          </Link>
        </div>
      </div>
    );
  }

  const handleQtyChange = async (itemId, nextQty) => {
    try {
      await dispatch(updateCartItem({ itemId, quantity: nextQty })).unwrap();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Update Failed', message: err.message }));
    }
  };

  const handleRemove = async (itemId) => {
    await dispatch(removeCartItem(itemId));
    dispatch(pushToast({ type: 'info', title: 'Removed', message: 'Item removed from wholesale cart' }));
  };

  const isApprovedDist = user.role === 'Distributor' && user.distributor?.approvalStatus === 'Approved';
  const movProgress = Math.min(100, Math.round(((summary.totalAmount || 0) / (summary.minOrderValue || 5000)) * 100));

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6">
      <h1 className="text-xl font-extrabold text-slate-900 mb-4">B2B Wholesale Cart ({items.length} SKUs)</h1>

      {items.length === 0 ? (
        <div className="bg-white rounded-lg border border-slate-200 p-12 text-center">
          <ShoppingBag className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-base font-bold text-slate-800">Your wholesale cart is empty</p>
          <p className="text-xs text-slate-500 mt-1">Browse Classmate, Paperkraft, ITC, and Camlin bulk cartons to begin.</p>
          <Link to="/products" className="mt-4 inline-block bg-[#2874f0] text-white text-sm font-bold px-6 py-2.5 rounded">
            Browse Wholesale Catalog
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Cart Items */}
          <div className="lg:col-span-8 space-y-3">
            {items.map((item) => (
              <div key={item._id} className="bg-white rounded-lg border border-slate-200 p-4 flex flex-col sm:flex-row gap-4">
                <img
                  src={item.product?.images?.[0] || '/images/prod-notebook.svg'}
                  alt={item.product?.name}
                  className="w-24 h-24 object-contain bg-slate-50 rounded p-2 shrink-0"
                />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link to={`/products/${item.product?._id}`} className="font-bold text-sm text-slate-900 hover:text-[#2874f0]">
                        {item.product?.name}
                      </Link>
                      <div className="text-xs text-slate-500">
                        {item.product?.brand?.name} • SKU: {item.product?.sku} • HSN: {item.product?.hsnCode}
                      </div>
                    </div>
                    <button
                      onClick={() => handleRemove(item._id)}
                      className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                      title="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <div className="flex items-center border border-slate-300 rounded overflow-hidden">
                      <button
                        onClick={() => handleQtyChange(item._id, item.quantity - 1)}
                        className="px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-xs font-bold">{item.quantity}</span>
                      <button
                        onClick={() => handleQtyChange(item._id, item.quantity + 1)}
                        className="px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="text-xs bg-blue-50 text-[#2874f0] font-semibold px-2.5 py-1 rounded">
                      Unit: {item.unitName} ({item.conversionToBase} {item.product?.baseUnitName}) → Total:{' '}
                      <span className="font-bold">{item.baseQuantity} {item.product?.baseUnitName}s</span>
                    </div>

                    <div className="ml-auto text-right">
                      <div className="text-sm font-extrabold text-slate-900">{formatINR(item.totalAmount)}</div>
                      <div className="text-[11px] text-slate-500">
                        {formatINR(item.unitPrice)}/{item.unitName} + {item.product?.gstRate}% GST
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Price & GST Summary */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-lg border border-slate-200 p-5 space-y-4 sticky top-24">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2.5">
                Wholesale Price & GST Breakdown
              </h2>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Total Base Units</span>
                  <span className="font-semibold">{summary.totalBaseUnits.toLocaleString('en-IN')} pcs</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Gross Subtotal</span>
                  <span className="font-semibold">{formatINR(summary.subtotal)}</span>
                </div>
                {summary.discountTotal > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Tier Discount</span>
                    <span>- {formatINR(summary.discountTotal)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-600">Taxable Value</span>
                  <span className="font-semibold">{formatINR(summary.taxableTotal)}</span>
                </div>
                {summary.isInterState ? (
                  <div className="flex justify-between">
                    <span className="text-slate-600">IGST</span>
                    <span className="font-semibold">{formatINR(summary.igstTotal)}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between">
                      <span className="text-slate-600">CGST</span>
                      <span className="font-semibold">{formatINR(summary.cgstTotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">SGST</span>
                      <span className="font-semibold">{formatINR(summary.sgstTotal)}</span>
                    </div>
                  </>
                )}
                <div className="border-t border-dashed border-slate-200 pt-2.5 flex justify-between text-base font-extrabold text-slate-900">
                  <span>Total Payable (incl. GST)</span>
                  <span>{formatINR(summary.totalAmount)}</span>
                </div>
              </div>

              {/* MOV Check */}
              <div className="bg-slate-50 p-3 rounded border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span>Minimum Order Value ({formatINR(summary.minOrderValue)})</span>
                  <span>{movProgress}%</span>
                </div>
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${summary.meetsMinOrderValue ? 'bg-emerald-500' : 'bg-amber-500'}`}
                    style={{ width: `${movProgress}%` }}
                  />
                </div>
                {!summary.meetsMinOrderValue ? (
                  <p className="text-[11px] text-amber-700 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    Add {formatINR(summary.minOrderValue - summary.totalAmount)} more to meet MOV.
                  </p>
                ) : (
                  <p className="text-[11px] text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    Eligible for wholesale dispatch.
                  </p>
                )}
              </div>

              {!isApprovedDist && (
                <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs p-3 rounded">
                  Only <strong>Approved Distributors</strong> can checkout. Current role/status:{' '}
                  {user.distributor?.approvalStatus || user.role}.
                </div>
              )}

              <button
                type="button"
                disabled={!summary.meetsMinOrderValue || !isApprovedDist}
                onClick={() => navigate('/checkout')}
                className="w-full py-3 rounded bg-[#fb641b] hover:bg-[#e5530e] text-white font-bold text-sm flex items-center justify-center gap-2 shadow cursor-pointer disabled:opacity-50"
              >
                PROCEED TO CHECKOUT
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
