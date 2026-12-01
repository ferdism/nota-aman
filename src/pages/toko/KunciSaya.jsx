import { useState } from 'react';
import { getStorage, KEYS } from '../../utils/storage';
import {
  NOTA_KEYS,
  createStoreKey,
  getProfile,
  savePendingRegistration,
  saveRevocationReport,
  syncKeyStatuses,
} from '../../utils/nota';

export default function KunciSaya() {
  const [keys, setKeys] = useState(() => syncKeyStatuses());
  const [profile] = useState(() => getProfile());
  const [directory] = useState(() => getStorage(KEYS.DIRECTORY, { stores: [] }));
  const [pending, setPending] = useState(() => getStorage(NOTA_KEYS.PENDING, []));
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const activeKey = keys.find((key) => key.status === 'Aktif (terbit)');
  const registered = directory.stores.some(
    (store) => store.storeId === profile?.storeId && store.status === 'Aktif'
  );
  const waiting = pending.some((item) => item.storeId === profile?.storeId);
  const registrationStatus = registered
    ? 'Terdaftar & disetujui admin'
    : waiting
      ? 'Menunggu persetujuan admin'
      : 'Belum mendaftar';

  const refresh = () => {
    setKeys(syncKeyStatuses());
    setPending(getStorage(NOTA_KEYS.PENDING, []));
  };

  const handleCreateKey = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const key = await createStoreKey();
      if (profile) {
        await savePendingRegistration(profile, key);
        setNotice('Kunci baru dibuat dan dikirim untuk persetujuan admin.');
      } else {
        setNotice('Kunci baru dibuat. Lengkapi Profil Toko untuk mendaftarkannya.');
      }
      refresh();
    } catch {
      setError('Gagal membuat pasangan kunci. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  const handleRotateKey = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const key = await createStoreKey('Menunggu penerbitan');
      setNotice(
        `Kunci ${key.fingerprint} disimpan sebagai draf. Kunci lama tetap dipakai agar nota lama tetap sah.`
      );
      refresh();
    } catch {
      setError('Gagal merotasi kunci. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  const handleReportLost = () => {
    saveRevocationReport(profile?.storeId || directory.stores[0]?.storeId || '-');
    setError('');
    setNotice('Laporan terkirim. Admin dapat mencabut kunci melalui menu Kunci Dicabut.');
  };

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-gray-900">Kunci Saya</h1>

      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-gray-900">Kunci Aktif</h2>
          <span className="rounded-full border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700">
            ECDSA P-256
          </span>
        </div>
        {activeKey ? (
          <div className="space-y-1">
            <p className="font-mono text-xs text-gray-900">{activeKey.fingerprint}</p>
            <p className="text-xs text-gray-600">Dibuat {activeKey.createdAt}</p>
            <p className="text-xs font-medium text-gray-800">{registrationStatus}</p>
          </div>
        ) : (
          <p className="text-xs text-gray-500">
            Belum ada kunci yang terbit. Buat kunci baru untuk mulai menandatangani nota.
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleCreateKey}
          disabled={busy}
          className="rounded-lg bg-slate-900 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
        >
          Buat kunci baru
        </button>
        <button
          type="button"
          onClick={handleRotateKey}
          disabled={busy || !activeKey}
          className="rounded-lg border border-gray-300 bg-white py-2.5 text-xs font-semibold text-gray-800 hover:bg-gray-50 disabled:opacity-40"
        >
          Rotasi kunci
        </button>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-gray-200 px-4 py-3">
          <h2 className="text-sm font-bold text-gray-900">Riwayat Kunci ({keys.length})</h2>
        </div>
        <div className="divide-y divide-gray-100">
          {keys.length === 0 ? (
            <p className="px-4 py-4 text-center text-xs text-gray-500">Belum ada riwayat kunci.</p>
          ) : (
            keys.map((key) => (
              <div key={key.keyId} className="px-4 py-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-xs text-gray-900">{key.fingerprint}</p>
                  <span className="shrink-0 rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-bold text-gray-800">
                    {key.status}
                  </span>
                </div>
                <p className="text-[11px] text-gray-500">{key.keyId} · {key.createdAt}</p>
              </div>
            ))
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={handleReportLost}
        className="w-full rounded-lg border border-gray-300 bg-white py-2.5 text-xs font-semibold text-gray-800 hover:bg-gray-50"
      >
        HP hilang? Laporkan ke admin
      </button>

      <div className="rounded-xl border border-gray-200 bg-white p-4 text-xs text-gray-600 shadow-xs">
        Kunci privat disimpan hanya di perangkat ini dan tidak pernah dikirim ke admin.
      </div>

      {notice && <p className="text-xs font-medium text-emerald-700">{notice}</p>}
      {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
    </div>
  );
}
