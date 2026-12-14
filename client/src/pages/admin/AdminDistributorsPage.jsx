import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Plus, ShieldCheck, Edit2 } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { pushToast } from '../../store/uiSlice';
import { formatINR } from '../../utils/formatters';
import { Button, Card, InputField, Modal, SelectField, StatusBadge } from '../../components/ui/UiPrimitives';

export default function AdminDistributorsPage() {
  const dispatch = useDispatch();
  const [distributors, setDistributors] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [approvalModal, setApprovalModal] = useState(null);
  const [createModal, setCreateModal] = useState(false);

  const [approvalForm, setApprovalForm] = useState({
    approvalStatus: 'Approved',
    creditLimit: 250000,
    priceTier: 'Standard',
    tierDiscountPercent: 0,
    paymentTerms: 'Net 30',
    assignedWarehouse: '',
    rejectionReason: '',
  });

  const [newForm, setNewForm] = useState({
    companyName: '',
    gstin: '',
    contactPerson: '',
    email: '',
    phone: '',
    password: 'Password@123',
    line1: '',
    city: '',
    state: 'Maharashtra',
    pincode: '',
    creditLimit: 200000,
    priceTier: 'Standard',
    tierDiscountPercent: 0,
    paymentTerms: 'Net 30',
  });

  const load = async () => {
    const [dRes, wRes] = await Promise.all([
      axiosClient.get(`/distributors${statusFilter ? `?status=${statusFilter}` : ''}`),
      axiosClient.get('/inventory/warehouses'),
    ]);
    setDistributors(dRes.data.data || []);
    setWarehouses(wRes.data.data || []);
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const openApproval = (d) => {
    setApprovalModal(d);
    setApprovalForm({
      approvalStatus: d.approvalStatus === 'Pending' ? 'Approved' : d.approvalStatus,
      creditLimit: d.creditLimit || 200000,
      priceTier: d.priceTier || 'Standard',
      tierDiscountPercent: d.tierDiscountPercent || 0,
      paymentTerms: d.paymentTerms || 'Net 30',
      assignedWarehouse: d.assignedWarehouse?._id || warehouses[0]?._id || '',
      rejectionReason: d.rejectionReason || '',
    });
  };

  const handleApprovalSave = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.patch(`/distributors/${approvalModal._id}/approval`, approvalForm);
      dispatch(pushToast({ type: 'success', title: 'Distributor Updated', message: `${approvalModal.companyName} is now ${approvalForm.approvalStatus}.` }));
      setApprovalModal(null);
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Failed', message: err.message }));
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.post('/distributors', {
        ...newForm,
        name: newForm.contactPerson,
        billingAddress: {
          label: 'Head Office',
          line1: newForm.line1,
          city: newForm.city,
          state: newForm.state,
          pincode: newForm.pincode,
          isDefault: true,
        },
        assignedWarehouse: warehouses[0]?._id,
      });
      dispatch(pushToast({ type: 'success', title: 'Distributor Added' }));
      setCreateModal(false);
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Error', message: err.message }));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">Distributor KYC, Credit & Tiers</h1>
          <p className="text-xs text-slate-500">Approve wholesale accounts, configure credit limits, price tiers & payment terms</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
          >
            <option value="">All Statuses</option>
            <option value="Pending">Pending Approval</option>
            <option value="Approved">Approved</option>
            <option value="Suspended">Suspended</option>
            <option value="Rejected">Rejected</option>
          </select>
          <Button onClick={() => setCreateModal(true)}>
            <Plus className="w-4 h-4" /> Register Distributor
          </Button>
        </div>
      </div>

      <Card className="p-4 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b text-slate-600">
            <tr>
              <th className="py-2.5 px-3">Company / Code</th>
              <th className="py-2.5 px-3">GSTIN / Contact</th>
              <th className="py-2.5 px-3">Tier & Terms</th>
              <th className="py-2.5 px-3">Credit Limit</th>
              <th className="py-2.5 px-3">Outstanding</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Manage</th>
            </tr>
          </thead>
          <tbody>
            {distributors.map((d) => (
              <tr key={d._id} className="border-b border-slate-100">
                <td className="py-2.5 px-3">
                  <div className="font-bold text-slate-900">{d.companyName}</div>
                  <div className="font-mono text-[11px] text-slate-500">{d.code}</div>
                </td>
                <td className="py-2.5 px-3">
                  <div className="font-mono font-semibold">{d.gstin}</div>
                  <div className="text-slate-500">{d.contactPerson} • {d.phone}</div>
                </td>
                <td className="py-2.5 px-3">
                  <div className="font-semibold text-[#2874f0]">{d.priceTier} ({d.tierDiscountPercent}% off)</div>
                  <div className="text-slate-500">{d.paymentTerms}</div>
                </td>
                <td className="py-2.5 px-3 font-semibold">{formatINR(d.creditLimit)}</td>
                <td className="py-2.5 px-3 font-bold text-rose-700">{formatINR(d.outstandingBalance)}</td>
                <td className="py-2.5 px-3"><StatusBadge status={d.approvalStatus} /></td>
                <td className="py-2.5 px-3 text-right">
                  <Button size="xs" variant={d.approvalStatus === 'Pending' ? 'primary' : 'outline'} onClick={() => openApproval(d)}>
                    {d.approvalStatus === 'Pending' ? <><ShieldCheck className="w-3.5 h-3.5" /> Verify</> : <><Edit2 className="w-3.5 h-3.5" /> Edit</>}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* Approval & Credit Config Modal */}
      <Modal open={Boolean(approvalModal)} onClose={() => setApprovalModal(null)} title={`Configure ${approvalModal?.companyName || ''}`}>
        <form onSubmit={handleApprovalSave} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <SelectField label="Approval Status" value={approvalForm.approvalStatus} onChange={(e) => setApprovalForm({ ...approvalForm, approvalStatus: e.target.value })}>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Suspended">Suspended</option>
              <option value="Rejected">Rejected</option>
            </SelectField>
            <SelectField label="Price Tier" value={approvalForm.priceTier} onChange={(e) => setApprovalForm({ ...approvalForm, priceTier: e.target.value })}>
              <option value="Standard">Standard</option>
              <option value="Silver">Silver</option>
              <option value="Gold">Gold</option>
              <option value="Platinum">Platinum</option>
            </SelectField>
            <InputField label="Tier Discount (%)" type="number" value={approvalForm.tierDiscountPercent} onChange={(e) => setApprovalForm({ ...approvalForm, tierDiscountPercent: Number(e.target.value) })} />
            <InputField label="Credit Limit (INR)" type="number" value={approvalForm.creditLimit} onChange={(e) => setApprovalForm({ ...approvalForm, creditLimit: Number(e.target.value) })} />
            <SelectField label="Payment Terms" value={approvalForm.paymentTerms} onChange={(e) => setApprovalForm({ ...approvalForm, paymentTerms: e.target.value })}>
              <option>Advance</option>
              <option>COD</option>
              <option>Net 15</option>
              <option>Net 30</option>
              <option>Net 45</option>
              <option>Net 60</option>
            </SelectField>
            <SelectField label="Assigned Warehouse" value={approvalForm.assignedWarehouse} onChange={(e) => setApprovalForm({ ...approvalForm, assignedWarehouse: e.target.value })}>
              {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name}</option>)}
            </SelectField>
          </div>
          {approvalForm.approvalStatus === 'Rejected' && (
            <InputField label="Rejection Reason" value={approvalForm.rejectionReason} onChange={(e) => setApprovalForm({ ...approvalForm, rejectionReason: e.target.value })} />
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setApprovalModal(null)}>Cancel</Button>
            <Button type="submit">Save Configuration</Button>
          </div>
        </form>
      </Modal>

      {/* Direct Create Distributor Modal */}
      <Modal open={createModal} onClose={() => setCreateModal(false)} title="Add Approved Distributor">
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <InputField label="Company Name *" required value={newForm.companyName} onChange={(e) => setNewForm({ ...newForm, companyName: e.target.value })} />
            <InputField label="GSTIN *" required value={newForm.gstin} onChange={(e) => setNewForm({ ...newForm, gstin: e.target.value.toUpperCase() })} />
            <InputField label="Contact Person *" required value={newForm.contactPerson} onChange={(e) => setNewForm({ ...newForm, contactPerson: e.target.value })} />
            <InputField label="Phone *" required value={newForm.phone} onChange={(e) => setNewForm({ ...newForm, phone: e.target.value })} />
            <InputField label="Email *" type="email" required value={newForm.email} onChange={(e) => setNewForm({ ...newForm, email: e.target.value })} />
            <InputField label="Credit Limit" type="number" value={newForm.creditLimit} onChange={(e) => setNewForm({ ...newForm, creditLimit: Number(e.target.value) })} />
            <InputField label="Street Address *" required className="col-span-2" value={newForm.line1} onChange={(e) => setNewForm({ ...newForm, line1: e.target.value })} />
            <InputField label="City *" required value={newForm.city} onChange={(e) => setNewForm({ ...newForm, city: e.target.value })} />
            <InputField label="State *" required value={newForm.state} onChange={(e) => setNewForm({ ...newForm, state: e.target.value })} />
            <InputField label="Pincode *" required value={newForm.pincode} onChange={(e) => setNewForm({ ...newForm, pincode: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateModal(false)}>Cancel</Button>
            <Button type="submit">Create Distributor</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
