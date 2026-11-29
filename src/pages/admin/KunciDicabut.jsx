import { useState } from 'react';
import { signData } from '../../utils/crypto';
import { getStorage, setStorage, addAuditLog, KEYS } from '../../utils/storage';

export default function KunciDicabut() {
  const [directory, setDirectory] = useState(() =>
    getStorage(KEYS.DIRECTORY, { version: 1, updatedAt: '-', stores: [] })
  );
  const [selectedStoreId, setSelectedStoreId] = useState('');
  const [reason, setReason] = useState('HP hilang');
  const [notice, setNotice] = useState('');

  const activeStores = directory.stores.filter((s) => s.status === 'Aktif');
  const revokedStores = directory.stores.filter((s) => s.status === 'Dicabut');

  const handleRevoke = async (e) => {
    e.preventDefault();
    if (!selectedStoreId || !reason.trim()) return;

    const targetStore = directory.stores.find((s) => s.storeId === selectedStoreId);
    if (!targetStore) return;

    const today = new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).replace(/\//g, '-');

    const updatedStores = directory.stores.map((s) =>
      s.storeId === selectedStoreId
        ? { ...s, status: 'Dicabut', revokedReason: reason.trim(), revokedAt: today }
        : s
    );

    const nextVersion = Number(directory.version || 1) + 1;
    const dirPayload = {
      version: nextVersion,
      updatedAt: today,
      stores: updatedStores,
    };

    const adminKeys = getStorage(KEYS.ADMIN_KEY, null);
    const adminSignature = adminKeys?.privateKeyJwk
      ? await signData(dirPayload, adminKeys.privateKeyJwk)
      : directory.adminSignature;

    const updatedDirectory = {
      ...directory,
      ...dirPayload,
      adminSignature,
    };

    setStorage(KEYS.DIRECTORY, updatedDirectory);
    setDirectory(updatedDirectory);
    setSelectedStoreId('');
    await addAuditLog('Admin', `Cabut kunci ${targetStore.name} (${reason.trim()})`);
    setNotice(
      `Kunci ${targetStore.name} berhasil dicabut. Direktori v${nextVersion} telah ditandatangani ulang.`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Kunci Dicabut</h1>
          <p className="text-xs text-gray-500">
            Cabut kunci toko yang hilang atau dikompromikan agar tidak lagi dipercaya Verifier
          </p>
        </div>
        <span className="text-xs text-gray-500">Direktori aktif: v{directory.version}</span>
      </div>

      {/* Form Pencabutan Kunci */}
      <form
        onSubmit={handleRevoke}
        className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs space-y-4"
      >
        <h2 className="text-sm font-bold text-gray-900">Cabut Kunci Toko</h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-gray-700">Pilih Toko Aktif</label>
            <select
              value={selectedStoreId}
              onChange={(e) => setSelectedStoreId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900"
              required
            >
              <option value="">-- Pilih toko --</option>
              {activeStores.map((store) => (
                <option key={store.storeId} value={store.storeId}>
                  {store.name} ({store.storeId})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700">Alasan Pencabutan</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900"
            >
              <option value="HP hilang">HP hilang</option>
              <option value="Kunci dikompromikan">Kunci dikompromikan</option>
              <option value="Kunci dirotasi">Kunci dirotasi</option>
              <option value="Toko tutup / nonaktif">Toko tutup / nonaktif</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={!selectedStoreId}
              className="w-full rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
            >
              Cabut Kunci & Terbitkan v{Number(directory.version || 1) + 1}
            </button>
          </div>
        </div>

        {notice && <p className="text-xs font-medium text-emerald-700">{notice}</p>}
      </form>

      {/* Tabel Daftar Kunci Dicabut */}
      <div className="rounded-xl border border-gray-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-gray-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-gray-900">
            Daftar Kunci Dicabut ({revokedStores.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-gray-200 bg-gray-50 text-gray-600">
              <tr>
                <th className="px-5 py-3 font-semibold">Toko</th>
                <th className="px-5 py-3 font-semibold">Fingerprint</th>
                <th className="px-5 py-3 font-semibold">Alasan</th>
                <th className="px-5 py-3 font-semibold">Tanggal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {revokedStores.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-4 text-center text-gray-500">
                    Belum ada kunci yang dicabut.
                  </td>
                </tr>
              ) : (
                revokedStores.map((store) => (
                  <tr key={store.storeId}>
                    <td className="px-5 py-3 font-semibold text-gray-900">{store.name}</td>
                    <td className="px-5 py-3 font-mono text-gray-600">{store.fingerprint}</td>
                    <td className="px-5 py-3 text-gray-800">{store.revokedReason || '-'}</td>
                    <td className="px-5 py-3 text-gray-600">{store.revokedAt || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}