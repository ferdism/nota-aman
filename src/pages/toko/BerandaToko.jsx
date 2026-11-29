export default function BerandaToko({ onNavigate }) {
  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-gray-900">Beranda Toko</h1>
      <div className="rounded-xl border border-dashed border-gray-300 bg-white p-4 text-xs text-gray-600 space-y-2">
        <p className="font-semibold text-gray-900">[Bagian Praya — Beranda Toko]</p>
        <p>Tampilkan status kunci aktif, ringkasan nota hari ini, dan tombol cepat Buat Nota.</p>
        <button
          type="button"
          onClick={() => onNavigate('buat')}
          className="rounded-lg bg-slate-900 px-3 py-2 font-semibold text-white"
        >
          Ke Buat Nota
        </button>
      </div>
    </div>
  );
}