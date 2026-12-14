import * as XLSX from 'xlsx';

export function formatINR(value) {
  const num = Number(value || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDate(dateVal) {
  if (!dateVal) return '-';
  return new Date(dateVal).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateVal) {
  if (!dateVal) return '-';
  return new Date(dateVal).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function exportToExcel(rows, filename = 'rnt-export.xlsx', sheetName = 'Report') {
  if (!rows || !rows.length) return;
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename);
}

export function exportToCSV(rows, filename = 'rnt-export.csv') {
  if (!rows || !rows.length) return;
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const STATUS_COLORS = {
  Pending: 'bg-amber-100 text-amber-800 border-amber-200',
  Approved: 'bg-blue-100 text-blue-800 border-blue-200',
  Processing: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  Packed: 'bg-purple-100 text-purple-800 border-purple-200',
  Dispatched: 'bg-cyan-100 text-cyan-800 border-cyan-200',
  'In Transit': 'bg-sky-100 text-sky-800 border-sky-200',
  Delivered: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Cancelled: 'bg-slate-100 text-slate-700 border-slate-200',
  Rejected: 'bg-rose-100 text-rose-800 border-rose-200',
  'Partially Dispatched': 'bg-teal-100 text-teal-800 border-teal-200',
  Returned: 'bg-orange-100 text-orange-800 border-orange-200',
  Paid: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Partial: 'bg-amber-100 text-amber-800 border-amber-200',
  Unpaid: 'bg-rose-100 text-rose-800 border-rose-200',
  Overdue: 'bg-red-100 text-red-800 border-red-200',
  Suspended: 'bg-rose-100 text-rose-800 border-rose-200',
  Available: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  'On Trip': 'bg-blue-100 text-blue-800 border-blue-200',
  Maintenance: 'bg-amber-100 text-amber-800 border-amber-200',
  Confirmed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Draft: 'bg-slate-100 text-slate-700 border-slate-200',
  Ordered: 'bg-blue-100 text-blue-800 border-blue-200',
  Received: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Settled: 'bg-emerald-100 text-emerald-800 border-emerald-200',
};
