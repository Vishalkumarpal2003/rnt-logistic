import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Plus, Download, Save, Trash2, Edit2 } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { pushToast } from '../../store/uiSlice';
import { exportToCSV, exportToExcel, formatDateTime } from '../../utils/formatters';
import { Button, Card, InputField, Modal, SelectField } from '../../components/ui/UiPrimitives';

const STAFF_ROLES = ['Super Admin', 'Admin', 'Inventory Manager', 'Sales Manager', 'Accounts Manager', 'Transport Manager', 'Staff'];

// ==================== MODULE 18: EMPLOYEES ====================
export function AdminEmployeesPage() {
  const dispatch = useDispatch();
  const [employees, setEmployees] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', phone: '', role: 'Staff', department: 'Operations', password: '' });

  const load = () => axiosClient.get('/auth/employees').then(({ data }) => setEmployees(data.data || []));
  useEffect(() => { load(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) await axiosClient.put(`/auth/employees/${editing._id}`, form);
      else await axiosClient.post('/auth/employees', form);
      setModalOpen(false);
      dispatch(pushToast({ type: 'success', title: 'Employee Saved' }));
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Error', message: err.message }));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-extrabold text-slate-900">Employees & Role Permissions</h1>
        <Button onClick={() => { setEditing(null); setForm({ name: '', email: '', phone: '', role: 'Staff', department: 'Operations', password: 'Password@123' }); setModalOpen(true); }}>
          <Plus className="w-4 h-4" /> Add Staff Member
        </Button>
      </div>

      <Card className="p-4 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b">
            <tr>
              <th className="py-2.5 px-3">Emp Code / Name</th>
              <th className="py-2.5 px-3">Email / Phone</th>
              <th className="py-2.5 px-3">Role</th>
              <th className="py-2.5 px-3">Department</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {employees.map((emp) => (
              <tr key={emp._id} className="border-b border-slate-100">
                <td className="py-2.5 px-3 font-bold">{emp.name} <div className="font-mono text-[11px] text-slate-500">{emp.employeeCode}</div></td>
                <td className="py-2.5 px-3">{emp.email}<div className="text-slate-500">{emp.phone}</div></td>
                <td className="py-2.5 px-3 font-semibold text-[#2874f0]">{emp.role}</td>
                <td className="py-2.5 px-3">{emp.department}</td>
                <td className="py-2.5 px-3">{emp.isActive ? 'Active' : 'Inactive'}</td>
                <td className="py-2.5 px-3 text-right space-x-1">
                  <Button size="xs" variant="outline" onClick={() => { setEditing(emp); setForm({ ...emp, password: '' }); setModalOpen(true); }}><Edit2 className="w-3.5 h-3.5" /></Button>
                  <Button size="xs" variant="danger" onClick={async () => { try { await axiosClient.delete(`/auth/employees/${emp._id}`); load(); } catch (err) { dispatch(pushToast({ type: 'error', title: 'Error', message: err.message })); } }}><Trash2 className="w-3.5 h-3.5" /></Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Staff' : 'Add Staff Member'}>
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <InputField label="Full Name *" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <InputField label="Email *" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <InputField label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <SelectField label="Role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {STAFF_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </SelectField>
            <InputField label="Department" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
            <InputField label={editing ? 'Reset Password (optional)' : 'Password *'} type="password" required={!editing} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Staff</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ==================== MODULE 19: REPORTS & EXPORTS ====================
export function AdminReportsPage() {
  const [type, setType] = useState('sales');
  const [rows, setRows] = useState([]);

  useEffect(() => {
    axiosClient.get(`/admin/reports?type=${type}`).then(({ data }) => setRows(data.data || []));
  }, [type]);

  const cols = rows.length ? Object.keys(rows[0]) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">Business Analytics & Export Reports</h1>
          <p className="text-xs text-slate-500">Export Sales, GST Return Summary, Inventory Valuation, Receivables & Transport Freight</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => exportToCSV(rows, `rnt-${type}-report.csv`)}>
            <Download className="w-3.5 h-3.5" /> Export CSV
          </Button>
          <Button size="sm" onClick={() => exportToExcel(rows, `rnt-${type}-report.xlsx`, type.toUpperCase())}>
            <Download className="w-3.5 h-3.5" /> Export Excel
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'sales', label: 'Sales Register' },
          { id: 'gst', label: 'GST Tax Summary' },
          { id: 'inventory', label: 'Inventory Valuation' },
          { id: 'receivables', label: 'Distributor Receivables' },
          { id: 'transport', label: 'Transport & Freight' },
        ].map((t) => (
          <Button key={t.id} size="sm" variant={type === t.id ? 'primary' : 'outline'} onClick={() => setType(t.id)}>
            {t.label}
          </Button>
        ))}
      </div>

      <Card className="p-4 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b">
            <tr>
              {cols.map((c) => <th key={c} className="py-2 px-3 capitalize">{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => (
              <tr key={idx} className="border-b border-slate-100">
                {cols.map((c) => <td key={c} className="py-2 px-3">{String(r[c] ?? '')}</td>)}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td className="py-8 text-center text-slate-500">No records for this report.</td></tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

// ==================== MODULE 20: SETTINGS & AUDIT LOGS ====================
export function AdminSettingsPage() {
  const dispatch = useDispatch();
  const [tab, setTab] = useState('settings');
  const [form, setForm] = useState(null);
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    axiosClient.get('/admin/settings').then(({ data }) => setForm(data.data));
    axiosClient.get('/admin/audit-logs').then(({ data }) => setLogs(data.data || [])).catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.put('/admin/settings', form);
      dispatch(pushToast({ type: 'success', title: 'Settings Saved' }));
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Error', message: err.message }));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-extrabold text-slate-900">ERP Settings & Audit Logs</h1>
        <div className="flex gap-2">
          <Button size="sm" variant={tab === 'settings' ? 'primary' : 'outline'} onClick={() => setTab('settings')}>Company & Tax Rules</Button>
          <Button size="sm" variant={tab === 'audit' ? 'primary' : 'outline'} onClick={() => setTab('audit')}>Audit Logs ({logs.length})</Button>
        </div>
      </div>

      {tab === 'settings' && form && (
        <Card className="p-5">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <InputField label="Company Name" value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} />
              <InputField label="Company GSTIN" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} />
              <InputField label="PAN" value={form.pan} onChange={(e) => setForm({ ...form, pan: e.target.value })} />
              <InputField label="CIN" value={form.cin} onChange={(e) => setForm({ ...form, cin: e.target.value })} />
              <InputField label="Registered Address" className="sm:col-span-2" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              <InputField label="Default Minimum Order Value (INR)" type="number" value={form.defaultMinOrderValue} onChange={(e) => setForm({ ...form, defaultMinOrderValue: Number(e.target.value) })} />
              <InputField label="Default Low Stock Threshold" type="number" value={form.defaultLowStockThreshold} onChange={(e) => setForm({ ...form, defaultLowStockThreshold: Number(e.target.value) })} />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input type="checkbox" checked={form.enforceCreditLimit} onChange={(e) => setForm({ ...form, enforceCreditLimit: e.target.checked })} />
              Enforce Distributor Credit Limit during B2B Checkout
            </label>
            <Button type="submit"><Save className="w-4 h-4" /> Save Settings</Button>
          </form>
        </Card>
      )}

      {tab === 'audit' && (
        <Card className="p-4 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b">
              <tr>
                <th className="py-2 px-3">Timestamp</th>
                <th className="py-2 px-3">Actor</th>
                <th className="py-2 px-3">Action</th>
                <th className="py-2 px-3">Entity</th>
                <th className="py-2 px-3">Description</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l._id} className="border-b border-slate-100">
                  <td className="py-2 px-3">{formatDateTime(l.createdAt)}</td>
                  <td className="py-2 px-3 font-semibold">{l.actorName} ({l.actorRole})</td>
                  <td className="py-2 px-3 font-mono">{l.action}</td>
                  <td className="py-2 px-3">{l.entityType}</td>
                  <td className="py-2 px-3 text-slate-600">{l.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
