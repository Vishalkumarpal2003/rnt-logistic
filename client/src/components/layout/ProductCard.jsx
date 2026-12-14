import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ShoppingCart, PackageCheck, Boxes } from 'lucide-react';
import { addToCart } from '../../store/cartSlice';
import { pushToast } from '../../store/uiSlice';
import { formatINR } from '../../utils/formatters';

export default function ProductCard({ product }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((s) => s.auth);

  const defaultUnit =
    product.units?.find((u) => u.isDefaultOrderUnit) ||
    product.units?.[1] ||
    product.units?.[0] || { unitName: product.defaultOrderUnit || 'Box', conversionToBase: 1 };

  const [selectedUnitName, setSelectedUnitName] = useState(defaultUnit.unitName);
  const [adding, setAdding] = useState(false);

  const activeUnit = product.units?.find((u) => u.unitName === selectedUnitName) || defaultUnit;
  const availableBase = product.stockSummary?.available || 0;
  const availableInUnit = Math.floor(availableBase / (activeUnit.conversionToBase || 1));

  const tierDiscountPct = product.distributorPricing?.tierDiscountPct || 0;
  const unitPriceRaw =
    activeUnit.unitWholesalePrice ||
    Number(((product.wholesalePrice || 0) * (activeUnit.conversionToBase || 1)).toFixed(2));
  const effectiveUnitPrice = Number((unitPriceRaw * (1 - tierDiscountPct / 100)).toFixed(2));
  const unitMrp = Number(((product.mrp || 0) * (activeUnit.conversionToBase || 1)).toFixed(2));
  const marginPct = unitMrp > 0 ? Math.round(((unitMrp - effectiveUnitPrice) / unitMrp) * 100) : 0;

  const handleAddToCart = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      dispatch(pushToast({ type: 'info', title: 'Login Required', message: 'Sign in with an approved distributor account to add bulk items.' }));
      navigate('/login');
      return;
    }
    setAdding(true);
    try {
      await dispatch(
        addToCart({
          productId: product._id,
          productUnitId: activeUnit._id,
          unitName: activeUnit.unitName,
          quantity: product.minOrderQty || 1,
        })
      ).unwrap();
      dispatch(
        pushToast({
          type: 'success',
          title: 'Added to B2B Cart',
          message: `${product.minOrderQty || 1} ${activeUnit.unitName} of ${product.name}`,
        })
      );
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Could not add item', message: err.message }));
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="bg-white rounded-md border border-slate-200 hover:shadow-lg transition-all flex flex-col overflow-hidden group">
      <Link to={`/products/${product._id}`} className="relative bg-slate-50 p-2 flex items-center justify-center h-48 overflow-hidden">
        <img
          src={product.images?.[0] || '/images/skus/CLM-NB-180S.jpg'}
          alt={product.name}
          onError={(e) => {
            e.currentTarget.src = '/images/skus/CLM-NB-180S.jpg';
          }}
          className="h-full w-full object-contain rounded group-hover:scale-105 transition-transform duration-300"
        />
        <span className="absolute top-2.5 left-2.5 bg-blue-600/90 text-white text-[10px] font-bold px-2 py-0.5 rounded">
          {product.brand?.name || 'RNT'}
        </span>
        {availableBase <= 0 ? (
          <span className="absolute top-2.5 right-2.5 bg-rose-600 text-white text-[10px] font-bold px-2 py-0.5 rounded">
            Out of Stock
          </span>
        ) : availableBase <= (product.lowStockThreshold || 100) ? (
          <span className="absolute top-2.5 right-2.5 bg-amber-500 text-white text-[10px] font-bold px-2 py-0.5 rounded">
            Low Stock
          </span>
        ) : null}
      </Link>

      <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
        <div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
            <span className="font-mono font-semibold text-slate-600">SKU: {product.sku}</span>
            <span>GST {product.gstRate}%</span>
          </div>
          <Link
            to={`/products/${product._id}`}
            className="text-sm font-semibold text-slate-900 hover:text-[#2874f0] line-clamp-2 leading-snug"
          >
            {product.name}
          </Link>

          <div className="mt-2 flex items-baseline gap-2 flex-wrap">
            <span className="text-base font-extrabold text-slate-900">{formatINR(effectiveUnitPrice)}</span>
            <span className="text-xs text-slate-400 line-through">{formatINR(unitMrp)}</span>
            {marginPct > 0 && <span className="text-xs font-bold text-[#388e3c]">{marginPct}% margin</span>}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            per <span className="font-semibold text-slate-700">{activeUnit.unitName}</span> ({activeUnit.conversionToBase}{' '}
            {product.baseUnitName})
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-100">
          {product.units?.length > 1 && (
            <div className="flex items-center gap-1 flex-wrap">
              {product.units.map((u) => (
                <button
                  key={u.unitName}
                  type="button"
                  onClick={() => setSelectedUnitName(u.unitName)}
                  className={`px-2 py-0.5 text-[11px] rounded border font-medium cursor-pointer ${
                    u.unitName === activeUnit.unitName
                      ? 'bg-[#2874f0] text-white border-[#2874f0]'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {u.unitName}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between text-[11px] text-slate-600">
            <span className="flex items-center gap-1">
              <Boxes className="w-3.5 h-3.5 text-[#2874f0]" />
              MOQ: {product.minOrderQty} {product.minOrderUnitName}
            </span>
            <span className="flex items-center gap-1 text-emerald-700 font-medium">
              <PackageCheck className="w-3.5 h-3.5" />
              {availableInUnit} {activeUnit.unitName}s
            </span>
          </div>

          <button
            type="button"
            disabled={adding || availableBase <= 0}
            onClick={handleAddToCart}
            className="w-full py-2 px-3 rounded bg-[#ff9f00] hover:bg-[#f09200] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            {adding ? 'Adding...' : 'Add to Wholesale Cart'}
          </button>
        </div>
      </div>
    </div>
  );
}
