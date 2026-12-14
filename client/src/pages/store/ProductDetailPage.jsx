import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  ShoppingCart,
  Zap,
  CheckCircle2,
  Package,
  ShieldCheck,
  Truck,
  ArrowLeft,
  Minus,
  Plus,
} from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { addToCart } from '../../store/cartSlice';
import { pushToast } from '../../store/uiSlice';
import { formatINR } from '../../utils/formatters';
import ProductCard from '../../components/layout/ProductCard';
import { findFallbackProduct } from '../../data/catalogFallback';

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useSelector((s) => s.auth);

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedUnitName, setSelectedUnitName] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    axiosClient
      .get(`/catalog/products/${id}`)
      .then(({ data }) => {
        if (!active) return;
        const p = data.data;
        setProduct(p);
        setRelated(data.related || []);
        const defUnit = p.units?.find((u) => u.isDefaultOrderUnit) || p.units?.[0];
        setSelectedUnitName(defUnit?.unitName || p.defaultOrderUnit || 'Box');
        setQuantity(p.minOrderQty || 1);
        setSelectedImage(0);
      })
      .catch(() => {
        if (!active) return;
        const fb = findFallbackProduct(id);
        if (fb) {
          setProduct(fb.product);
          setRelated(fb.related);
          const defUnit = fb.product.units?.find((u) => u.isDefaultOrderUnit) || fb.product.units?.[0];
          setSelectedUnitName(defUnit?.unitName || fb.product.defaultOrderUnit || 'Box');
          setQuantity(fb.product.minOrderQty || 1);
          setSelectedImage(0);
        } else {
          setProduct(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="h-96 bg-white rounded-lg animate-pulse" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center">
        <h2 className="text-xl font-bold text-slate-900">Product not found</h2>
        <Link to="/products" className="text-sm text-[#2874f0] font-semibold mt-2 inline-block">
          ← Back to Wholesale Catalog
        </Link>
      </div>
    );
  }

  const activeUnit =
    product.units?.find((u) => u.unitName === selectedUnitName) ||
    product.units?.[0] || { unitName: 'Piece', conversionToBase: 1, unitWholesalePrice: product.wholesalePrice };

  const tierDiscountPct = product.distributorPricing?.tierDiscountPct || 0;
  const rawUnitPrice =
    activeUnit.unitWholesalePrice || Number(((product.wholesalePrice || 0) * activeUnit.conversionToBase).toFixed(2));
  const effectiveUnitPrice = Number((rawUnitPrice * (1 - tierDiscountPct / 100)).toFixed(2));
  const lineTaxable = effectiveUnitPrice * quantity;
  const lineGst = (lineTaxable * (product.gstRate || 12)) / 100;
  const totalBaseUnits = quantity * activeUnit.conversionToBase;
  const availableBase = product.stockSummary?.available || 0;
  const maxOrderableInUnit = Math.floor(availableBase / activeUnit.conversionToBase);

  const handleAdd = async (goToCheckout = false) => {
    if (!user) {
      dispatch(pushToast({ type: 'info', title: 'Sign in required', message: 'Login as an approved distributor to place wholesale orders.' }));
      navigate('/login');
      return;
    }
    try {
      await dispatch(
        addToCart({
          productId: product._id,
          productUnitId: activeUnit._id,
          unitName: activeUnit.unitName,
          quantity,
        })
      ).unwrap();
      dispatch(pushToast({ type: 'success', title: 'Cart Updated', message: `Added ${quantity} ${activeUnit.unitName} (${totalBaseUnits} ${product.baseUnitName})` }));
      if (goToCheckout) navigate('/cart');
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Action Failed', message: err.message }));
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 space-y-6">
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Link to="/products" className="hover:text-[#2874f0] flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> Catalog
        </Link>
        <span>/</span>
        <span>{product.category?.name}</span>
        <span>/</span>
        <span className="text-slate-800 font-medium truncate">{product.name}</span>
      </div>

      <div className="bg-white rounded-lg border border-slate-200 p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Image Gallery */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex gap-3">
            <div className="flex flex-col gap-2">
              {(product.images?.length ? product.images : ['/images/prod-notebooks.jpg']).map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setSelectedImage(idx)}
                  className={`w-16 h-16 rounded border p-1 cursor-pointer bg-slate-50 overflow-hidden ${
                    selectedImage === idx ? 'border-[#2874f0] ring-2 ring-[#2874f0]/20' : 'border-slate-200'
                  }`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover rounded-xs" />
                </button>
              ))}
            </div>
            <div className="flex-1 bg-slate-50 rounded-lg border border-slate-200 p-4 flex items-center justify-center min-h-[300px] overflow-hidden">
              <img
                src={(product.images && product.images[selectedImage]) || '/images/prod-notebooks.jpg'}
                alt={product.name}
                className="max-h-72 w-full object-contain rounded"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleAdd(false)}
              disabled={availableBase <= 0}
              className="py-3.5 rounded-sm bg-[#ff9f00] hover:bg-[#e68f00] text-white font-bold text-sm flex items-center justify-center gap-2 shadow cursor-pointer disabled:opacity-50"
            >
              <ShoppingCart className="w-4 h-4" />
              ADD TO CART
            </button>
            <button
              type="button"
              onClick={() => handleAdd(true)}
              disabled={availableBase <= 0}
              className="py-3.5 rounded-sm bg-[#fb641b] hover:bg-[#e25510] text-white font-bold text-sm flex items-center justify-center gap-2 shadow cursor-pointer disabled:opacity-50"
            >
              <Zap className="w-4 h-4" />
              BULK ORDER NOW
            </button>
          </div>
        </div>

        {/* Right Details & Wholesale Controls */}
        <div className="lg:col-span-7 space-y-5">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="bg-blue-50 text-[#2874f0] text-xs font-bold px-2.5 py-0.5 rounded border border-blue-200">
                {product.brand?.name}
              </span>
              <span className="text-xs font-mono text-slate-500">SKU: {product.sku}</span>
              <span className="text-xs font-mono text-slate-500">HSN: {product.hsnCode}</span>
              <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                GST {product.gstRate}%
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{product.name}</h1>
            <p className="text-sm text-slate-600 mt-1">{product.shortDescription}</p>
          </div>

          {/* Wholesale Pricing Box */}
          <div className="bg-blue-50/60 border border-blue-100 rounded-lg p-4 space-y-2">
            <div className="flex items-baseline gap-3 flex-wrap">
              <span className="text-2xl font-extrabold text-slate-900">{formatINR(effectiveUnitPrice)}</span>
              <span className="text-sm text-slate-500">per {activeUnit.unitName} (excl. GST)</span>
              {tierDiscountPct > 0 && (
                <span className="text-xs font-bold bg-emerald-600 text-white px-2 py-0.5 rounded">
                  {product.distributorPricing.tier} Tier: {tierDiscountPct}% Off
                </span>
              )}
            </div>
            <div className="text-xs text-slate-600 flex flex-wrap gap-4">
              <span>Base Rate: {formatINR(product.wholesalePrice)} / {product.baseUnitName}</span>
              <span>MRP: {formatINR(product.mrp)} / {product.baseUnitName}</span>
              <span>Conversion: 1 {activeUnit.unitName} = {activeUnit.conversionToBase} {product.baseUnitName}s</span>
            </div>
          </div>

          {/* Packaging Unit Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              Select Packaging Unit (Carton / Box / {product.baseUnitName})
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {(product.units || []).map((u) => (
                <button
                  key={u.unitName}
                  type="button"
                  onClick={() => setSelectedUnitName(u.unitName)}
                  className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                    activeUnit.unitName === u.unitName
                      ? 'border-[#2874f0] bg-blue-50 ring-2 ring-[#2874f0]/20'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-sm font-bold text-slate-900">{u.unitName}</div>
                  <div className="text-xs text-slate-500">{u.conversionToBase} {product.baseUnitName}s</div>
                  <div className="text-xs font-bold text-[#2874f0] mt-1">
                    {formatINR(u.unitWholesalePrice || product.wholesalePrice * u.conversionToBase)}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Quantity & Stock Availability */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center border-t border-b border-slate-100 py-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                Order Quantity ({activeUnit.unitName}s)
              </label>
              <div className="inline-flex items-center border border-slate-300 rounded-md overflow-hidden">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-3 py-2 bg-slate-50 hover:bg-slate-100 cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                  className="w-20 text-center text-sm font-bold py-2 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="px-3 py-2 bg-slate-50 hover:bg-slate-100 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Total Units: <span className="font-bold text-slate-800">{totalBaseUnits.toLocaleString('en-IN')} {product.baseUnitName}s</span>
              </p>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center gap-2 text-emerald-700 font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                Available Stock: {maxOrderableInUnit.toLocaleString('en-IN')} {activeUnit.unitName}s ({availableBase.toLocaleString('en-IN')} {product.baseUnitName}s)
              </div>
              <div className="flex items-center gap-2 text-slate-600">
                <Package className="w-4 h-4 text-[#2874f0]" />
                Minimum Order Quantity (MOQ): {product.minOrderQty} {product.minOrderUnitName}
              </div>
              <div className="flex items-center gap-2 text-slate-600">
                <Truck className="w-4 h-4 text-[#2874f0]" />
                Estimated Taxable + GST: <span className="font-bold text-slate-900">{formatINR(lineTaxable + lineGst)}</span>
              </div>
            </div>
          </div>

          {/* Description & Specifications */}
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 mb-1">Product Description</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{product.description}</p>
            </div>

            {product.specifications && Object.keys(product.specifications).length > 0 && (
              <div>
                <h3 className="text-sm font-bold text-slate-900 mb-2">Technical Specifications</h3>
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-xs">
                    <tbody>
                      {Object.entries(product.specifications).map(([k, v]) => (
                        <tr key={k} className="border-b border-slate-100 last:border-none">
                          <td className="bg-slate-50 px-4 py-2 font-semibold text-slate-600 w-1/3">{k}</td>
                          <td className="px-4 py-2 text-slate-900">{v}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 p-3 rounded border border-slate-200">
              <ShieldCheck className="w-4 h-4 text-[#2874f0] shrink-0" />
              <span>Wholesale B2B supply strictly for approved RNT Logistic distributors. Retail checkout disabled.</span>
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="bg-white rounded-lg border border-slate-200 p-5">
          <h2 className="text-lg font-extrabold text-slate-900 mb-4">Related Wholesale Stationery</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {related.slice(0, 4).map((p) => (
              <ProductCard key={p._id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
