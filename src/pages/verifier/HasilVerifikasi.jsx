import { useState } from 'react';
import { getStorage, setStorage, KEYS } from '../../utils/storage';

export default function HasilVerifikasi() {
  const [records, setRecords] = useState(() => getStorage(KEYS.VERIFICATIONS, []));
  const [statusFilter, setStatusFilter] = useState('SEMUA');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  const filtered = records.filter((item) => {
    const matchStatus = statusFilter === 'SEMUA' || item.status === statusFilter;
    const q = search.toLowerCase();
    const matchQuery =
      !q ||
      item.storeName.toLowerCase().includes(q) ||
      item.invoiceNo.toLowerCase().includes(q);
    return matchStatus && matchQuery;
  });

  const handleNoteChange = (id, newNote) => {
    const updated = records.map((r) => (r.id === id ? { ...r, note: newNote } : r));
    setRecords(updated);
    setStorage(KEYS.VERIFICATIONS, updated);
  };

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-gray-900">Hasil Verifikasi</h1>

      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Cari nama toko atau nomor nota..."
        className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
      />

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {['SEMUA', 'VALID', 'TIDAK VALID', 'GANDA', 'KUNCI DICABUT'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
              statusFilter === st
                ? 'bg-slate-900 text-white'
                : 'border border-gray-300 bg-white text-gray-700'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-6 text-center text-xs text-gray-500">
          Tidak ada data hasil verifikasi yang sesuai filter.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => {
            const isExpanded = selectedId === item.id;
            return (
              <div
                key={item.id}
                className="rounded-xl border border-gray-200 bg-white p-3.5 shadow-xs"
              >
                <div
                  onClick={() => setSelectedId(isExpanded ? null : item.id)}
                  className="flex cursor-pointer items-start justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-bold text-gray-900">{item.storeName}</p>
                    <p className="text-xs text-gray-600">
                      {item.invoiceNo} · {item.date}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-gray-900">
                      Rp {Number(item.total || 0).toLocaleString('id-ID')}
                    </p>
                  </div>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                      item.status === 'VALID'
                        ? 'bg-slate-900 text-white'
                        : 'border border-gray-300 bg-gray-100 text-gray-800'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>

                {isExpanded && (
                  <div className="mt-3 space-y-2 border-t border-gray-100 pt-2.5 text-xs">
                    <p className="text-gray-600">
                      <span className="font-medium text-gray-800">Alasan:</span> {item.reason}
                    </p>
                    <p className="text-gray-500">Waktu cek: {item.verifiedAt}</p>
                    {item.items?.length > 0 && (
                      <div className="rounded-lg bg-gray-50 p-2">
                        {item.items.map((it, idx) => (
                          <div key={idx} className="flex justify-between text-[11px] text-gray-700">
                            <span>
                              {it.name} x{it.qty}
                            </span>
                            <span>Rp {(it.qty * it.price).toLocaleString('id-ID')}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div>
                      <label className="block text-[11px] font-medium text-gray-700">
                        Catatan Pemeriksa / SPJ
                      </label>
                      <input
                        type="text"
                        value={item.note || ''}
                        onChange={(e) => handleNoteChange(item.id, e.target.value)}
                        placeholder="Tambahkan catatan (opsional)..."
                        className="mt-1 w-full rounded-lg border border-gray-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}