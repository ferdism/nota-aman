import { useEffect, useState } from 'react';
import { verifySignature } from '../../utils/crypto';
import { getStorage, KEYS } from '../../utils/storage';

export default function DaftarToko() {
  const [directory, setDirectory] = useState(() =>
    getStorage(KEYS.DIRECTORY, { version: 1, updatedAt: '-', stores: [] })
  );
  const [dirVerified, setDirVerified] = useState(false);
  const [search, setSearch] = useState('');
  const [syncMessage, setSyncMessage] = useState('');

  useEffect(() => {
    let active = true;
    const checkDirSig = async () => {
      if (!directory.adminPublicKeyJwk || !directory.adminSignature) return;
      const payload = {
        version: directory.version,
        updatedAt: directory.updatedAt,
        stores: directory.stores,
      };
      const ok = await verifySignature(
        payload,
        directory.adminSignature,
        directory.adminPublicKeyJwk
      );
      if (active) setDirVerified(ok);
    };
    checkDirSig();
    return () => {
      active = false;
    };
  }, [directory]);

  const handleRefreshDirectory = () => {
    const latest = getStorage(KEYS.DIRECTORY, directory);
    setDirectory(latest);
    setSyncMessage(`Direktori v${latest.version} berhasil disinkronkan.`);
  };

  const activeCount = directory.stores.filter((s) => s.status === 'Aktif').length;
  const revokedCount = directory.stores.filter((s) => s.status === 'Dicabut').length;

  const filteredStores = directory.stores.filter((s) =>
    s.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-gray-900">Daftar Toko Terpercaya</h1>
        <span className="text-xs text-gray-500">
          {navigator.onLine ? 'Online' : 'Offline'}
        </span>
      </div>

      <div className="rounded-xl border border-gray-300 bg-white p-4">
        <p className="text-sm font-bold text-gray-900">
          Data toko terbaru (v{directory.version})
        </p>
        <p className="mt-0.5 text-xs text-gray-700">
          Keaslian data: {dirVerified ? 'terverifikasi' : 'belum terverifikasi'}
        </p>
        <p className="mt-0.5 text-xs text-gray-500">
          Sinkron terakhir {directory.updatedAt}. {activeCount} toko aktif, {revokedCount} dicabut.
        </p>
      </div>

      <div>
        <button
          type="button"
          onClick={handleRefreshDirectory}
          className="w-full rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Perbarui data toko
        </button>
        <p className="mt-1.5 text-xs text-gray-500">
          {syncMessage || 'Perlu internet saat memperbarui.'}
        </p>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-700">Cari toko</label>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Nama toko"
          className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
        />
      </div>

      <div className="space-y-2">
        {filteredStores.map((store) => (
          <div
            key={store.storeId}
            className="flex items-center justify-between rounded-xl border border-gray-200 bg-white px-4 py-3"
          >
            <div>
              <p className="text-sm font-semibold text-gray-900">{store.name}</p>
              <p className="font-mono text-[11px] text-gray-500">{store.fingerprint}</p>
            </div>
            <span
              className={`text-xs font-bold ${
                store.status === 'Aktif' ? 'text-gray-900' : 'text-rose-600'
              }`}
            >
              {store.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}