import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ShieldCheck, Lock, Mail, ArrowRight } from 'lucide-react';
import { loginUser } from '../../store/authSlice';
import { fetchCart } from '../../store/cartSlice';
import { pushToast } from '../../store/uiSlice';
import { Button, InputField } from '../../components/ui/UiPrimitives';

const DEMO_ACCOUNTS = [
  { label: 'Super Admin ERP', email: 'superadmin@rntlogistic.in', password: 'Password@123' },
  { label: 'Approved Distributor (Gold)', email: 'distributor@mahalaxmi.in', password: 'Password@123' },
  { label: 'Pending Distributor (Blocked)', email: 'neha@vidyabookdepot.in', password: 'Password@123' },
];

export default function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading, error } = useSelector((s) => s.auth);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await dispatch(loginUser({ email, password })).unwrap();
      dispatch(fetchCart());
      dispatch(pushToast({ type: 'success', title: 'Welcome Back', message: `Signed in as ${res.user.name} (${res.user.role})` }));
      if (res.user.role === 'Distributor') navigate('/');
      else navigate('/admin');
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Login Failed', message: err.message }));
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <div className="bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden grid grid-cols-1 md:grid-cols-12">
        {/* Left Flipkart-style Blue Panel */}
        <div className="md:col-span-5 bg-gradient-to-br from-[#2874f0] to-[#1e3a8a] text-white p-8 flex flex-col justify-between">
          <div>
            <div className="w-11 h-11 rounded-lg bg-white text-[#2874f0] font-black flex items-center justify-center text-lg mb-4">
              RNT
            </div>
            <h1 className="text-2xl font-extrabold">Partner & ERP Login</h1>
            <p className="text-sm text-blue-100 mt-2 leading-relaxed">
              Access your B2B wholesale pricing, credit ledger, GST tax invoices, live fleet tracking, and ERP operations.
            </p>
          </div>

          <div className="mt-8 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#ffe500]">Quick Demo Credentials</div>
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword(acc.password);
                }}
                className="w-full text-left text-xs bg-white/10 hover:bg-white/20 px-3 py-2 rounded border border-white/20 cursor-pointer"
              >
                <div className="font-bold">{acc.label}</div>
                <div className="text-blue-100 text-[11px]">{acc.email}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Right Form */}
        <div className="md:col-span-7 p-8">
          <h2 className="text-lg font-bold text-slate-900 mb-1">Sign in to RNT Logistic</h2>
          <p className="text-xs text-slate-500 mb-6">Enter your registered distributor or staff credentials</p>

          {error && <div className="mb-4 p-3 rounded bg-rose-50 border border-rose-200 text-rose-700 text-xs">{error}</div>}

          <form onSubmit={handleSubmit} className="space-y-4">
            <InputField
              label="Business Email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="orders@yourcompany.in"
            />
            <InputField
              label="Password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
            />
            <Button type="submit" variant="orange" size="lg" disabled={loading} className="w-full">
              <Lock className="w-4 h-4" />
              {loading ? 'Authenticating...' : 'SIGN IN'}
            </Button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-600">New stationery wholesaler?</span>
            <Link to="/register-distributor" className="font-bold text-[#2874f0] hover:underline flex items-center gap-1">
              Apply for Distributorship <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
