import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  ArrowRight,
  ChevronRight,
  Truck,
  ShieldCheck,
  FileSpreadsheet,
  CreditCard,
  Award,
  Sparkles,
  TrendingUp,
  Layers,
  MapPin,
  Quote,
  CheckCircle2,
  Package,
} from 'lucide-react';
import { fetchBrands, fetchCategories, fetchProducts } from '../../store/catalogSlice';
import ProductCard from '../../components/layout/ProductCard';

const BANNERS = [
  {
    badge: 'B2B WHOLESALE SEASONAL DRIVE',
    title: 'Classmate, Paperkraft & ITC Bulk Cartons — Complete Range Live',
    subtitle:
      'Notebooks, long books, executive diaries, copier paper reams, ledger registers, pens & school kits with 100% GST Input Tax Credit.',
    cta: 'Shop Classmate & Paperkraft',
    to: '/products?brand=classmate,paperkraft',
    image: '/images/hero-stationery.jpg',
    bg: 'from-[#0f172a]/92 via-[#1e3a8a]/88 to-[#2874f0]/80',
  },
  {
    badge: 'RNT LOGISTIC FLEET & BULK DISPATCH',
    title: 'Dedicated 14ft, 17ft & 20ft Truck Fleet for Pan-India Supply',
    subtitle:
      'Direct institutional & distributor carton dispatch from 9, Dharmatalla Road, Ghusuri, Howrah, Kolkata with LR/GR tracking and Net 30 / Net 45 terms.',
    cta: 'Explore ITC & Office Supplies',
    to: '/products?brand=itc',
    image: '/images/fleet-hub.jpg',
    bg: 'from-[#0f172a]/92 via-[#1e40af]/85 to-[#0284c7]/80',
  },
];

const FLEET_GALLERY = [
  {
    title: 'Central Distribution Hub & Fleet Lineup',
    subtitle: 'White cargo vans & box trucks staged outside RNT Logistic loading bays',
    badge: 'Multi-Hub Dispatch',
    image: '/images/fleet-hub.jpg',
  },
  {
    title: '14ft Box Truck — Palletized Carton Loading',
    subtitle: 'Moisture-protected master cartons of Classmate, Paperkraft & ITC copier paper',
    badge: '14ft & 17ft LCV',
    image: '/images/fleet-truck-loading.jpg',
  },
  {
    title: 'Dock-to-Dealer Wholesale Transport',
    subtitle: 'Scheduled interstate freight carriers with LR/GR & E-Way Bill tracking',
    badge: 'PAN-India Delivery',
    image: '/images/fleet-truck-dock.jpg',
  },
];

const VISUAL_GALLERY = [
  { label: 'Classmate Spiral & Long Notebooks', image: '/images/prod-notebooks.jpg', to: '/products?brand=classmate' },
  { label: 'Paperkraft Executive Diaries', image: '/images/prod-diaries.jpg', to: '/products?brand=paperkraft' },
  { label: 'ITC Accounting & Ledger Registers', image: '/images/prod-registers.jpg', to: '/products?category=registers' },
  { label: 'ITC A4 / A3 Copier Paper Reams', image: '/images/prod-copier.jpg', to: '/products?brand=itc' },
  { label: 'Octane Gel Pens & Pencils', image: '/images/prod-pens.jpg', to: '/products?category=pens-pencils' },
  { label: 'Box Files & Office Supplies', image: '/images/prod-office-files.jpg', to: '/products?category=office-supplies' },
  { label: 'Geometry & Art Desk Supplies', image: '/images/prod-desk-supplies.jpg', to: '/products?category=geometry-boxes' },
  { label: 'RNT Bulk Transport Fleet', image: '/images/fleet-truck-dock.jpg', to: '/products' },
];

const BRAND_TABS = [
  { id: 'all', label: 'All Supplied Products' },
  { id: 'classmate', label: 'Classmate (ITC)' },
  { id: 'paperkraft', label: 'Paperkraft (ITC)' },
  { id: 'itc', label: 'ITC Paper & Registers' },
];

export default function HomePage() {
  const dispatch = useDispatch();
  const { brands, categories, products, loading } = useSelector((s) => s.catalog);
  const { user } = useSelector((s) => s.auth);
  const [bannerIdx, setBannerIdx] = useState(0);
  const [activeBrandTab, setActiveBrandTab] = useState('all');

  useEffect(() => {
    dispatch(fetchBrands());
    dispatch(fetchCategories());
    dispatch(fetchProducts({ limit: 50 }));
  }, [dispatch]);

  useEffect(() => {
    const id = setInterval(() => setBannerIdx((i) => (i + 1) % BANNERS.length), 6500);
    return () => clearInterval(id);
  }, []);

  const bestSellers = products.filter((p) => p.isBestSeller);
  const recommended = products.filter((p) => p.isRecommended);
  const featured = products.filter((p) => p.isFeatured);
  const activeBanner = BANNERS[bannerIdx];

  const brandShowcaseProducts = useMemo(() => {
    if (activeBrandTab === 'all') return products.slice(0, 12);
    return products.filter((p) => p.brand?.slug === activeBrandTab).slice(0, 12);
  }, [products, activeBrandTab]);

  return (
    <div className="space-y-5 pb-10">
      {/* Top Category Strip */}
      <section className="bg-white border-b border-slate-200 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4 overflow-x-auto no-scrollbar">
          {categories.slice(0, 9).map((cat) => (
            <Link
              key={cat._id}
              to={`/products?category=${cat.slug}`}
              className="flex flex-col items-center gap-1.5 min-w-[92px] group shrink-0"
            >
              <div className="w-16 h-14 rounded-xl bg-slate-50 border border-slate-200 overflow-hidden flex items-center justify-center group-hover:border-[#2874f0] group-hover:scale-105 transition-all">
                <img
                  src={cat.image || '/images/prod-notebooks.jpg'}
                  alt={cat.name}
                  onError={(e) => {
                    e.currentTarget.src = '/images/prod-notebooks.jpg';
                  }}
                  className="w-full h-full object-cover"
                />
              </div>
              <span className="text-xs font-semibold text-slate-700 group-hover:text-[#2874f0] text-center whitespace-nowrap">
                {cat.name}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 space-y-6">
        {/* Hero Banner + Prominent Founder Portrait Card */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-8 rounded-xl text-white p-6 sm:p-9 shadow-md relative overflow-hidden flex flex-col justify-between min-h-[340px]">
            <img
              src={activeBanner.image}
              alt="RNT Logistic Stationery & Distribution"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className={`absolute inset-0 bg-gradient-to-r ${activeBanner.bg}`} />

            <div className="max-w-xl relative z-10 space-y-3">
              <span className="inline-block bg-[#ffe500] text-slate-900 text-[11px] font-extrabold px-2.5 py-0.5 rounded uppercase tracking-wider">
                {activeBanner.badge}
              </span>
              <h1 className="text-2xl sm:text-4xl font-extrabold leading-tight">{activeBanner.title}</h1>
              <p className="text-sm sm:text-base text-blue-100">{activeBanner.subtitle}</p>
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <Link
                  to={activeBanner.to}
                  className="bg-white text-[#1e40af] font-bold text-sm px-5 py-2.5 rounded-md shadow hover:bg-blue-50 inline-flex items-center gap-2"
                >
                  {activeBanner.cta}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                {!user && (
                  <Link
                    to="/register-distributor"
                    className="bg-white/15 hover:bg-white/25 text-white border border-white/30 font-semibold text-sm px-5 py-2.5 rounded-md backdrop-blur-xs"
                  >
                    Apply for B2B Distributorship
                  </Link>
                )}
              </div>
            </div>

            <div className="relative z-10 pt-5 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-blue-100">
                <Package className="w-4 h-4 text-[#ffe500]" />
                <span>{products.length}+ Active Wholesale SKUs Ready for Dispatch</span>
              </div>
              <div className="flex items-center gap-2">
                {BANNERS.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setBannerIdx(idx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === bannerIdx ? 'w-7 bg-[#ffe500]' : 'w-2 bg-white/40'
                    }`}
                    aria-label={`Banner ${idx + 1}`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Founder Spotlight Card inside Hero */}
          <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#2874f0]">
                  <Award className="w-3.5 h-3.5" />
                  Founder &amp; Leadership
                </span>
                <span className="text-[10px] font-bold bg-blue-50 text-[#1e40af] px-2 py-0.5 rounded-full">
                  RNT Logistic
                </span>
              </div>
              <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-100 aspect-[4/3]">
                <img
                  src="/founder-photo.jpg"
                  alt="Founder of RNT Logistic"
                  className="w-full h-full object-cover object-[50%_55%]"
                />
              </div>
              <h2 className="mt-3 text-base font-extrabold text-slate-900">Founder — RNT Logistic</h2>
              <p className="text-xs font-semibold text-[#2874f0]">Founder &amp; Managing Director</p>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                Committed to reliable stationery distribution, genuine Classmate, Paperkraft &amp; ITC supplies, and on-time fleet delivery.
              </p>
            </div>
            <a
              href="#founder-section"
              className="mt-3 pt-2.5 border-t border-slate-100 text-xs font-bold text-[#2874f0] hover:underline inline-flex items-center justify-between"
            >
              <span>Read Founder&apos;s Message</span>
              <ChevronRight className="w-4 h-4" />
            </a>
          </div>
        </section>

        {/* B2B Value Propositions Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { icon: ShieldCheck, title: 'Verified B2B Trade', desc: 'GSTIN verified wholesale partners' },
            { icon: CreditCard, title: 'Flexible Credit Limits', desc: 'Net 15 / 30 / 45 terms for dealers' },
            { icon: FileSpreadsheet, title: 'Automated GST Invoices', desc: 'CGST, SGST & IGST PDF + Ledger' },
            { icon: Truck, title: 'RNT Fleet Logistics', desc: 'LR/GR tracked 14ft–20ft truck dispatch' },
          ].map((item) => (
            <div key={item.title} className="bg-white rounded-lg border border-slate-200 p-3.5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-50 text-[#2874f0] flex items-center justify-center shrink-0">
                <item.icon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-900">{item.title}</h3>
                <p className="text-[11px] text-slate-500">{item.desc}</p>
              </div>
            </div>
          ))}
        </section>

        {/* Brand Collections Supplied */}
        <section className="bg-white rounded-lg border border-slate-200 p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Award className="w-5 h-5 text-[#2874f0]" />
                Stationery Brands We Supply
              </h2>
              <p className="text-xs text-slate-500">
                Independent wholesale distribution across ITC Limited (Classmate, Paperkraft, ITC PSPD) and leading stationery brands
              </p>
            </div>
            <Link to="/products" className="text-xs font-bold text-[#2874f0] hover:underline flex items-center gap-1">
              View All <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {brands.map((b) => (
              <Link
                key={b._id}
                to={`/products?brand=${b.slug}`}
                className="border border-slate-200 rounded-lg p-3 hover:border-[#2874f0] hover:shadow-md transition-all flex flex-col items-center text-center gap-2 bg-slate-50/50"
              >
                <img src={b.logo || '/images/brand-classmate.svg'} alt={b.name} className="h-12 w-full object-contain rounded" />
                <div>
                  <div className="text-xs font-bold text-slate-900">{b.name}</div>
                  <div className="text-[10px] text-slate-500">{b.manufacturer}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Complete ITC, Classmate & Paperkraft Wholesale Product Showcase */}
        <section className="bg-white rounded-lg border border-slate-200 p-5 shadow-2xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Layers className="w-5 h-5 text-[#2874f0]" />
                Complete Classmate, Paperkraft &amp; ITC Product Range
              </h2>
              <p className="text-xs text-slate-500">
                Browse notebooks, long books, practical &amp; drawing books, executive diaries, copier paper, registers, pens &amp; school kits
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {BRAND_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveBrandTab(tab.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                    activeBrandTab === tab.id
                      ? 'bg-[#2874f0] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {loading && products.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <div key={i} className="h-80 bg-slate-100 animate-pulse rounded-md" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {brandShowcaseProducts.map((p) => (
                <ProductCard key={p._id} product={p} />
              ))}
            </div>
          )}

          <div className="mt-5 text-center">
            <Link
              to={activeBrandTab === 'all' ? '/products' : `/products?brand=${activeBrandTab}`}
              className="inline-flex items-center gap-2 bg-[#2874f0] hover:bg-[#1c54b2] text-white text-xs font-bold px-5 py-2.5 rounded-md shadow-xs"
            >
              View All {products.length} Stationery Products in Catalog
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>

        {/* RNT Logistic Truck & Fleet Showcase */}
        <section className="bg-white rounded-lg border border-slate-200 p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Truck className="w-5 h-5 text-[#2874f0]" />
                RNT Fleet &amp; Wholesale Dispatch Gallery
              </h2>
              <p className="text-xs text-slate-500">
                Dedicated 14ft Trucks, 17ft Trucks &amp; 20ft Containers delivering carton orders safely from our distribution hubs
              </p>
            </div>
            <Link to="/register-distributor" className="text-xs font-bold text-[#2874f0] hover:underline flex items-center gap-1">
              Partner for Bulk Supply <ChevronRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {FLEET_GALLERY.map((item) => (
              <div
                key={item.title}
                className="group rounded-lg border border-slate-200 overflow-hidden bg-slate-50 flex flex-col"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-slate-200">
                  <img
                    src={item.image}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <span className="absolute top-2.5 left-2.5 bg-[#0f172a]/85 text-white text-[10px] font-bold px-2.5 py-1 rounded-full">
                    {item.badge}
                  </span>
                </div>
                <div className="p-3.5">
                  <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                  <p className="text-xs text-slate-500 mt-1">{item.subtitle}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Dedicated Founder & Leadership Section */}
        <section
          id="founder-section"
          className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm scroll-mt-20"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-5 bg-[#172337] p-6 sm:p-8 flex items-center justify-center">
              <div className="w-full max-w-sm rounded-xl overflow-hidden border-2 border-[#ffe500]/50 shadow-xl bg-slate-900 aspect-[4/5]">
                <img
                  src="/founder-photo.jpg"
                  alt="Founder of RNT Logistic"
                  className="w-full h-full object-cover object-[50%_55%]"
                />
              </div>
            </div>
            <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center space-y-4">
              <span className="inline-flex w-fit items-center gap-1.5 bg-blue-50 text-[#2874f0] border border-blue-200 text-[11px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full">
                Founder&apos;s Vision &amp; Commitment
              </span>
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  Founder — RNT Logistic
                </h2>
                <p className="text-xs font-bold uppercase tracking-wider text-[#2874f0] mt-1">
                  Founder &amp; Managing Director • Stationery Supply &amp; Logistics
                </p>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Leading RNT Logistic with a focus on dependable wholesale sourcing, transparent GST trade, and timely truck dispatch for schools, institutions, corporate offices, and retail stationers.
              </p>
              <blockquote className="bg-slate-50 border-l-4 border-[#2874f0] rounded-r-lg p-4">
                <Quote className="w-5 h-5 text-[#2874f0] mb-1.5" />
                <p className="text-sm sm:text-base italic text-slate-800 leading-relaxed">
                  &ldquo;Every carton of Classmate notebooks, Paperkraft executive diaries, and ITC paper we load onto our trucks represents our promise of quality, fair pricing, and on-time delivery.&rdquo;
                </p>
              </blockquote>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs text-slate-700">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Full Classmate, Paperkraft &amp; ITC Product Line</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Dedicated Logistics Fleet &amp; Hub Network</span>
                </div>
              </div>
              <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#2874f0] shrink-0" />
                  <span className="font-semibold text-slate-800">
                    9, Dharmatalla Road, Ghusuri, Howrah, Kolkata, West Bengal
                  </span>
                </div>
                <a
                  href="https://www.google.com/maps/search/?api=1&query=9+Dharmatalla+Road+Ghusuri+Howrah+Kolkata+West+Bengal"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#2874f0] font-bold hover:underline"
                >
                  Open in Google Maps →
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Stationery & Logistics Visual Gallery */}
        <section className="bg-white rounded-lg border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Stationery &amp; Distribution Showcase
              </h2>
              <p className="text-xs text-slate-500">
                Explore product lines across notebooks, diaries, copier paper, registers, writing instruments &amp; delivery fleet
              </p>
            </div>
            <Link to="/products" className="text-xs font-bold text-[#2874f0] hover:underline">
              Explore All →
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {VISUAL_GALLERY.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className="group relative rounded-lg overflow-hidden border border-slate-200 aspect-[4/3] bg-slate-100"
              >
                <img
                  src={item.image}
                  alt={item.label}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/15 to-transparent" />
                <span className="absolute bottom-2.5 left-2.5 right-2.5 text-xs font-bold text-white leading-snug">
                  {item.label}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Best-Selling Products Carousel/Grid */}
        <section className="bg-white rounded-lg border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-[#fb641b]" />
                Best-Selling Wholesale SKUs
              </h2>
              <p className="text-xs text-slate-500">Fastest moving bulk stationery cartons ordered across India</p>
            </div>
            <Link
              to="/products?sort=popular"
              className="bg-[#2874f0] text-white text-xs font-bold px-3.5 py-2 rounded hover:bg-[#1c54b2]"
            >
              VIEW ALL
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {(bestSellers.length ? bestSellers : products).slice(0, 4).map((p) => (
              <ProductCard key={p._id} product={p} />
            ))}
          </div>
        </section>

        {/* Recommended Products */}
        <section className="bg-white rounded-lg border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#2874f0]" />
                Recommended for Distributors
              </h2>
              <p className="text-xs text-slate-500">High-margin stationery assortments for bookshops &amp; corporate dealers</p>
            </div>
            <Link
              to="/products"
              className="bg-[#2874f0] text-white text-xs font-bold px-3.5 py-2 rounded hover:bg-[#1c54b2]"
            >
              EXPLORE CATALOG
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {(recommended.length ? recommended : products).slice(0, 4).map((p) => (
              <ProductCard key={p._id} product={p} />
            ))}
          </div>
        </section>

        {/* Featured Institutional & Bulk Supplies */}
        <section className="bg-white rounded-lg border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Featured Institutional &amp; School Packs</h2>
              <p className="text-xs text-slate-500">Ready-to-dispatch cartons with configurable packaging units</p>
            </div>
            <Link to="/products?featured=true" className="text-xs font-bold text-[#2874f0] hover:underline">
              See All Featured →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {(featured.length ? featured : products).slice(0, 4).map((p) => (
              <ProductCard key={p._id} product={p} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
