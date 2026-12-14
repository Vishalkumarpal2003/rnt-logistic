import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { User, Package, FileText, Wallet, Bell, LogOut, ShieldCheck } from 'lucide-react';
import { logout } from '../../store/authSlice';
import { resetCartState } from '../../store/cartSlice';

const LINKS = [
  { to: '/account', label: 'My Profile & Addresses', icon: User, end: true },
  { to: '/account/orders', label: 'My Orders & Tracking', icon: Package },
  { to: '/account/invoices', label: 'GST Invoices', icon: FileText },
  { to: '/account/ledger', label: 'Payments & Ledger', icon: Wallet },
  { to: '/account/notifications', label: 'Notifications', icon: Bell },
];

export default function AccountLayout() {
  const { user } = useSelector((s) => s.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handleLogout = () => {
    dispatch(logout());
    dispatch(resetCartState());
    navigate('/');
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <p className="text-base font-bold text-slate-800">Please login to view your account</p>
        <button onClick={() => navigate('/login')} className="mt-4 px-5 py-2 bg-[#2874f0] text-white text-sm font-bold rounded">
          Login
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
      <aside className="lg:col-span-3 space-y-3">
        <div className="bg-white rounded-lg border border-slate-200 p-4 flex items-center gap-3">
          <div className="w-11 h-11 rounded-full bg-blue-100 text-[#2874f0] font-bold flex items-center justify-center text-base">
            {user.name?.[0] || 'U'}
          </div>
          <div className="min-w-0">
            <div className="text-xs text-slate-500">Hello,</div>
            <div className="font-bold text-sm text-slate-900 truncate">{user.name}</div>
            {user.distributor && (
              <div className="text-[11px] font-semibold text-[#2874f0] flex items-center gap-1 truncate">
                <ShieldCheck className="w-3 h-3 shrink-0" />
                {user.distributor.approvalStatus} Partner
              </div>
            )}
          </div>
        </div>

        <nav className="bg-white rounded-lg border border-slate-200 overflow-hidden">
          {LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 text-sm font-medium border-b border-slate-100 last:border-none transition-colors ${
                  isActive ? 'bg-blue-50 text-[#2874f0] font-bold border-l-4 border-l-[#2874f0]' : 'text-slate-700 hover:bg-slate-50'
                }`
              }
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </NavLink>
          ))}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-rose-600 hover:bg-rose-50 cursor-pointer border-t border-slate-100"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </nav>
      </aside>

      <main className="lg:col-span-9 min-w-0">
        <Outlet />
      </main>
    </div>
  );
}
