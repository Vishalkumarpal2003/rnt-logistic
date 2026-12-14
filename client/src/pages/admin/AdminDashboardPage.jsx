import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  IndianRupee,
  ShoppingBag,
  Users,
  Boxes,
  AlertTriangle,
  Truck,
  Clock,
  Wallet,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import axiosClient from '../../api/axiosClient';
import { formatDate, formatINR } from '../../utils/formatters';
import { Card, StatusBadge } from '../../components/ui/UiPrimitives';

const PIE_COLORS = ['#2874f0', '#fb641b', '#10b981', '#8b5cf6', '#f59e0b', '#06b6d4', '#ef4444'];

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axiosClient
      .get('/admin/dashboard')
      .then((res) => setData(res.data.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return <div className="h-96 bg-white rounded-lg animate-pulse" />;
  }

  const { kpis, revenueSeries, orderStatusBreakdown, topProducts, lowStockAlerts, recentOrders } = data;

  const kpiCards = [
    { label: 'Total Wholesale Sales', value: formatINR(kpis.totalRevenue), icon: IndianRupee, color: 'text-[#2874f0] bg-blue-50' },
    { label: 'Total B2B Orders', value: kpis.totalOrders, sub: `${kpis.pendingOrders} Pending Approval`, icon: ShoppingBag, color: 'text-orange-600 bg-orange-50' },
    { label: 'Approved Distributors', value: kpis.activeDistributors, sub: `${kpis.pendingDistributors} KYC Pending`, icon: Users, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Outstanding Receivables', value: formatINR(kpis.totalReceivables), icon: Wallet, color: 'text-rose-600 bg-rose-50' },
    { label: 'Inventory Valuation', value: formatINR(kpis.inventoryValuation), sub: `${kpis.productsCount} Active SKUs`, icon: Boxes, color: 'text-indigo-600 bg-indigo-50' },
    { label: 'Low Stock Alerts', value: kpis.lowStockCount, icon: AlertTriangle, color: 'text-amber-600 bg-amber-50' },
    { label: 'Active Shipments', value: kpis.activeShipments, icon: Truck, color: 'text-cyan-600 bg-cyan-50' },
    { label: 'Pending Approvals', value: kpis.pendingOrders + kpis.pendingDistributors, icon: Clock, color: 'text-purple-600 bg-purple-50' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">Executive ERP Dashboard</h1>
        <p className="text-xs text-slate-500">Real-time MongoDB metrics across Sales, Inventory, GST Billing & Fleet Logistics</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((c) => (
          <Card key={c.label} className="p-4 flex items-center gap-3.5">
            <div className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${c.color}`}>
              <c.icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs text-slate-500 font-medium">{c.label}</div>
              <div className="text-lg font-extrabold text-slate-900 truncate">{c.value}</div>
              {c.sub && <div className="text-[11px] text-slate-500">{c.sub}</div>}
            </div>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8 p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-4">Monthly Wholesale Revenue & GST Trend</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val) => formatINR(val)} />
                <Bar dataKey="revenue" name="Revenue (INR)" fill="#2874f0" radius={[4, 4, 0, 0]} />
                <Bar dataKey="gst" name="GST Tax (INR)" fill="#fb641b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-4 p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-4">Order Status Breakdown</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={orderStatusBreakdown} dataKey="value" nameKey="name" outerRadius={80} label>
                  {orderStatusBreakdown.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-2 mt-2">
            {orderStatusBreakdown.map((s, idx) => (
              <span key={s.name} className="text-[11px] flex items-center gap-1 text-slate-600">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: PIE_COLORS[idx % PIE_COLORS.length] }} />
                {s.name} ({s.value})
              </span>
            ))}
          </div>
        </Card>
      </div>

      {/* Bottom Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900">Recent Wholesale Orders</h2>
            <Link to="/admin/orders" className="text-xs font-semibold text-[#2874f0] hover:underline">
              Manage Orders →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 border-b">
                <tr>
                  <th className="py-2 px-2">Order No</th>
                  <th className="py-2 px-2">Distributor</th>
                  <th className="py-2 px-2">Date</th>
                  <th className="py-2 px-2">Total</th>
                  <th className="py-2 px-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((o) => (
                  <tr key={o._id} className="border-b border-slate-100">
                    <td className="py-2 px-2 font-mono font-bold">{o.orderNumber}</td>
                    <td className="py-2 px-2">{o.distributor?.companyName}</td>
                    <td className="py-2 px-2">{formatDate(o.createdAt)}</td>
                    <td className="py-2 px-2 font-bold">{formatINR(o.totalAmount)}</td>
                    <td className="py-2 px-2"><StatusBadge status={o.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="lg:col-span-5 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Low Stock & Reorder Alerts</h2>
            <Link to="/admin/inventory" className="text-xs font-semibold text-[#2874f0] hover:underline">
              Inventory →
            </Link>
          </div>
          <div className="space-y-2">
            {lowStockAlerts.map((inv) => (
              <div key={inv._id} className="p-2.5 rounded bg-amber-50 border border-amber-200 flex justify-between items-center text-xs">
                <div>
                  <div className="font-bold text-slate-900">{inv.product?.name}</div>
                  <div className="text-slate-500">SKU: {inv.product?.sku} • Reorder: {inv.reorderLevel}</div>
                </div>
                <span className="font-extrabold text-amber-800">{inv.availableStock} left</span>
              </div>
            ))}
            {lowStockAlerts.length === 0 && <p className="text-xs text-slate-500">All SKUs are above reorder thresholds.</p>}
          </div>

          <div className="pt-2 border-t border-slate-100">
            <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">Top Moving SKUs</h3>
            <div className="space-y-1.5 text-xs">
              {topProducts.map((p) => (
                <div key={p._id} className="flex justify-between">
                  <span className="truncate pr-2 text-slate-700">{p.name}</span>
                  <span className="font-bold text-slate-900 shrink-0">{p.totalSoldUnits} sold</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
