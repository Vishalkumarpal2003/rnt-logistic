import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Download, Plus, CheckCircle2 } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { pushToast } from '../../store/uiSlice';
import { exportToCSV, exportToExcel, formatDate, formatINR } from '../../utils/formatters';
import { Button, Card, InputField, Modal, SelectField, StatusBadge } from '../../components/ui/UiPrimitives';

// ==================== MODULE 12: GST INVOICES ====================
export function AdminInvoicesPage() {
  const dispatch = useDispatch();
  const [invoices, setInvoices] = useState([]);
  const [payModal, setPayModal] = useState(null);
  const [payForm, setPayForm] = useState({ amount: 0, paymentMode: 'NEFT', referenceNumber: '' });

  const load = () => axiosClient.get('/finance/invoices').then(({ data }) => setInvoices(data.data || []));
  useEffect(() => { load(); }, []);

  const downloadPdf = async (id, num) => {
    const res = await axiosClient.get(`/finance/invoices/${id}/pdf`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${num}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const recordPayment = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.post('/finance/payments', {
        invoiceId: payModal._id,
        amount: Number(payForm.amount),
        paymentMode: payForm.paymentMode,
        referenceNumber: payForm.referenceNumber,
      });
      dispatch(pushToast({ type: 'success', title: 'Payment Recorded', message: 'Invoice & Distributor Ledger updated.' }));
      setPayModal(null);
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Failed', message: err.message }));
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-extrabold text-slate-900">GST Tax Invoices</h1>
        <p className="text-xs text-slate-500">CGST / SGST / IGST compliant invoices with PDF download & payment reconciliation</p>
      </div>

      <Card className="p-4 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b">
            <tr>
              <th className="py-2.5 px-3">Invoice No</th>
              <th className="py-2.5 px-3">Distributor / GSTIN</th>
              <th className="py-2.5 px-3">Taxable</th>
              <th className="py-2.5 px-3">GST (C+S / I)</th>
              <th className="py-2.5 px-3">Grand Total</th>
              <th className="py-2.5 px-3">Balance Due</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((inv) => (
              <tr key={inv._id} className="border-b border-slate-100">
                <td className="py-2.5 px-3 font-mono font-bold">{inv.invoiceNumber}<div className="text-[11px] font-sans font-normal text-slate-500">{formatDate(inv.invoiceDate)}</div></td>
                <td className="py-2.5 px-3">{inv.distributor?.companyName}<div className="font-mono text-[11px] text-slate-500">{inv.distributor?.gstin}</div></td>
                <td className="py-2.5 px-3">{formatINR(inv.taxableTotal)}</td>
                <td className="py-2.5 px-3">{formatINR(inv.cgstTotal + inv.sgstTotal + inv.igstTotal)}</td>
                <td className="py-2.5 px-3 font-bold">{formatINR(inv.totalAmount)}</td>
                <td className="py-2.5 px-3 font-bold text-rose-700">{formatINR(inv.balanceDue)}</td>
                <td className="py-2.5 px-3"><StatusBadge status={inv.paymentStatus} /></td>
                <td className="py-2.5 px-3 text-right space-x-1">
                  <Button size="xs" variant="outline" onClick={() => downloadPdf(inv._id, inv.invoiceNumber)}>
                    <Download className="w-3.5 h-3.5" /> PDF
                  </Button>
                  {inv.balanceDue > 0 && (
                    <Button size="xs" onClick={() => { setPayModal(inv); setPayForm({ amount: inv.balanceDue, paymentMode: 'NEFT', referenceNumber: '' }); }}>
                      Receive Pay
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal open={Boolean(payModal)} onClose={() => setPayModal(null)} title={`Record Payment for ${payModal?.invoiceNumber || ''}`}>
        <form onSubmit={recordPayment} className="space-y-3">
          <InputField label="Amount (INR) *" type="number" step="0.01" required value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} />
          <SelectField label="Payment Mode" value={payForm.paymentMode} onChange={(e) => setPayForm({ ...payForm, paymentMode: e.target.value })}>
            <option>NEFT</option><option>RTGS</option><option>IMPS</option><option>UPI</option><option>Cheque</option><option>Cash</option>
          </SelectField>
          <InputField label="Bank / UTR / Cheque Ref" value={payForm.referenceNumber} onChange={(e) => setPayForm({ ...payForm, referenceNumber: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPayModal(null)}>Cancel</Button>
            <Button type="submit">Post Receipt</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ==================== MODULE 13: PAYMENTS ====================
export function AdminPaymentsPage() {
  const dispatch = useDispatch();
  const [payments, setPayments] = useState([]);
  const [distributors, setDistributors] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ partyType: 'Distributor', distributorId: '', supplierId: '', paymentType: 'Advance', amount: 10000, paymentMode: 'NEFT', referenceNumber: '', notes: '' });

  const load = async () => {
    const [pRes, dRes, sRes] = await Promise.all([
      axiosClient.get('/finance/payments'),
      axiosClient.get('/distributors'),
      axiosClient.get('/purchases/suppliers'),
    ]);
    setPayments(pRes.data.data || []);
    const dists = dRes.data.data || [];
    const sups = sRes.data.data || [];
    setDistributors(dists);
    setSuppliers(sups);
    if (!form.distributorId && dists[0]) {
      setForm((f) => ({ ...f, distributorId: dists[0]._id, supplierId: sups[0]?._id || '' }));
    }
  };
  useEffect(() => { load(); }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.post('/finance/payments', form);
      dispatch(pushToast({ type: 'success', title: 'Payment Recorded' }));
      setModalOpen(false);
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Failed', message: err.message }));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-extrabold text-slate-900">Payments & Receipts Reconciliation</h1>
        <Button onClick={() => setModalOpen(true)}><Plus className="w-4 h-4" /> Record Payment</Button>
      </div>

      <Card className="p-4 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b">
            <tr>
              <th className="py-2.5 px-3">Receipt No</th>
              <th className="py-2.5 px-3">Date</th>
              <th className="py-2.5 px-3">Party</th>
              <th className="py-2.5 px-3">Type / Mode</th>
              <th className="py-2.5 px-3">Reference</th>
              <th className="py-2.5 px-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p._id} className="border-b border-slate-100">
                <td className="py-2.5 px-3 font-mono font-bold">{p.receiptNumber}</td>
                <td className="py-2.5 px-3">{formatDate(p.paymentDate)}</td>
                <td className="py-2.5 px-3">{p.partyType === 'Supplier' ? `${p.supplier?.name} (Supplier)` : p.distributor?.companyName}</td>
                <td className="py-2.5 px-3">{p.paymentType} • {p.paymentMode}</td>
                <td className="py-2.5 px-3 font-mono">{p.referenceNumber || '-'}</td>
                <td className="py-2.5 px-3 text-right font-bold text-emerald-700">{formatINR(p.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Record Distributor / Supplier Payment">
        <form onSubmit={handleSave} className="space-y-3">
          <SelectField label="Party Type" value={form.partyType} onChange={(e) => setForm({ ...form, partyType: e.target.value })}>
            <option value="Distributor">Distributor Receipt (Inward)</option>
            <option value="Supplier">Supplier Payment (Outward)</option>
          </SelectField>
          {form.partyType === 'Distributor' ? (
            <SelectField label="Distributor" value={form.distributorId} onChange={(e) => setForm({ ...form, distributorId: e.target.value })}>
              {distributors.map((d) => <option key={d._id} value={d._id}>{d.companyName}</option>)}
            </SelectField>
          ) : (
            <SelectField label="Supplier" value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>
              {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </SelectField>
          )}
          <div className="grid grid-cols-2 gap-3">
            <InputField label="Amount (INR) *" type="number" step="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
            <SelectField label="Mode" value={form.paymentMode} onChange={(e) => setForm({ ...form, paymentMode: e.target.value })}>
              <option>NEFT</option><option>RTGS</option><option>IMPS</option><option>UPI</option><option>Cheque</option><option>Cash</option>
            </SelectField>
          </div>
          <InputField label="UTR / Cheque Reference" value={form.referenceNumber} onChange={(e) => setForm({ ...form, referenceNumber: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Payment</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ==================== MODULE 14: DISTRIBUTOR LEDGER ====================
export function AdminLedgerPage() {
  const dispatch = useDispatch();
  const [entries, setEntries] = useState([]);
  const [distributors, setDistributors] = useState([]);
  const [distFilter, setDistFilter] = useState('');
  const [noteModal, setNoteModal] = useState(false);
  const [noteForm, setNoteForm] = useState({ distributorId: '', noteType: 'CREDIT_NOTE', amount: 1000, description: '' });

  const load = async () => {
    const [lRes, dRes] = await Promise.all([
      axiosClient.get(`/finance/ledger${distFilter ? `?distributorId=${distFilter}` : ''}`),
      axiosClient.get('/distributors'),
    ]);
    setEntries(lRes.data.data || []);
    const dists = dRes.data.data || [];
    setDistributors(dists);
    if (!noteForm.distributorId && dists[0]) setNoteForm((f) => ({ ...f, distributorId: dists[0]._id }));
  };
  useEffect(() => { load(); }, [distFilter]);

  const postNote = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.post('/finance/ledger/note', noteForm);
      dispatch(pushToast({ type: 'success', title: 'Ledger Note Posted' }));
      setNoteModal(false);
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Error', message: err.message }));
    }
  };

  const exportRows = entries.map((e) => ({
    Date: formatDate(e.transactionDate),
    Distributor: e.distributor?.companyName,
    Type: e.entryType,
    Ref: e.referenceNumber,
    Description: e.description,
    Debit: e.debit,
    Credit: e.credit,
    Balance: e.runningBalance,
  }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-extrabold text-slate-900">Distributor Accounting Ledger</h1>
        <div className="flex flex-wrap gap-2">
          <select value={distFilter} onChange={(e) => setDistFilter(e.target.value)} className="px-2.5 py-1.5 text-xs border rounded bg-white">
            <option value="">All Distributors</option>
            {distributors.map((d) => <option key={d._id} value={d._id}>{d.companyName}</option>)}
          </select>
          <Button size="sm" variant="outline" onClick={() => exportToCSV(exportRows, 'ledger.csv')}>CSV</Button>
          <Button size="sm" variant="outline" onClick={() => exportToExcel(exportRows, 'ledger.xlsx')}>Excel</Button>
          <Button size="sm" onClick={() => setNoteModal(true)}><Plus className="w-3.5 h-3.5" /> Credit / Debit Note</Button>
        </div>
      </div>

      <Card className="p-4 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b">
            <tr>
              <th className="py-2 px-3">Date</th>
              <th className="py-2 px-3">Distributor</th>
              <th className="py-2 px-3">Type / Ref</th>
              <th className="py-2 px-3">Particulars</th>
              <th className="py-2 px-3 text-right">Debit</th>
              <th className="py-2 px-3 text-right">Credit</th>
              <th className="py-2 px-3 text-right">Running Balance</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e._id} className="border-b border-slate-100">
                <td className="py-2 px-3">{formatDate(e.transactionDate)}</td>
                <td className="py-2 px-3 font-semibold">{e.distributor?.companyName}</td>
                <td className="py-2 px-3">{e.entryType} <span className="font-mono text-slate-500">({e.referenceNumber})</span></td>
                <td className="py-2 px-3">{e.description}</td>
                <td className="py-2 px-3 text-right text-rose-700">{e.debit > 0 ? formatINR(e.debit) : '-'}</td>
                <td className="py-2 px-3 text-right text-emerald-700">{e.credit > 0 ? formatINR(e.credit) : '-'}</td>
                <td className="py-2 px-3 text-right font-bold">{formatINR(e.runningBalance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Modal open={noteModal} onClose={() => setNoteModal(false)} title="Issue Credit / Debit Note">
        <form onSubmit={postNote} className="space-y-3">
          <SelectField label="Distributor" value={noteForm.distributorId} onChange={(e) => setNoteForm({ ...noteForm, distributorId: e.target.value })}>
            {distributors.map((d) => <option key={d._id} value={d._id}>{d.companyName}</option>)}
          </SelectField>
          <div className="grid grid-cols-2 gap-3">
            <SelectField label="Note Type" value={noteForm.noteType} onChange={(e) => setNoteForm({ ...noteForm, noteType: e.target.value })}>
              <option value="CREDIT_NOTE">Credit Note (Reduces Balance)</option>
              <option value="DEBIT_NOTE">Debit Note (Increases Balance)</option>
            </SelectField>
            <InputField label="Amount (INR)" type="number" step="0.01" required value={noteForm.amount} onChange={(e) => setNoteForm({ ...noteForm, amount: Number(e.target.value) })} />
          </div>
          <InputField label="Description *" required value={noteForm.description} onChange={(e) => setNoteForm({ ...noteForm, description: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setNoteModal(false)}>Cancel</Button>
            <Button type="submit">Post Note</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

// ==================== MODULE 17: RETURNS & CREDIT NOTES ====================
export function AdminReturnsPage() {
  const dispatch = useDispatch();
  const [returns, setReturns] = useState([]);

  const load = () => axiosClient.get('/finance/returns').then(({ data }) => setReturns(data.data || []));
  useEffect(() => { load(); }, []);

  const updateStatus = async (id, status) => {
    try {
      await axiosClient.patch(`/finance/returns/${id}/status`, { status });
      dispatch(pushToast({ type: 'success', title: `Return ${status}` }));
      load();
    } catch (err) {
      dispatch(pushToast({ type: 'error', title: 'Error', message: err.message }));
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-extrabold text-slate-900">Sales Returns, Credit Notes & Debit Notes</h1>
      <Card className="p-4 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b">
            <tr>
              <th className="py-2.5 px-3">Return No</th>
              <th className="py-2.5 px-3">Distributor / Order</th>
              <th className="py-2.5 px-3">Reason</th>
              <th className="py-2.5 px-3">Amount</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Workflow</th>
            </tr>
          </thead>
          <tbody>
            {returns.map((r) => (
              <tr key={r._id} className="border-b border-slate-100">
                <td className="py-2.5 px-3 font-mono font-bold">{r.returnNumber}</td>
                <td className="py-2.5 px-3">{r.distributor?.companyName} • {r.order?.orderNumber}</td>
                <td className="py-2.5 px-3">{r.reason}</td>
                <td className="py-2.5 px-3 font-bold">{formatINR(r.totalAmount)}</td>
                <td className="py-2.5 px-3"><StatusBadge status={r.status} /></td>
                <td className="py-2.5 px-3 text-right space-x-1">
                  {r.status === 'Requested' && <Button size="xs" onClick={() => updateStatus(r._id, 'Approved')}>Approve</Button>}
                  {['Approved', 'Received', 'Requested'].includes(r.status) && (
                    <Button size="xs" variant="success" onClick={() => updateStatus(r._id, 'Settled')}>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Settle & Restock
                    </Button>
                  )}
                </td>
              </tr>
            ))}
            {returns.length === 0 && (
              <tr><td colSpan={6} className="py-8 text-center text-slate-500">No return requests logged.</td></tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
