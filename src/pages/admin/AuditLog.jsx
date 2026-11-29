import { useEffect, useState } from 'react';
import { sha256Hex, computeMerkleRoot } from '../../utils/crypto';
import { getStorage, KEYS } from '../../utils/storage';

async function validateHashChain(logs) {
  for (let i = logs.length - 1; i >= 0; i -= 1) {
    const expectedPrev = i === logs.length - 1 ? '0'.repeat(64) : logs[i + 1].hash;
    if (logs[i].prevHash !== expectedPrev) return false;
    const recomputed = await sha256Hex({
      timestamp: logs[i].timestamp,
      actor: logs[i].actor,
      action: logs[i].action,
      prevHash: logs[i].prevHash,
    });
    if (recomputed !== logs[i].hash) return false;
  }
  return true;
}

export default function AuditLog() {
  const [logs, setLogs] = useState(() => getStorage(KEYS.AUDIT_LOGS, []));
  const [chainValid, setChainValid] = useState(true);
  const [merkleRoot, setMerkleRoot] = useState('');
  const [checkStatus, setCheckStatus] = useState('');

  const [actorFilter, setActorFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  useEffect(() => {
    let active = true;
    const evaluateIntegrity = async () => {
      const ok = await validateHashChain(logs);
      const verifications = getStorage(KEYS.VERIFICATIONS, []);
      const hashes =
        verifications.length > 0
          ? verifications.map((v) => v.noteHash)
          : logs.map((l) => l.hash);
      const root = await computeMerkleRoot(hashes);
      if (active) {
        setChainValid(ok);
        setMerkleRoot(root);
      }
    };
    evaluateIntegrity();
    return () => {
      active = false;
    };
  }, [logs]);

  const handleRecheckChain = async () => {
    const latestLogs = getStorage(KEYS.AUDIT_LOGS, []);
    setLogs(latestLogs);
    const ok = await validateHashChain(latestLogs);
    setChainValid(ok);
    setCheckStatus(
      ok
        ? `Verifikasi selesai: seluruh ${latestLogs.length} entri hash-chain utuh.`
        : 'Peringatan: ditemukan entri log yang tidak cocok dengan hash sebelumnya!'
    );
  };

  const shortHash = (h) => (h ? `${h.slice(0, 6)}...${h.slice(-4)}` : '-');

  const filteredLogs = logs.filter((entry) => {
    const matchActor =
      !actorFilter || entry.actor.toLowerCase().includes(actorFilter.toLowerCase());
    const matchAction =
      !actionFilter || entry.action.toLowerCase().includes(actionFilter.toLowerCase());
    const matchDate = !dateFilter || entry.timestamp.includes(dateFilter);
    return matchActor && matchAction && matchDate;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-gray-900">Audit Log</h1>
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={actorFilter}
            onChange={(e) => setActorFilter(e.target.value)}
            placeholder="Filter aktor"
            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-slate-900"
          />
          <input
            type="text"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            placeholder="Filter aksi"
            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-slate-900"
          />
          <input
            type="text"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            placeholder="Tanggal (dd-mm-yyyy)"
            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs outline-none focus:border-slate-900"
          />
        </div>
      </div>

      {/* 3 Kartu Ringkasan Integritas */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-amber-300 bg-amber-50/60 p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-gray-800">Integritas hash-chain</p>
            <span className="rounded bg-amber-800 px-1.5 py-0.5 text-[10px] font-bold text-white">
              CHAIN
            </span>
          </div>
          <p className="mt-1.5 text-base font-bold text-gray-900">
            {chainValid ? 'Utuh' : 'Rusak'} · {logs.length} entri
          </p>
          <p className="mt-1 text-[11px] text-gray-600">
            Setiap entri memuat hash entri sebelumnya.
          </p>
        </div>

        <div className="rounded-xl border border-amber-300 bg-amber-50/60 p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-gray-800">Merkle root nota hari ini</p>
            <div className="flex gap-1">
              <span className="rounded bg-amber-800 px-1.5 py-0.5 text-[10px] font-bold text-white">
                CHAIN
              </span>
              <span className="rounded bg-amber-800 px-1.5 py-0.5 text-[10px] font-bold text-white">
                SIGN
              </span>
            </div>
          </div>
          <p className="mt-1.5 font-mono text-sm font-bold text-gray-900">
            {shortHash(merkleRoot)}
          </p>
          <p className="mt-1 text-[11px] text-gray-600">
            Ditandatangani admin tiap hari. Nota disisipkan atau dihapus akan terdeteksi.
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-gray-200 bg-white p-4">
          <button
            type="button"
            onClick={handleRecheckChain}
            className="w-full rounded-lg border border-gray-300 bg-white py-2 text-xs font-semibold text-gray-900 hover:bg-gray-50"
          >
            Periksa ulang seluruh rantai
          </button>
          <p className="mt-2 text-[11px] text-gray-500">
            {checkStatus || 'Menjalankan HASH ulang pada semua entri.'}
          </p>
        </div>
      </div>

      {/* Tabel Log */}
      <div className="rounded-xl border border-gray-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-gray-200 bg-gray-50 text-gray-700">
              <tr>
                <th className="px-4 py-3 font-semibold">Waktu</th>
                <th className="px-4 py-3 font-semibold">Aktor</th>
                <th className="px-4 py-3 font-semibold">Aksi</th>
                <th className="px-4 py-3 font-semibold">
                  Hash entri{' '}
                  <span className="ml-1 rounded bg-amber-800 px-1.5 py-0.5 text-[9px] text-white">
                    HASH
                  </span>
                </th>
                <th className="px-4 py-3 font-semibold">
                  Hash sebelumnya{' '}
                  <span className="ml-1 rounded bg-amber-800 px-1.5 py-0.5 text-[9px] text-white">
                    CHAIN
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredLogs.map((entry) => (
                <tr key={entry.id}>
                  <td className="px-4 py-3 text-gray-600">{entry.timestamp}</td>
                  <td className="px-4 py-3 font-medium text-gray-900">{entry.actor}</td>
                  <td className="px-4 py-3 text-gray-800">{entry.action}</td>
                  <td className="px-4 py-3 font-mono text-gray-700">{shortHash(entry.hash)}</td>
                  <td className="px-4 py-3 font-mono text-gray-500">{shortHash(entry.prevHash)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}