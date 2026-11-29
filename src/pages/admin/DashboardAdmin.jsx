import { useState } from 'react';
import { getStorage, KEYS } from '../../utils/storage';

export default function DashboardAdmin({ onNavigate }) {
  const [directory] = useState(() => getStorage(KEYS.DIRECTORY, { version: 1, stores: [] }));
  const [verifications] = useState(() => getStorage(KEYS.VERIFICATIONS, []));
  const [logs] = useState(() => getStorage(KEYS.AUDIT_LOGS, []));

  const activeStores = directory.stores.filter((s) => s.status === 'Aktif').length;
  const revokedStores = directory.stores.filter((s) => s.status === 'Dicabut').length;
  const fakeDetected = verifications.filter((v) => v.status !== 'VALID').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Dashboard Admin</h1>
        <p className="text-xs text-gray-500">Ringkasan direktori kunci publik dan keamanan sistem</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <p className="text-xs text-gray-500">Toko Aktif</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{activeStores}</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <p className="text-xs text-gray-500">Kunci Dicabut</p>
          <p className="mt-1 text-2xl font-bold text-rose-600">{revokedStores}</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <p className="text-xs text-gray-500">Anomali / Pemalsuan</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{fakeDetected}</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <p className="text-xs text-gray-500">Entri Audit Log</p>
          <p className="mt-1 text-2xl font-bold text-gray-900">{logs.length}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => onNavigate('cabut')}
          className="rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white"
        >
          Kelola Kunci Dicabut
        </button>
        <button
          type="button"
          onClick={() => onNavigate('audit')}
          className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-xs font-semibold text-gray-900"
        >
          Periksa Audit Log
        </button>
        <button
          type="button"
          onClick={() => onNavigate('uji')}
          className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-xs font-semibold text-gray-900"
        >
          Jalankan Pengujian Keamanan
        </button>
      </div>
    </div>
  );
}