import React, { useEffect, useState } from 'react';
import { Wallet, Download } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { exportToCSV, exportToExcel, formatDate, formatINR } from '../../utils/formatters';
import { Button, Card } from '../../components/ui/UiPrimitives';

export default function MyLedgerPage() {
  const [summary, setSummary] = useState(null);
  const [ledger, setLedger] = useState([]);
  const [payments, setPayments] = useState([]);

  useEffect(() => {
    axiosClient.get('/distributors/my-summary').then(({ data }) => setSummary(data.data)).catch(() => {});
    axiosClient.get('/finance/ledger').then(({ data }) => setLedger(data.data || []));
    axiosClient.get('/finance/payments').then(({ data }) => setPayments(data.data || []));
  }, []);

  const exportRows = ledger.map((l) => ({
    Date: formatDate(l.transactionDate),
    Type: l.entryType,
    Reference: l.referenceNumber,
    Description: l.description,
    Debit: l.debit,
    Credit: l.credit,
    Balance: l.runningBalance,
  }));

  return (
    <div className="space-y-5">
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-4">
            <div className="text-xs text-slate-500">Outstanding Balance</div>
            <div className="text-xl font-extrabold text-rose-700 mt-1">{formatINR(summary.outstandingBalance)}</div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-slate-500">Total Paid</div>
            <div className="text-xl font-extrabold text-emerald-700 mt-1">{formatINR(summary.totalPaid)}</div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-slate-500">Available Credit Limit</div>
            <div className="text-xl font-extrabold text-[#2874f0] mt-1">{formatINR(summary.availableCredit)}</div>
          </Card>
        </div>
      )}

      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Wallet className="w-5 h-5 text-[#2874f0]" />
            Distributor Account Ledger
          </h2>
          <div className="flex gap-2">
            <Button size="xs" variant="outline" onClick={() => exportToCSV(exportRows, 'distributor-ledger.csv')}>
              <Download className="w-3.5 h-3.5" /> CSV
            </Button>
            <Button size="xs" variant="outline" onClick={() => exportToExcel(exportRows, 'distributor-ledger.xlsx')}>
              <Download className="w-3.5 h-3.5" /> Excel
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b">
              <tr>
                <th className="py-2 px-3">Date</th>
                <th className="py-2 px-3">Type</th>
                <th className="py-2 px-3">Reference</th>
                <th className="py-2 px-3">Particulars</th>
                <th className="py-2 px-3 text-right">Debit (Dr)</th>
                <th className="py-2 px-3 text-right">Credit (Cr)</th>
                <th className="py-2 px-3 text-right">Balance</th>
              </tr>
            </thead>
            <tbody>
              {ledger.map((row) => (
                <tr key={row._id} className="border-b border-slate-100">
                  <td className="py-2 px-3">{formatDate(row.transactionDate)}</td>
                  <td className="py-2 px-3 font-semibold">{row.entryType}</td>
                  <td className="py-2 px-3 font-mono">{row.referenceNumber}</td>
                  <td className="py-2 px-3">{row.description}</td>
                  <td className="py-2 px-3 text-right text-rose-700">{row.debit > 0 ? formatINR(row.debit) : '-'}</td>
                  <td className="py-2 px-3 text-right text-emerald-700">{row.credit > 0 ? formatINR(row.credit) : '-'}</td>
                  <td className="py-2 px-3 text-right font-bold">{formatINR(row.runningBalance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-5 space-y-3">
        <h3 className="text-sm font-bold text-slate-900">Recent Payment Receipts</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 border-b">
              <tr>
                <th className="py-2 px-3">Receipt No</th>
                <th className="py-2 px-3">Date</th>
                <th className="py-2 px-3">Mode</th>
                <th className="py-2 px-3">Reference</th>
                <th className="py-2 px-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p._id} className="border-b border-slate-100">
                  <td className="py-2 px-3 font-mono font-bold">{p.receiptNumber}</td>
                  <td className="py-2 px-3">{formatDate(p.paymentDate)}</td>
                  <td className="py-2 px-3">{p.paymentMode}</td>
                  <td className="py-2 px-3">{p.referenceNumber || '-'}</td>
                  <td className="py-2 px-3 text-right font-bold text-emerald-700">{formatINR(p.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
