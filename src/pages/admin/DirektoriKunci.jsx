import { useEffect, useState } from 'react';
import { getStorage, setStorage, addAuditLog, KEYS } from '../../utils/storage';
import {
  NOTA_KEYS,
  checkRegistration,
  isDirectoryVerified,
  publishDirectory,
  todayId,
} from '../../utils/nota';

export default function DirektoriKunci() {
  const [directory, setDirectory] = useState(() =>
    getStorage(KEYS.DIRECTORY, { version: 1, updatedAt: '-', stores: [] })
  );
  const [pending, setPending] = useState(() => getStorage(NOTA_KEYS.PENDING, []));
  const [checks, setChecks] = useState({});
  const [dirVerified, setDirVerified] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    isDirectoryVerified(directory).then((ok) => {
      if (active) setDirVerified(ok);
    });
    return () => {
      active = false;
    };
  }, [directory]);

  useEffect(() => {
    let active = true;
    Promise.all(
      pending.map(async (item) => [item.id, await checkRegistration(item)])
    ).then((entries) => {
      if (active) setChecks(Object.fromEntries(entries));
    });
    return () => {
      active = false;
    };
  }, [pending]);

  const nextVersion = Number(directory.version || 1) + 1;

  const handleApprove = async (item) => {
    setNotice('');
    setError('');
    if (!(await checkRegistration(item))) {
      setError('Pemeriksaan kunci gagal. Pendaftaran tidak disetujui.');
      return;
    }

    const current = getStorage(KEYS.DIRECTORY, {
      version: 1,
      updatedAt: '-',
      stores: [],
    });
    const existing = current.stores.find((s) => s.storeId === item.storeId);
    if (existing && existing.fingerprint !== item.fingerprint) {
      setError('Toko sudah memiliki kunci aktif. Rotasi kunci belum didukung verifier.');
      return;
    }

    const store = {
      storeId: item.storeId,
      name: item.name,
      address: item.address || '',
      contact: item.contact || '',
      npwp: item.npwp || '',
      status: 'Aktif',
      publicKeyJwk: item.publicKeyJwk,
      fingerprint: item.fingerprint,
      registeredAt: item.createdAt || todayId(),
    };
    const stores = [
      ...current.stores.filter((currentStore) => currentStore.storeId !== store.storeId),
      store,
    ];

    try {
      const updated = await publishDirectory(
        stores,
        `Setujui pendaftaran ${store.name} (${store.storeId})`
      );
      const remaining = pending.filter((current) => current.id !== item.id);
      setStorage(NOTA_KEYS.PENDING, remaining);
      setPending(remaining);
      setDirectory(updated);
      setNotice(`${store.name} disetujui. Direktori v${updated.version} telah ditandatangani.`);
    } catch (err) {
      setError(err.message || 'Gagal menyetujui pendaftaran.');
    }
  };

  const handleReject = async (item) => {
    const remaining = pending.filter((current) => current.id !== item.id);
    setStorage(NOTA_KEYS.PENDING, remaining);
    setPending(remaining);
    await addAuditLog('Admin', `Tolak pendaftaran ${item.name} (${item.storeId})`);
    setNotice(`Pendaftaran ${item.name} ditolak.`);
  };

  const handlePublish = async () => {
    setNotice('');
    setError('');
    try {
      const current = getStorage(KEYS.DIRECTORY, {
        version: 1,
        updatedAt: '-',
        stores: [],
      });
      const updated = await publishDirectory(
        current.stores,
        `Terbitkan direktori v${nextVersion}`
      );
      setDirectory(updated);
      setNotice(`Direktori v${updated.version} berhasil diterbitkan dan ditandatangani.`);
    } catch (err) {
      setError(err.message || 'Gagal menerbitkan direktori.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Direktori Kunci</h1>
          <p className="text-xs text-gray-500">
            Setujui pendaftaran toko dan terbitkan direktori kunci publik
          </p>
        </div>
        <div className="shrink-0 text-right text-xs text-gray-500">
          <p>Versi terbit: {directory.version}</p>
          <p>Draf berikutnya: {nextVersion}</p>
        </div>
      </div>

      {notice && <p className="text-xs font-medium text-emerald-700">{notice}</p>}
      {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-gray-900">
            Pendaftaran Menunggu Persetujuan ({pending.length})
          </h2>
          <span className="shrink-0 text-xs text-gray-500">
            Sinkron terakhir {directory.updatedAt}
          </span>
        </div>

        {pending.length === 0 ? (
          <p className="text-xs text-gray-500">Belum ada pendaftaran toko.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-gray-200 bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Toko</th>
                  <th className="px-4 py-3 font-semibold">Fingerprint</th>
                  <th className="px-4 py-3 font-semibold">Pemeriksaan kunci</th>
                  <th className="px-4 py-3 font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {pending.map((item) => {
                  const check = checks[item.id];
                  return (
                    <tr key={item.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-gray-900">{item.name}</p>
                        <p className="text-[11px] text-gray-500">{item.storeId}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-gray-600">{item.fingerprint}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            check === undefined
                              ? 'bg-gray-100 text-gray-600'
                              : check
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-600'
                          }`}
                        >
                          {check === undefined ? 'Memeriksa...' : check ? 'Cocok' : 'Gagal'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleApprove(item)}
                            disabled={check === false}
                            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
                          >
                            Setujui
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReject(item)}
                            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-50"
                          >
                            Tolak
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-gray-900">Terbitkan Direktori v{nextVersion}</h2>
          <span
            className={`shrink-0 text-xs font-medium ${
              dirVerified ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            Keaslian data: {dirVerified ? 'terverifikasi' : 'belum terverifikasi'}
          </span>
        </div>
        <p className="text-xs text-gray-600">
          Direktori ditandatangani dengan kunci admin dan mencakup toko aktif serta kunci yang
          dicabut dari modul Kunci Dicabut.
        </p>
        <button
          type="button"
          onClick={handlePublish}
          className="w-full rounded-lg bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Terbitkan direktori v{nextVersion}
        </button>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-gray-200 px-5 py-3.5">
          <h2 className="text-sm font-bold text-gray-900">
            Data Toko Terpercaya ({directory.stores.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-gray-200 bg-gray-50 text-gray-600">
              <tr>
                <th className="px-5 py-3 font-semibold">Toko</th>
                <th className="px-5 py-3 font-semibold">Fingerprint</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold">Terdaftar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {directory.stores.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-4 text-center text-gray-500">
                    Belum ada toko terdaftar.
                  </td>
                </tr>
              ) : (
                directory.stores.map((store) => (
                  <tr key={store.storeId}>
                    <td className="px-5 py-3">
                      <p className="font-semibold text-gray-900">{store.name}</p>
                      <p className="text-[11px] text-gray-500">{store.storeId}</p>
                    </td>
                    <td className="px-5 py-3 font-mono text-gray-600">{store.fingerprint}</td>
                    <td className="px-5 py-3">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                          store.status === 'Aktif'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-600'
                        }`}
                      >
                        {store.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-gray-600">{store.registeredAt || '-'}</td>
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
