import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Search,
  ShoppingCart,
  User,
  ChevronDown,
  Building2,
  Package,
  FileText,
  Truck,
  Wallet,
  LogOut,
  LayoutDashboard,
  Menu,
  X,
  ShieldCheck,
  Bell,
} from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { logout } from '../../store/authSlice';
import { resetCartState } from '../../store/cartSlice';
import { filterFallbackProducts } from '../../data/catalogFallback';

const NAV_CATEGORIES = [
  { label: 'All Products', to: '/products' },
  { label: 'Classmate', to: '/products?brand=classmate' },
  { label: 'Paperkraft', to: '/products?brand=paperkraft' },
  { label: 'ITC', to: '/products?brand=itc' },
  { label: 'Notebooks', to: '/products?category=notebooks' },
  { label: 'Pens & Pencils', to: '/products?category=pens-pencils' },
  { label: 'Diaries & Registers', to: '/products?category=diaries,registers' },
  { label: 'Office Supplies', to: '/products?category=office-supplies' },
  { label: 'School Supplies', to: '/products?category=school-supplies' },
];

const ADMIN_ROLES = [
  'Super Admin',
  'Admin',
  'Inventory Manager',
  'Sales Manager',
  'Accounts Manager',
  'Transport Manager',
  'Staff',
];

export default function StoreHeader() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useSelector((s) => s.auth);
  const { summary } = useSelector((s) => s.cart);

  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const searchRef = useRef(null);
  const accountRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setShowSuggestions(false);
      if (accountRef.current && !accountRef.current.contains(e.target)) setAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const { data } = await axiosClient.get(`/catalog/search-suggestions?q=${encodeURIComponent(trimmed)}`);
        setSuggestions(data.data || []);
      } catch {
        setSuggestions(filterFallbackProducts({ q: trimmed, limit: 8 }).data);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setShowSuggestions(false);
    navigate(`/products${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''}`);
  };

  const handleLogout = () => {
    dispatch(logout());
    dispatch(resetCartState());
    setAccountMenuOpen(false);
    navigate('/');
  };

  const isAdmin = user && ADMIN_ROLES.includes(user.role);

  return (
    <header className="sticky top-0 z-40 shadow-sm">
      {/* Top Utility Bar */}
      <div className="bg-[#1c54b2] text-blue-100 text-[11px] py-1 px-4 hidden md:block">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#ffe500]" />
              RNT Logistic B2B Wholesale Supply Portal • GSTIN Verified Ordering
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span>PAN-India Fleet Dispatch from 9, Dharmatalla Road, Ghusuri, Howrah, Kolkata</span>
            <Link to="/register-distributor" className="text-[#ffe500] font-semibold hover:underline">
              Become a Distributor
            </Link>
          </div>
        </div>
      </div>

      {/* Main Blue Flipkart-style Header */}
      <div className="bg-[#2874f0] text-white">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center gap-3 sm:gap-6">
          <button
            className="md:hidden p-1.5 rounded hover:bg-white/10"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>

          {/* Original RNT Logistic Brand Logo */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-lg bg-white text-[#2874f0] flex items-center justify-center font-black text-base shadow-sm">
              RNT
            </div>
            <div className="leading-tight">
              <div className="font-extrabold text-base sm:text-lg tracking-tight flex items-center gap-1">
                RNT Logistic
                <span className="hidden sm:inline text-[10px] bg-[#ffe500] text-slate-900 px-1.5 py-0.5 rounded font-bold uppercase">
                  B2B
                </span>
              </div>
              <div className="text-[10px] text-blue-100 italic -mt-0.5">Wholesale Stationery ERP</div>
            </div>
          </Link>

          {/* Search Bar with Live Autocomplete */}
          <div ref={searchRef} className="relative flex-1 max-w-2xl">
            <form onSubmit={handleSearchSubmit} className="flex items-center bg-white rounded-sm shadow-sm overflow-hidden">
              <input
                type="text"
                value={query}
                onFocus={() => setShowSuggestions(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder="Search Classmate notebooks, Paperkraft diaries, ITC copier, SKU..."
                className="w-full px-3.5 py-2 text-sm text-slate-800 placeholder-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2 text-[#2874f0] hover:bg-blue-50 transition-colors cursor-pointer"
                aria-label="Search"
              >
                <Search className="w-5 h-5" />
              </button>
            </form>

            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1 bg-white text-slate-800 rounded-md shadow-xl border border-slate-200 overflow-hidden z-50">
                {suggestions.map((item) => (
                  <button
                    key={item._id}
                    type="button"
                    onClick={() => {
                      setShowSuggestions(false);
                      navigate(`/products/${item._id}`);
                    }}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-blue-50 border-b border-slate-100 last:border-none cursor-pointer"
                  >
                    <img
                      src={item.images?.[0] || '/images/prod-notebook.svg'}
                      alt={item.name}
                      className="w-9 h-9 object-contain bg-slate-50 rounded p-0.5"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">{item.name}</div>
                      <div className="text-xs text-slate-500">
                        {item.brand?.name} • SKU: {item.sku}
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#2874f0]">₹{item.wholesalePrice}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            {!user ? (
              <>
                <Link
                  to="/login"
                  className="bg-white text-[#2874f0] font-semibold text-sm px-4 sm:px-6 py-1.5 rounded-sm shadow-xs hover:bg-blue-50 transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/register-distributor"
                  className="hidden lg:inline-flex items-center gap-1.5 text-sm font-semibold hover:text-[#ffe500] transition-colors"
                >
                  <Building2 className="w-4 h-4" />
                  Distributor Registration
                </Link>
              </>
            ) : (
              <div ref={accountRef} className="relative">
                <button
                  onClick={() => setAccountMenuOpen((v) => !v)}
                  className="flex items-center gap-1.5 text-sm font-semibold px-2.5 py-1.5 rounded hover:bg-white/10 cursor-pointer"
                >
                  <User className="w-4 h-4" />
                  <span className="hidden sm:inline max-w-[130px] truncate">{user.name}</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>

                {accountMenuOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-white text-slate-800 rounded-md shadow-xl border border-slate-200 py-1.5 z-50">
                    <div className="px-4 py-2 border-b border-slate-100">
                      <p className="text-xs font-bold text-slate-900 truncate">{user.name}</p>
                      <p className="text-[11px] text-slate-500 truncate">{user.role}</p>
                      {user.distributor && (
                        <p className="text-[11px] font-semibold text-[#2874f0] truncate mt-0.5">
                          {user.distributor.companyName} ({user.distributor.approvalStatus})
                        </p>
                      )}
                    </div>

                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-sm font-semibold text-[#2874f0] hover:bg-blue-50"
                      >
                        <LayoutDashboard className="w-4 h-4" />
                        ERP Admin Dashboard
                      </Link>
                    )}

                    <Link
                      to="/account"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm hover:bg-slate-50"
                    >
                      <User className="w-4 h-4 text-slate-500" />
                      My Profile & Addresses
                    </Link>
                    <Link
                      to="/account/orders"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm hover:bg-slate-50"
                    >
                      <Package className="w-4 h-4 text-slate-500" />
                      My Orders & Track
                    </Link>
                    <Link
                      to="/account/invoices"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm hover:bg-slate-50"
                    >
                      <FileText className="w-4 h-4 text-slate-500" />
                      GST Invoices
                    </Link>
                    <Link
                      to="/account/ledger"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm hover:bg-slate-50"
                    >
                      <Wallet className="w-4 h-4 text-slate-500" />
                      Payments & Balance
                    </Link>
                    <Link
                      to="/account/notifications"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm hover:bg-slate-50"
                    >
                      <Bell className="w-4 h-4 text-slate-500" />
                      Notifications
                    </Link>
                    <div className="border-t border-slate-100 mt-1 pt-1">
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        Logout
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {isAdmin && (
              <Link
                to="/admin"
                className="hidden md:inline-flex items-center gap-1.5 bg-[#ffe500] text-slate-900 font-bold text-xs px-3 py-1.5 rounded-sm hover:bg-yellow-300"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                ERP Admin
              </Link>
            )}

            <Link
              to="/cart"
              className="flex items-center gap-2 text-sm font-semibold px-2.5 py-1.5 rounded hover:bg-white/10 relative"
            >
              <div className="relative">
                <ShoppingCart className="w-5 h-5" />
                {summary.itemsCount > 0 && (
                  <span className="absolute -top-2 -right-2 bg-[#ff6161] text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                    {summary.itemsCount}
                  </span>
                )}
              </div>
              <span className="hidden sm:inline">Cart</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Category & Brand Horizontal Navigation Bar */}
      <nav className="bg-white border-b border-slate-200 hidden md:block">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between h-11 overflow-x-auto no-scrollbar gap-4">
          <div className="flex items-center gap-6">
            {NAV_CATEGORIES.map((cat) => (
              <Link
                key={cat.label}
                to={cat.to}
                className="text-xs font-semibold text-slate-700 hover:text-[#2874f0] whitespace-nowrap transition-colors"
              >
                {cat.label}
              </Link>
            ))}
          </div>
          <Link
            to="/account/orders"
            className="text-xs font-semibold text-[#2874f0] flex items-center gap-1 whitespace-nowrap"
          >
            <Truck className="w-3.5 h-3.5" />
            Track Shipments
          </Link>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-slate-200 px-4 py-3 space-y-2 shadow-lg">
          <div className="grid grid-cols-2 gap-2">
            {NAV_CATEGORIES.map((cat) => (
              <Link
                key={cat.label}
                to={cat.to}
                onClick={() => setMobileMenuOpen(false)}
                className="text-xs font-semibold text-slate-700 bg-slate-50 px-3 py-2 rounded border border-slate-200"
              >
                {cat.label}
              </Link>
            ))}
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
            <Link
              to="/register-distributor"
              onClick={() => setMobileMenuOpen(false)}
              className="text-xs font-semibold text-[#2874f0]"
            >
              Register as Distributor
            </Link>
            {isAdmin && (
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="text-xs font-bold bg-[#2874f0] text-white px-3 py-1 rounded"
              >
                Open Admin ERP
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
