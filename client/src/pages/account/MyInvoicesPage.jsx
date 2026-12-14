import React, { useEffect, useState } from 'react';
import { FileText, Download } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { formatDate, formatINR } from '../../utils/formatters';
import { Button, Card, StatusBadge } from '../../components/ui/UiPrimitives';

export default function MyInvoicesPage() {
  const [invoices, setInvoices] = useState([]);

  useEffect(() => {
    axiosClient.get('/finance/invoices').then(({ data }) => setInvoices(data.data || []));
  }, []);

  const downloadPdf = async (id, num) => {
    const res = await axiosClient.get(`/finance/invoices/${id}/pdf`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${num}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card className="p-5 space-y-4">
      <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
        <FileText className="w-5 h-5 text-[#2874f0]" />
        My GST Tax Invoices
      </h2>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-600 border-b">
            <tr>
              <th className="py-2.5 px-3">Invoice No</th>
              <th className="py-2.5 px-3">Date / Due</th>
              <th className="py-2.5 px-3">Order Ref</th>
              <th className="py-2.5 px-3">Total</th>
              <th className="py-2.5 px-3">Paid</th>
              <th className="py-2.5 px-3">Balance Due</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">PDF</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((inv) => (
              <tr key={inv._id} className="border-b border-slate-100">
                <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{inv.invoiceNumber}</td>
                <td className="py-2.5 px-3">
                  <div>{formatDate(inv.invoiceDate)}</div>
                  <div className="text-[11px] text-slate-400">Due: {formatDate(inv.dueDate)}</div>
                </td>
                <td className="py-2.5 px-3 font-mono">{inv.order?.orderNumber || '-'}</td>
                <td className="py-2.5 px-3 font-bold">{formatINR(inv.totalAmount)}</td>
                <td className="py-2.5 px-3 text-emerald-700">{formatINR(inv.paidAmount)}</td>
                <td className="py-2.5 px-3 font-bold text-rose-700">{formatINR(inv.balanceDue)}</td>
                <td className="py-2.5 px-3"><StatusBadge status={inv.paymentStatus} /></td>
                <td className="py-2.5 px-3 text-right">
                  <Button size="xs" variant="outline" onClick={() => downloadPdf(inv._id, inv.invoiceNumber)}>
                    <Download className="w-3.5 h-3.5" /> PDF
                  </Button>
                </td>
              </tr>
            ))}
            {invoices.length === 0 && (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-500">No GST invoices generated yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
