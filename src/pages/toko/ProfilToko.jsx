import { useState } from 'react';
import { getStorage, KEYS } from '../../utils/storage';
import {
  NOTA_KEYS,
  getProfile,
  getStoreKeys,
  nextStoreId,
  savePendingRegistration,
  saveProfile,
} from '../../utils/nota';

export default function ProfilToko() {
  const [profile, setProfile] = useState(() =>
    getProfile() || {
      storeId: nextStoreId(),
      name: '',
      address: '',
      npwp: '',
      contact: '',
    }
  );
  const [pending, setPending] = useState(() => getStorage(NOTA_KEYS.PENDING, []));
  const [directory] = useState(() => getStorage(KEYS.DIRECTORY, { stores: [] }));
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const registered = directory.stores.some(
    (store) => store.storeId === profile.storeId && store.status === 'Aktif'
  );
  const waiting = pending.some((item) => item.storeId === profile.storeId);
  const status = registered
    ? 'Terdaftar & disetujui admin'
    : waiting
      ? 'Menunggu persetujuan admin'
      : 'Belum mendaftar';

  const handleChange = (field, value) => {
    setProfile((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setNotice('');
    setError('');
    if (!profile.name.trim()) {
      setError('Nama toko wajib diisi.');
      return;
    }
    const key = getStoreKeys().find((item) => item.status !== 'Pensiun');
    if (!key) {
      setError('Buat kunci terlebih dahulu di menu Kunci.');
      return;
    }

    try {
      const saved = saveProfile({
        ...profile,
        name: profile.name.trim(),
        address: profile.address.trim(),
        npwp: profile.npwp.trim(),
        contact: profile.contact.trim(),
      });
      setProfile(saved);
      await savePendingRegistration(saved, key);
      setPending(getStorage(NOTA_KEYS.PENDING, []));
      setNotice('Pendaftaran dikirim. Menunggu persetujuan admin.');
    } catch {
      setError('Gagal mengirim pendaftaran. Coba lagi.');
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-gray-900">Profil Toko</h1>

      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
        <p className="text-xs text-gray-500">ID Toko</p>
        <p className="mt-1 font-mono text-sm font-bold text-gray-900">{profile.storeId}</p>
        <p className="mt-2 text-xs font-medium text-gray-800">{status}</p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs space-y-3"
      >
        <h2 className="text-sm font-bold text-gray-900">Data Pendaftaran</h2>
        <div>
          <label className="block text-[11px] font-medium text-gray-700">Nama toko</label>
          <input
            type="text"
            value={profile.name}
            onChange={(event) => handleChange('name', event.target.value)}
            placeholder="Nama toko"
            required
            className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-gray-700">Alamat</label>
          <input
            type="text"
            value={profile.address}
            onChange={(event) => handleChange('address', event.target.value)}
            placeholder="Alamat toko"
            className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-gray-700">NPWP/NIB</label>
          <input
            type="text"
            value={profile.npwp}
            onChange={(event) => handleChange('npwp', event.target.value)}
            placeholder="NPWP/NIB (opsional)"
            className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-gray-700">Kontak</label>
          <input
            type="text"
            value={profile.contact}
            onChange={(event) => handleChange('contact', event.target.value)}
            placeholder="Nomor telepon atau email"
            className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
          />
        </div>
        <button
          type="submit"
          className="w-full rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Kirim pendaftaran
        </button>
      </form>

      <div className="rounded-xl border border-gray-200 bg-white p-4 text-xs text-gray-600 shadow-xs">
        Pendaftaran mengirim kunci publik dan bukti tanda tangan. Kunci privat tetap disimpan di
        perangkat ini.
      </div>

      {notice && <p className="text-xs font-medium text-emerald-700">{notice}</p>}
      {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
    </div>
  );
}
