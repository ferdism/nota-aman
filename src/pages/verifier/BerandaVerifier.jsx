import { useState } from 'react';
import { QrCode, CheckCircle2, XCircle, CopyCheck } from 'lucide-react';
import { getStorage, KEYS } from '../../utils/storage';

export default function BerandaVerifier({ onNavigate }) {
  const [records] = useState(() => getStorage(KEYS.VERIFICATIONS, []));
  const [directory] = useState(() => getStorage(KEYS.DIRECTORY, { version: 1, stores: [] }));

  const totalCount = records.length;
  const validCount = records.filter((r) => r.status === 'VALID').length;
  const invalidCount = records.filter(
    (r) => r.status === 'TIDAK VALID' || r.status === 'KUNCI DICABUT'
  ).length;
  const duplicateCount = records.filter((r) => r.status === 'GANDA').length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-gray-900">Verifier Keuangan</h1>
          <p className="text-xs text-gray-500">Direktori kunci v{directory.version} · Siap offline</p>
        </div>
        <span className="rounded-full border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700">
          Offline Ready
        </span>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
        <p className="text-xs text-gray-500">Total Nota Diverifikasi</p>
        <p className="mt-1 text-2xl font-bold text-gray-900">{totalCount} Nota</p>

        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-gray-100 pt-3 text-center">
          <div className="rounded-lg bg-emerald-50 p-2">
            <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-600" />
            <p className="mt-1 text-base font-bold text-emerald-700">{validCount}</p>
            <p className="text-[11px] text-emerald-700">Valid</p>
          </div>
          <div className="rounded-lg bg-rose-50 p-2">
            <XCircle className="mx-auto h-4 w-4 text-rose-600" />
            <p className="mt-1 text-base font-bold text-rose-700">{invalidCount}</p>
            <p className="text-[11px] text-rose-700">Tidak Valid</p>
          </div>
          <div className="rounded-lg bg-amber-50 p-2">
            <CopyCheck className="mx-auto h-4 w-4 text-amber-600" />
            <p className="mt-1 text-base font-bold text-amber-700">{duplicateCount}</p>
            <p className="text-[11px] text-amber-700">Ganda</p>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onNavigate('scan')}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3.5 text-sm font-semibold text-white transition hover:bg-slate-800"
      >
        <QrCode className="h-4 w-4" />
        Scan & Verifikasi Nota
      </button>

      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-900">Verifikasi Terakhir</h2>
          <button
            type="button"
            onClick={() => onNavigate('hasil')}
            className="text-xs font-medium text-slate-700 underline"
          >
            Lihat semua
          </button>
        </div>

        {records.length === 0 ? (
          <p className="mt-3 text-xs text-gray-500">
            Belum ada nota yang dicatat. Mulai scan QR pada menu Scan.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-gray-100">
            {records.slice(0, 4).map((item) => (
              <div key={item.id} className="flex items-center justify-between py-2.5 text-xs">
                <div>
                  <p className="font-semibold text-gray-900">{item.storeName}</p>
                  <p className="text-gray-500">
                    {item.invoiceNo} · Rp {Number(item.total || 0).toLocaleString('id-ID')}
                  </p>
                </div>
                <span
                  className={`rounded-md px-2 py-0.5 font-semibold ${
                    item.status === 'VALID'
                      ? 'bg-slate-900 text-white'
                      : 'border border-gray-300 bg-gray-100 text-gray-800'
                  }`}
                >
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}