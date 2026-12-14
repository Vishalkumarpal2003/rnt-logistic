import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  LayoutDashboard,
  Package,
  Award,
  FolderTree,
  Users,
  ShoppingBag,
  Boxes,
  Warehouse,
  Factory,
  ClipboardList,
  TrendingUp,
  FileText,
  CreditCard,
  BookOpen,
  Truck,
  Navigation,
  RotateCcw,
  UserCog,
  BarChart3,
  Settings,
  Store,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { logout } from '../../store/authSlice';
import { resetCartState } from '../../store/cartSlice';

const SIDEBAR_MODULES = [
  { to: '/admin', label: '1. Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/products', label: '2. Products', icon: Package },
  { to: '/admin/brands', label: '3. Brands', icon: Award },
  { to: '/admin/categories', label: '4. Categories', icon: FolderTree },
  { to: '/admin/distributors', label: '5. Distributors', icon: Users },
  { to: '/admin/orders', label: '6. Orders', icon: ShoppingBag },
  { to: '/admin/inventory', label: '7. Inventory', icon: Boxes },
  { to: '/admin/warehouses', label: '8. Warehouses', icon: Warehouse },
  { to: '/admin/suppliers', label: '9. Suppliers', icon: Factory },
  { to: '/admin/purchase-orders', label: '10. Purchase Orders', icon: ClipboardList },
  { to: '/admin/sales', label: '11. Sales', icon: TrendingUp },
  { to: '/admin/invoices', label: '12. GST Invoices', icon: FileText },
  { to: '/admin/payments', label: '13. Payments', icon: CreditCard },
  { to: '/admin/ledger', label: '14. Distributor Ledger', icon: BookOpen },
  { to: '/admin/transport', label: '15. Transport', icon: Truck },
  { to: '/admin/shipments', label: '16. Shipments', icon: Navigation },
  { to: '/admin/returns', label: '17. Returns', icon: RotateCcw },
  { to: '/admin/employees', label: '18. Employees', icon: UserCog },
  { to: '/admin/reports', label: '19. Reports', icon: BarChart3 },
  { to: '/admin/settings', label: '20. Settings', icon: Settings },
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

export default function AdminLayout() {
  const { user } = useSelector((s) => s.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!user || !ADMIN_ROLES.includes(user.role)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
        <div className="bg-white rounded-xl border border-slate-200 p-8 max-w-md text-center space-y-3 shadow">
          <h2 className="text-lg font-bold text-slate-900">ERP Admin Authorization Required</h2>
          <p className="text-xs text-slate-600">
            Please sign in with an authorized RNT Logistic Admin or Manager account to access the 20-module ERP.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link to="/login" className="px-4 py-2 bg-[#2874f0] text-white text-xs font-bold rounded">
              Admin Login
            </Link>
            <Link to="/" className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-bold rounded">
              Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleLogout = () => {
    dispatch(logout());
    dispatch(resetCartState());
    navigate('/login');
  };

  const SidebarBody = () => (
    <div className="flex flex-col h-full bg-[#0f172a] text-slate-300">
      <div className="px-4 py-4 border-b border-slate-800 flex items-center justify-between">
        <Link to="/admin" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded bg-[#2874f0] text-white font-black flex items-center justify-center text-sm">
            RNT
          </div>
          <div>
            <div className="text-sm font-extrabold text-white leading-tight">RNT Logistic ERP</div>
            <div className="text-[10px] text-blue-400 font-semibold">Wholesale Distribution Suite</div>
          </div>
        </Link>
        <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400">
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5">
        {SIDEBAR_MODULES.map((m) => (
          <NavLink
            key={m.to}
            to={m.to}
            end={m.end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors ${
                isActive ? 'bg-[#2874f0] text-white font-semibold shadow-sm' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`
            }
          >
            <m.icon className="w-4 h-4 shrink-0" />
            <span className="truncate">{m.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-slate-800 space-y-2">
        <Link
          to="/"
          className="flex items-center justify-center gap-2 w-full py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white rounded"
        >
          <Store className="w-3.5 h-3.5" />
          View B2B Storefront
        </Link>
        <button
          onClick={handleLogout}
          className="flex items-center justify-center gap-2 w-full py-2 text-xs font-semibold text-rose-400 hover:bg-rose-950/50 rounded cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f1f5f9]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        <SidebarBody />
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 h-full">
            <SidebarBody />
          </div>
          <div className="flex-1 bg-slate-900/50" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      {/* Main ERP Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 h-14 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-1.5 rounded hover:bg-slate-100">
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-bold text-slate-800">RNT Logistic Private Limited — Enterprise Resource Planning</span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <div className="hidden sm:block text-right">
              <div className="font-bold text-slate-900">{user.name}</div>
              <div className="text-[11px] text-[#2874f0] font-semibold">{user.role}</div>
            </div>
          </div>
        </header>

        <main className="p-4 sm:p-6 flex-1 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
