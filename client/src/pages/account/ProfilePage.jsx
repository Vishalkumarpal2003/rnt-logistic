import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { MapPin, Plus, Trash2, Building2, Save } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { fetchMe, updateProfile } from '../../store/authSlice';
import { pushToast } from '../../store/uiSlice';
import { formatINR } from '../../utils/formatters';
import { Button, Card, InputField, Modal, StatusBadge } from '../../components/ui/UiPrimitives';

export default function ProfilePage() {
  const dispatch = useDispatch();
  const { user } = useSelector((s) => s.auth);
  const dist = user?.distributor;

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [contactPerson, setContactPerson] = useState(dist?.contactPerson || '');
  const [addrModalOpen, setAddrModalOpen] = useState(false);
  const [newAddr, setNewAddr] = useState({ label: 'Branch Godown', line1: '', city: '', state: '', pincode: '', contactPhone: '' });

  useEffect(() => {
    dispatch(fetchMe());
  }, [dispatch]);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
      setContactPerson(user.distributor?.contactPerson || '');
    }
  }, [user]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      await dispatch(updateProfile({ name, phone, contactPerson })).unwrap();
      dispatch(pushToast({ type: 'success', title: 'Profile Updated', message: 'Account details saved successfully.' }));
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Update Failed', message: err.message }));
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.post('/auth/addresses', newAddr);
      await dispatch(fetchMe());
      setAddrModalOpen(false);
      setNewAddr({ label: 'Branch Godown', line1: '', city: '', state: '', pincode: '', contactPhone: '' });
      dispatch(pushToast({ type: 'success', title: 'Address Saved', message: 'Delivery warehouse address added.' }));
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Failed', message: err.message }));
    }
  };

  const handleDeleteAddress = async (id) => {
    await axiosClient.delete(`/auth/addresses/${id}`);
    await dispatch(fetchMe());
    dispatch(pushToast({ type: 'info', title: 'Removed', message: 'Address deleted.' }));
  };

  return (
    <div className="space-y-5">
      {dist && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <Building2 className="w-5 h-5 text-[#2874f0]" />
              <div>
                <h2 className="text-base font-bold text-slate-900">{dist.companyName}</h2>
                <p className="text-xs text-slate-500">
                  Code: {dist.code} • GSTIN: <span className="font-mono font-semibold text-slate-800">{dist.gstin}</span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status={dist.approvalStatus} />
              <span className="text-xs font-bold bg-blue-50 text-[#2874f0] px-2.5 py-0.5 rounded-full">
                {dist.priceTier} Tier ({dist.tierDiscountPercent}% Off)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-slate-50 p-3 rounded border border-slate-200">
              <div className="text-slate-500">Credit Limit</div>
              <div className="font-bold text-sm text-slate-900 mt-0.5">{formatINR(dist.creditLimit)}</div>
            </div>
            <div className="bg-slate-50 p-3 rounded border border-slate-200">
              <div className="text-slate-500">Outstanding Balance</div>
              <div className="font-bold text-sm text-rose-700 mt-0.5">{formatINR(dist.outstandingBalance)}</div>
            </div>
            <div className="bg-slate-50 p-3 rounded border border-slate-200">
              <div className="text-slate-500">Available Credit</div>
              <div className="font-bold text-sm text-emerald-700 mt-0.5">
                {formatINR(Math.max(0, (dist.creditLimit || 0) - (dist.creditUsed || 0)))}
              </div>
            </div>
            <div className="bg-slate-50 p-3 rounded border border-slate-200">
              <div className="text-slate-500">Payment Terms</div>
              <div className="font-bold text-sm text-slate-900 mt-0.5">{dist.paymentTerms}</div>
            </div>
          </div>
        </Card>
      )}

      <Card className="p-5">
        <h3 className="text-sm font-bold text-slate-900 mb-4">Contact Profile</h3>
        <form onSubmit={handleSaveProfile} className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <InputField label="Account Name" value={name} onChange={(e) => setName(e.target.value)} />
          <InputField label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          {dist && <InputField label="Contact Person" value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} />}
          <div className="sm:col-span-3 flex justify-end">
            <Button type="submit" size="sm">
              <Save className="w-3.5 h-3.5" /> Save Profile
            </Button>
          </div>
        </form>
      </Card>

      {dist && (
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#2874f0]" /> Saved Delivery Addresses
            </h3>
            <Button size="sm" variant="outline" onClick={() => setAddrModalOpen(true)}>
              <Plus className="w-3.5 h-3.5" /> Add Address
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(dist.shippingAddresses || []).map((addr) => (
              <div key={addr._id} className="p-3.5 rounded-lg border border-slate-200 text-xs flex justify-between items-start">
                <div>
                  <div className="font-bold text-slate-900">{addr.label}</div>
                  <div className="text-slate-600 mt-1">
                    {addr.line1}, {addr.city}, {addr.state} - {addr.pincode}
                  </div>
                  {addr.contactPhone && <div className="text-slate-500 mt-0.5">Ph: {addr.contactPhone}</div>}
                </div>
                <button onClick={() => handleDeleteAddress(addr._id)} className="text-slate-400 hover:text-rose-600 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Modal open={addrModalOpen} onClose={() => setAddrModalOpen(false)} title="Add Delivery Warehouse Address">
        <form onSubmit={handleAddAddress} className="space-y-3">
          <InputField label="Address Label" required value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })} />
          <InputField label="Street / Gala Address" required value={newAddr.line1} onChange={(e) => setNewAddr({ ...newAddr, line1: e.target.value })} />
          <div className="grid grid-cols-3 gap-3">
            <InputField label="City" required value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} />
            <InputField label="State" required value={newAddr.state} onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })} />
            <InputField label="Pincode" required value={newAddr.pincode} onChange={(e) => setNewAddr({ ...newAddr, pincode: e.target.value })} />
          </div>
          <InputField label="Contact Phone" value={newAddr.contactPhone} onChange={(e) => setNewAddr({ ...newAddr, contactPhone: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setAddrModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Address</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
