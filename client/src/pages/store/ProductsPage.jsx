import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Filter, SlidersHorizontal, RotateCcw } from 'lucide-react';
import { fetchBrands, fetchCategories, fetchProducts } from '../../store/catalogSlice';
import ProductCard from '../../components/layout/ProductCard';

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const dispatch = useDispatch();
  const { brands, categories, products, pagination, loading } = useSelector((s) => s.catalog);

  const q = searchParams.get('q') || '';
  const brandParam = searchParams.get('brand') || '';
  const categoryParam = searchParams.get('category') || '';
  const sort = searchParams.get('sort') || 'newest';
  const inStock = searchParams.get('inStock') === 'true';
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    if (!brands.length) dispatch(fetchBrands());
    if (!categories.length) dispatch(fetchCategories());
  }, [dispatch, brands.length, categories.length]);

  useEffect(() => {
    const params = {
      limit: 24,
      sort,
    };
    if (q) params.q = q;
    if (brandParam) params.brand = brandParam;
    if (categoryParam) params.category = categoryParam;
    if (inStock) params.inStock = 'true';
    if (searchParams.get('minPrice')) params.minPrice = searchParams.get('minPrice');
    if (searchParams.get('maxPrice')) params.maxPrice = searchParams.get('maxPrice');
    if (searchParams.get('featured')) params.featured = searchParams.get('featured');
    dispatch(fetchProducts(params));
  }, [dispatch, q, brandParam, categoryParam, sort, inStock, searchParams]);

  const updateParam = (key, val) => {
    const next = new URLSearchParams(searchParams);
    if (val) next.set(key, val);
    else next.delete(key);
    setSearchParams(next);
  };

  const toggleMultiParam = (key, slug) => {
    const current = (searchParams.get(key) || '').split(',').filter(Boolean);
    const exists = current.includes(slug);
    const updated = exists ? current.filter((s) => s !== slug) : [...current, slug];
    updateParam(key, updated.join(','));
  };

  const selectedBrands = brandParam.split(',').filter(Boolean);
  const selectedCats = categoryParam.split(',').filter(Boolean);

  const applyPriceFilter = (e) => {
    e.preventDefault();
    const next = new URLSearchParams(searchParams);
    if (minPrice) next.set('minPrice', minPrice);
    else next.delete('minPrice');
    if (maxPrice) next.set('maxPrice', maxPrice);
    else next.delete('maxPrice');
    setSearchParams(next);
  };

  const clearAll = () => {
    setMinPrice('');
    setMaxPrice('');
    setSearchParams({});
  };

  const FilterPanel = () => (
    <div className="bg-white rounded-lg border border-slate-200 p-4 space-y-5">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h3 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
          <Filter className="w-4 h-4 text-[#2874f0]" />
          Wholesale Filters
        </h3>
        <button onClick={clearAll} className="text-xs font-semibold text-[#2874f0] hover:underline flex items-center gap-1 cursor-pointer">
          <RotateCcw className="w-3 h-3" /> Reset
        </button>
      </div>

      {/* Brands */}
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Brands</h4>
        <div className="space-y-1.5">
          {brands.map((b) => (
            <label key={b._id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedBrands.includes(b.slug)}
                onChange={() => toggleMultiParam('brand', b.slug)}
                className="rounded border-slate-300 text-[#2874f0]"
              />
              <span>{b.name}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Categories */}
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Categories</h4>
        <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
          {categories.map((c) => (
            <label key={c._id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedCats.includes(c.slug)}
                onChange={() => toggleMultiParam('category', c.slug)}
                className="rounded border-slate-300 text-[#2874f0]"
              />
              <span>{c.name}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Price Range */}
      <form onSubmit={applyPriceFilter}>
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Base Unit Rate (INR)</h4>
        <div className="flex items-center gap-2">
          <input
            type="number"
            placeholder="Min"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded"
          />
          <span className="text-slate-400">-</span>
          <input
            type="number"
            placeholder="Max"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded"
          />
        </div>
        <button type="submit" className="mt-2 w-full py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 rounded cursor-pointer">
          Apply Price
        </button>
      </form>

      {/* Availability */}
      <div>
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={inStock}
            onChange={(e) => updateParam('inStock', e.target.checked ? 'true' : '')}
            className="rounded border-slate-300 text-[#2874f0]"
          />
          In-Stock SKUs Only
        </label>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5">
      <div className="flex flex-col lg:flex-row gap-5">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-64 shrink-0">
          <FilterPanel />
        </aside>

        {/* Main Content */}
        <div className="flex-1 min-w-0 space-y-4">
          {/* Header & Sort Bar */}
          <div className="bg-white rounded-lg border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileFiltersOpen((v) => !v)}
                className="lg:hidden inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 border border-slate-300 rounded"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" /> Filters
              </button>
              <div>
                <h1 className="text-base font-bold text-slate-900">
                  {q ? `Search results for "${q}"` : 'Wholesale Stationery Catalog'}
                </h1>
                <p className="text-xs text-slate-500">Showing {products.length} of {pagination.total || products.length} SKUs</p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-500 hidden sm:inline">Sort By:</span>
              {[
                { id: 'newest', label: 'Newest' },
                { id: 'popular', label: 'Best Selling' },
                { id: 'price_asc', label: 'Price: Low-High' },
                { id: 'price_desc', label: 'Price: High-Low' },
              ].map((s) => (
                <button
                  key={s.id}
                  onClick={() => updateParam('sort', s.id)}
                  className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                    sort === s.id ? 'text-[#2874f0] bg-blue-50 border border-blue-200' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {mobileFiltersOpen && (
            <div className="lg:hidden">
              <FilterPanel />
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-80 bg-white rounded-md border border-slate-200 animate-pulse" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-white rounded-lg border border-slate-200 p-12 text-center">
              <p className="text-base font-bold text-slate-800">No stationery SKUs matched your filters</p>
              <p className="text-xs text-slate-500 mt-1">Try resetting filters or searching by brand name or SKU.</p>
              <button onClick={clearAll} className="mt-4 px-4 py-2 bg-[#2874f0] text-white text-xs font-bold rounded cursor-pointer">
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {products.map((p) => (
                <ProductCard key={p._id} product={p} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
