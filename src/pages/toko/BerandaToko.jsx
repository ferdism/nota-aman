import { useState } from 'react';
import { getStorage } from '../../utils/storage';
import {
  NOTA_KEYS,
  getProfile,
  syncKeyStatuses,
  todayId,
} from '../../utils/nota';

export default function BerandaToko({ onNavigate }) {
  const [profile] = useState(() => getProfile());
  const [keys] = useState(() => syncKeyStatuses());
  const [notes] = useState(() => getStorage(NOTA_KEYS.NOTES, []));

  const activeKey = keys.find((key) => key.status === 'Aktif (terbit)');
  const notesToday = notes.filter((note) => note.createdDate === todayId()).length;

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-gray-900">Beranda Toko</h1>

      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs text-gray-500">Toko</p>
            <p className="mt-0.5 text-sm font-bold text-gray-900">
              {profile?.name || 'Belum ada profil toko'}
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700">
            Offline siap
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-gray-50 p-3">
            <p className="text-[11px] text-gray-500">Status kunci</p>
            <p className="mt-1 text-sm font-bold text-gray-900">
              {activeKey ? 'Aktif' : 'Belum terdaftar'}
            </p>
            {activeKey && (
              <p className="mt-1 break-all font-mono text-[10px] text-gray-600">
                {activeKey.fingerprint}
              </p>
            )}
          </div>
          <div className="rounded-lg bg-gray-50 p-3">
            <p className="text-[11px] text-gray-500">Nota hari ini</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">{notesToday}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('buat')}
          className="w-full rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Ke Buat Nota
        </button>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4 text-xs text-gray-600 shadow-xs space-y-1">
        <p className="font-semibold text-gray-900">Alur singkat</p>
        <p>1. Buat kunci di menu Kunci.</p>
        <p>2. Lengkapi Profil Toko dan tunggu persetujuan admin.</p>
        <p>3. Buat nota, lalu bagikan QR-nya ke pihak keuangan.</p>
      </div>
    </div>
  );
}
