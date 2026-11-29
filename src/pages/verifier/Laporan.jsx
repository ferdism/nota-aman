import { useState } from 'react';
import { FileSpreadsheet, Printer } from 'lucide-react';
import { getStorage, KEYS } from '../../utils/storage';

export default function Laporan() {
  const [records] = useState(() => getStorage(KEYS.VERIFICATIONS, []));
  const [reportTitle, setReportTitle] = useState('Rekap Verifikasi Nota SPJ');

  const validRecords = records.filter((r) => r.status === 'VALID');
  const rejectedRecords = records.filter((r) => r.status !== 'VALID');
  const totalNominalValid = validRecords.reduce((acc, r) => acc + Number(r.total || 0), 0);

  const exportCsv = () => {
    const header = ['Nomor Nota', 'Toko', 'Tanggal Nota', 'Total (Rp)', 'Status', 'Waktu Cek', 'Catatan'];
    const rows = records.map((r) => [
      r.invoiceNo,
      `"${r.storeName}"`,
      r.date,
      r.total,
      r.status,
      `"${r.verifiedAt}"`,
      `"${r.note || ''}"`,
    ]);
    const csvContent = [header.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${reportTitle.toLowerCase().replace(/\s+/g, '-')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-gray-900">Laporan & SPJ</h1>

      <div>
        <label className="block text-xs font-medium text-gray-700">Nama Laporan / SPJ</label>
        <input
          type="text"
          value={reportTitle}
          onChange={(e) => setReportTitle(e.target.value)}
          className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
        />
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4 space-y-2 text-xs">
        <p className="text-sm font-bold text-gray-900">{reportTitle}</p>
        <div className="flex justify-between text-gray-600">
          <span>Nota Valid</span>
          <span className="font-semibold text-gray-900">{validRecords.length} nota</span>
        </div>
        <div className="flex justify-between text-gray-600">
          <span>Nota Ditolak / Ganda</span>
          <span className="font-semibold text-gray-900">{rejectedRecords.length} nota</span>
        </div>
        <div className="flex justify-between border-t border-gray-100 pt-2 text-sm font-bold text-gray-900">
          <span>Total Nominal Sah</span>
          <span>Rp {totalNominalValid.toLocaleString('id-ID')}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={exportCsv}
          disabled={records.length === 0}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-3 text-xs font-semibold text-white disabled:opacity-40"
        >
          <FileSpreadsheet className="h-4 w-4" />
          Ekspor CSV
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          disabled={records.length === 0}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white py-3 text-xs font-semibold text-gray-900 disabled:opacity-40"
        >
          <Printer className="h-4 w-4" />
          Cetak / PDF SPJ
        </button>
      </div>
    </div>
  );
}