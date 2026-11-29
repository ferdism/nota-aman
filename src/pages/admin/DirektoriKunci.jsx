import { useState } from 'react';
import { getStorage, KEYS } from '../../utils/storage';

export default function DirektoriKunci() {
  const [directory] = useState(() => getStorage(KEYS.DIRECTORY, { version: 1, stores: [] }));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-900">Direktori Kunci</h1>
        <span className="text-xs text-gray-500">Versi terbit: {directory.version}</span>
      </div>
      <div className="rounded-xl border border-dashed border-gray-300 bg-white p-5 text-xs text-gray-600 space-y-2">
        <p className="font-bold text-gray-900">[Bagian Praya — Pendaftaran Toko & Terbitkan Direktori]</p>
        <p>
          Gunakan fungsi <code className="rounded bg-gray-100 px-1">signData()</code> dari{' '}
          <code className="rounded bg-gray-100 px-1">src/utils/crypto.js</code> dan key{' '}
          <code className="rounded bg-gray-100 px-1">KEYS.DIRECTORY</code> di{' '}
          <code className="rounded bg-gray-100 px-1">src/utils/storage.js</code> saat menyetujui
          toko baru dan menerbitkan versi direktori berikutnya.
        </p>
      </div>
    </div>
  );
}