import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Plus, Edit2, Trash2, CheckCircle2, Truck } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { pushToast } from '../../store/uiSlice';
import { formatDate, formatINR } from '../../utils/formatters';
import { Button, Card, InputField, Modal, SelectField, StatusBadge } from '../../components/ui/UiPrimitives';

// ==================== MODULE 15: TRANSPORT / FLEET VEHICLES ====================
export function AdminTransportPage() {
  const dispatch = useDispatch();
  const [vehicles, setVehicles] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ vehicleNumber: '', vehicleType: '14ft Truck', capacityKg: 3500, transportCompany: 'RNT Fleet Logistics', driverName: '', driverPhone: '', status: 'Available' });

  const load = () => axiosClient.get('/transport/vehicles').then(({ data }) => setVehicles(data.data || []));
  useEffect(() => { load(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) await axiosClient.put(`/transport/vehicles/${editing._id}`, form);
      else await axiosClient.post('/transport/vehicles', form);
      setModalOpen(false);
      dispatch(pushToast({ type: 'success', title: 'Vehicle Saved' }));
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Error', message: err.message }));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-extrabold text-slate-900">Fleet & Transport Vehicles</h1>
          <p className="text-xs text-slate-500">Manage RNT Fleet trucks, third-party carriers & driver assignments</p>
        </div>
        <Button onClick={() => { setEditing(null); setForm({ vehicleNumber: '', vehicleType: '14ft Truck', capacityKg: 3500, transportCompany: 'RNT Fleet Logistics', driverName: '', driverPhone: '', status: 'Available' }); setModalOpen(true); }}>
          <Plus className="w-4 h-4" /> Add Vehicle
        </Button>
      </div>

      <Card className="p-4 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b">
            <tr>
              <th className="py-2.5 px-3">Vehicle No / Type</th>
              <th className="py-2.5 px-3">Transport Company</th>
              <th className="py-2.5 px-3">Driver</th>
              <th className="py-2.5 px-3">Capacity</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {vehicles.map((v) => (
              <tr key={v._id} className="border-b border-slate-100">
                <td className="py-2.5 px-3 font-mono font-bold">{v.vehicleNumber} <span className="font-sans font-normal text-slate-500">({v.vehicleType})</span></td>
                <td className="py-2.5 px-3">{v.transportCompany}</td>
                <td className="py-2.5 px-3">{v.driverName} • {v.driverPhone}</td>
                <td className="py-2.5 px-3">{v.capacityKg} kg</td>
                <td className="py-2.5 px-3"><StatusBadge status={v.status} /></td>
                <td className="py-2.5 px-3 text-right space-x-1">
                  <Button size="xs" variant="outline" onClick={() => { setEditing(v); setForm(v); setModalOpen(true); }}><Edit2 className="w-3.5 h-3.5" /></Button>
                  <Button size="xs" variant="danger" onClick={async () => { await axiosClient.delete(`/transport/vehicles/${v._id}`); load(); }}><Trash2 className="w-3.5 h-3.5" /></Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Vehicle' : 'Add Fleet Vehicle'}>
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <InputField label="Vehicle Number *" required value={form.vehicleNumber} onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value.toUpperCase() })} />
            <SelectField label="Vehicle Type" value={form.vehicleType} onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}>
              <option>LCV</option><option>14ft Truck</option><option>17ft Truck</option><option>20ft Container</option><option>Tempo</option><option>Cargo Van</option>
            </SelectField>
            <InputField label="Transport Company *" required value={form.transportCompany} onChange={(e) => setForm({ ...form, transportCompany: e.target.value })} />
            <InputField label="Capacity (kg)" type="number" value={form.capacityKg} onChange={(e) => setForm({ ...form, capacityKg: Number(e.target.value) })} />
            <InputField label="Driver Name *" required value={form.driverName} onChange={(e) => setForm({ ...form, driverName: e.target.value })} />
            <InputField label="Driver Phone *" required value={form.driverPhone} onChange={(e) => setForm({ ...form, driverPhone: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Vehicle</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ==================== MODULE 16: SHIPMENTS & POD TRACKING ====================
export function AdminShipmentsPage() {
  const dispatch = useDispatch();
  const [shipments, setShipments] = useState([]);
  const [trackModal, setTrackModal] = useState(null);
  const [form, setForm] = useState({ status: 'In Transit', location: '', remarks: '', podSignedBy: '', shortageUnits: 0, damageUnits: 0, damageNotes: '' });

  const load = () => axiosClient.get('/transport/shipments').then(({ data }) => setShipments(data.data || []));
  useEffect(() => { load(); }, []);

  const openUpdate = (s) => {
    setTrackModal(s);
    setForm({
      status: s.status === 'Dispatched' ? 'In Transit' : 'Delivered',
      location: s.destination || '',
      remarks: '',
      podSignedBy: s.podSignedBy || '',
      shortageUnits: s.shortageUnits || 0,
      damageUnits: s.damageUnits || 0,
      damageNotes: s.damageNotes || '',
    });
  };

  const submitTracking = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.patch(`/transport/shipments/${trackModal._id}/tracking`, {
        ...form,
        shortageReported: Number(form.shortageUnits) > 0 || Number(form.damageUnits) > 0,
      });
      dispatch(pushToast({ type: 'success', title: 'Shipment Updated' }));
      setTrackModal(null);
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Error', message: err.message }));
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-extrabold text-slate-900">Shipments, LR Tracking & Proof of Delivery</h1>
        <p className="text-xs text-slate-500">Live road transport tracking, freight charges, POD confirmation & shortage/damage reports</p>
      </div>

      <Card className="p-4 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b">
            <tr>
              <th className="py-2.5 px-3">Shipment / LR No</th>
              <th className="py-2.5 px-3">Order / Distributor</th>
              <th className="py-2.5 px-3">Vehicle & Driver</th>
              <th className="py-2.5 px-3">Destination</th>
              <th className="py-2.5 px-3">Freight</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Update</th>
            </tr>
          </thead>
          <tbody>
            {shipments.map((s) => (
              <tr key={s._id} className="border-b border-slate-100">
                <td className="py-2.5 px-3">
                  <div className="font-mono font-bold">{s.shipmentNumber}</div>
                  <div className="text-[11px] text-[#2874f0] font-semibold">LR: {s.lrNumber}</div>
                </td>
                <td className="py-2.5 px-3">
                  <div className="font-mono">{s.order?.orderNumber}</div>
                  <div className="text-slate-500">{s.distributor?.companyName}</div>
                </td>
                <td className="py-2.5 px-3">
                  <div className="font-semibold">{s.vehicle?.vehicleNumber}</div>
                  <div className="text-slate-500">{s.driverName} • {s.driverPhone}</div>
                </td>
                <td className="py-2.5 px-3">{s.destination}<div className="text-[11px] text-slate-400">Dispatched: {formatDate(s.dispatchDate)}</div></td>
                <td className="py-2.5 px-3 font-semibold">{formatINR(s.freightCharges)}</td>
                <td className="py-2.5 px-3"><StatusBadge status={s.status} /></td>
                <td className="py-2.5 px-3 text-right">
                  {s.status !== 'Delivered' && (
                    <Button size="xs" onClick={() => openUpdate(s)}>
                      <Truck className="w-3.5 h-3.5" /> Update / POD
                    </Button>
                  )}
                  {s.status === 'Delivered' && <span className="text-emerald-700 font-bold inline-flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> POD: {s.podSignedBy || 'Done'}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal open={Boolean(trackModal)} onClose={() => setTrackModal(null)} title={`Update Tracking: ${trackModal?.shipmentNumber || ''}`}>
        <form onSubmit={submitTracking} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <SelectField label="Shipment Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="Dispatched">Dispatched</option>
              <option value="In Transit">In Transit</option>
              <option value="Out for Delivery">Out for Delivery</option>
              <option value="Delivered">Delivered (Confirm POD)</option>
              <option value="Shortage/Damaged">Shortage / Damaged Reported</option>
            </SelectField>
            <InputField label="Current Location *" required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          </div>
          <InputField label="Tracking Remarks" value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} />
          {form.status === 'Delivered' && (
            <InputField label="POD Signed By (Receiver Name) *" required value={form.podSignedBy} onChange={(e) => setForm({ ...form, podSignedBy: e.target.value })} />
          )}
          <div className="grid grid-cols-2 gap-3 pt-2 border-t">
            <InputField label="Shortage Units (if any)" type="number" value={form.shortageUnits} onChange={(e) => setForm({ ...form, shortageUnits: e.target.value })} />
            <InputField label="Damaged Units (if any)" type="number" value={form.damageUnits} onChange={(e) => setForm({ ...form, damageUnits: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setTrackModal(null)}>Cancel</Button>
            <Button type="submit">Save Tracking Event</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
