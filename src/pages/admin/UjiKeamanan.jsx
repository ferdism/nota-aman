import { useState } from 'react';
import { signData, verifySignature, sha256Hex } from '../../utils/crypto';
import { getStorage, addAuditLog, KEYS } from '../../utils/storage';

const SCENARIO_LIST = [
  {
    id: 'nominal',
    label: 'Ubah nominal',
    desc: 'Total diubah setelah ditandatangani',
  },
  {
    id: 'tanggal',
    label: 'Ubah tanggal',
    desc: 'Tanggal digeser, tanda tangan tetap',
  },
  {
    id: 'salin',
    label: 'Salin QR ke nota lain',
    desc: 'QR asli dipasang pada data berbeda',
  },
  {
    id: 'replay',
    label: 'Replay / nota ganda',
    desc: 'Nota asli diajukan dua kali',
  },
];

export default function UjiKeamanan() {
  const [selected, setSelected] = useState({
    nominal: true,
    tanggal: true,
    salin: true,
    replay: true,
  });
  const [trials, setTrials] = useState(1000);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState(null);
  const [metrics, setMetrics] = useState({
    avgQrBytes: 0,
    avgVerifyMs: 0,
    avgSignMs: 0,
  });

  const toggleScenario = (id) => {
    setSelected((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleRunTest = async () => {
    const count = Math.max(1, Math.min(5000, Number(trials) || 1000));
    const directory = getStorage(KEYS.DIRECTORY, null);
    const activeStore = directory?.stores?.find((s) => s.status === 'Aktif');
    const privKey = directory?.demoStorePrivateKey;
    const pubKey = activeStore?.publicKeyJwk;

    if (!privKey || !pubKey) return;

    setRunning(true);
    // Beri jeda 1 frame agar status tombol ter-render sebelum loop berjalan
    await new Promise((r) => setTimeout(r, 30));

    const encoder = new TextEncoder();
    const rows = [];
    let totalQrBytes = 0;
    let totalSignTime = 0;
    let totalVerifyTime = 0;
    let totalOps = 0;

    for (const sc of SCENARIO_LIST) {
      if (!selected[sc.id]) {
        rows.push({
          id: sc.id,
          label: sc.label,
          trials: 0,
          rejected: 0,
          accepted: 0,
          skipped: true,
        });
        continue;
      }

      let rejected = 0;
      let accepted = 0;
      const recordedHashes = new Set();

      for (let i = 0; i < count; i += 1) {
        const baseData = {
          v: 1,
          storeId: activeStore.storeId,
          invoiceNo: `NB-UJI-${sc.id.toUpperCase()}-${i}`,
          date: '29-11-2026',
          items: [{ name: 'Produk Uji', qty: 1, price: 50000 }],
          total: 50000,
        };

        const tSign0 = performance.now();
        const sig = await signData(baseData, privKey);
        const tSign1 = performance.now();
        totalSignTime += tSign1 - tSign0;

        const qrBytes = encoder.encode(JSON.stringify({ data: baseData, sig })).length;
        totalQrBytes += qrBytes;

        let isAccepted = false;
        const tVer0 = performance.now();

        if (sc.id === 'nominal') {
          const modified = { ...baseData, total: 500000 };
          isAccepted = await verifySignature(modified, sig, pubKey);
        } else if (sc.id === 'tanggal') {
          const modified = { ...baseData, date: '01-12-2026' };
          isAccepted = await verifySignature(modified, sig, pubKey);
        } else if (sc.id === 'salin') {
          const otherReceipt = {
            ...baseData,
            invoiceNo: `NB-LAIN-${i}`,
            items: [{ name: 'Barang Palsu', qty: 2, price: 25000 }],
          };
          isAccepted = await verifySignature(otherReceipt, sig, pubKey);
        } else if (sc.id === 'replay') {
          // Pencatatan sah pertama kali
          const firstHash = await sha256Hex({ data: baseData, sig });
          recordedHashes.add(firstHash);

          // Percobaan pengajuan ulang (replay)
          const sigValid = await verifySignature(baseData, sig, pubKey);
          const replayHash = await sha256Hex({ data: baseData, sig });
          const isDuplicate = recordedHashes.has(replayHash);
          isAccepted = sigValid && !isDuplicate;
        }

        const tVer1 = performance.now();
        totalVerifyTime += tVer1 - tVer0;
        totalOps += 1;

        if (isAccepted) accepted += 1;
        else rejected += 1;
      }

      rows.push({
        id: sc.id,
        label: sc.label,
        trials: count,
        rejected,
        accepted,
        skipped: false,
      });
    }

    setResults(rows);
    setMetrics({
      avgQrBytes: totalOps > 0 ? Math.round(totalQrBytes / totalOps) : 0,
      avgVerifyMs: totalOps > 0 ? Number((totalVerifyTime / totalOps).toFixed(2)) : 0,
      avgSignMs: totalOps > 0 ? Number((totalSignTime / totalOps).toFixed(2)) : 0,
    });
    setRunning(false);
    await addAuditLog('Admin', `Jalankan pengujian keamanan (${count} percobaan/skenario)`);
  };

  const handleExportCsv = () => {
    if (!results) return;
    const lines = [
      ['Skenario', 'Percobaan', 'Ditolak', 'Diterima'].join(','),
      ...results
        .filter((r) => !r.skipped)
        .map((r) => [`"${r.label}"`, r.trials, r.rejected, r.accepted].join(',')),
      '',
      ['Ukuran QR rata-rata (byte)', metrics.avgQrBytes].join(','),
      ['Waktu verifikasi rata-rata (ms)', metrics.avgVerifyMs].join(','),
      ['Waktu tanda tangan rata-rata (ms)', metrics.avgSignMs].join(','),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'hasil-pengujian-keamanan.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-gray-900">Pengujian Keamanan</h1>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Panel Kiri: Skenario Serangan */}
        <div className="rounded-xl border border-amber-300 bg-amber-50/50 p-5 lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-900">Skenario serangan</h2>
            <div className="flex gap-1">
              <span className="rounded bg-amber-800 px-1.5 py-0.5 text-[10px] font-bold text-white">
                SIGN
              </span>
              <span className="rounded bg-amber-800 px-1.5 py-0.5 text-[10px] font-bold text-white">
                VERIFY
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {SCENARIO_LIST.map((sc) => (
              <label key={sc.id} className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={selected[sc.id]}
                  onChange={() => toggleScenario(sc.id)}
                  className="mt-1 h-4 w-4 rounded border-gray-300 accent-blue-600"
                />
                <div>
                  <p className="text-xs font-semibold text-gray-900">{sc.label}</p>
                  <p className="text-[11px] text-gray-600">{sc.desc}</p>
                </div>
              </label>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700">
              Jumlah percobaan per skenario
            </label>
            <input
              type="number"
              min={1}
              max={5000}
              value={trials}
              onChange={(e) => setTrials(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900"
            />
          </div>

          <button
            type="button"
            onClick={handleRunTest}
            disabled={running}
            className="w-full rounded-lg bg-slate-900 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {running ? 'Menjalankan pengujian...' : 'Jalankan pengujian'}
          </button>

          <p className="text-[11px] leading-relaxed text-gray-600">
            Setiap percobaan: buat nota asli (SIGN), ubah sebagian, lalu VERIFY. Harapan: semua
            ditolak.
          </p>
        </div>

        {/* Panel Kanan: Tabel Hasil & Metrik */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-xl border border-gray-200 bg-white overflow-hidden shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-gray-200 bg-gray-50 text-gray-700">
                <tr>
                  <th className="px-4 py-3 font-semibold">Skenario</th>
                  <th className="px-4 py-3 font-semibold">Percobaan</th>
                  <th className="px-4 py-3 font-semibold">Ditolak</th>
                  <th className="px-4 py-3 font-semibold">Diterima</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {SCENARIO_LIST.map((sc) => {
                  const row = results?.find((r) => r.id === sc.id);
                  return (
                    <tr key={sc.id}>
                      <td className="px-4 py-3 font-medium text-gray-900">{sc.label}</td>
                      <td className="px-4 py-3 text-gray-700">
                        {!row || row.skipped ? '[HASIL]' : row.trials}
                      </td>
                      <td className="px-4 py-3 font-semibold text-emerald-700">
                        {!row || row.skipped ? '[HASIL]' : row.rejected}
                      </td>
                      <td className="px-4 py-3 font-semibold text-rose-600">
                        {!row || row.skipped ? '[HASIL]' : row.accepted}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-gray-200 bg-white p-4">
              <p className="text-[11px] text-gray-500">Ukuran QR rata-rata</p>
              <p className="mt-1 text-xl font-bold text-gray-900">
                {results ? `${metrics.avgQrBytes} byte` : '-'}
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-4">
              <p className="text-[11px] text-gray-500">Waktu verifikasi rata-rata</p>
              <p className="mt-1 text-xl font-bold text-gray-900">
                {results ? `${metrics.avgVerifyMs} ms` : '-'}
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 bg-white p-4">
              <p className="text-[11px] text-gray-500">Waktu tanda tangan</p>
              <p className="mt-1 text-xl font-bold text-gray-900">
                {results ? `${metrics.avgSignMs} ms` : '-'}
              </p>
            </div>
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!results}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-50 disabled:opacity-40"
            >
              Ekspor CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              disabled={!results}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-900 hover:bg-gray-50 disabled:opacity-40"
            >
              Ekspor PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}