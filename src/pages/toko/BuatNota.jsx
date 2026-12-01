import { useState } from 'react';
import QRCode from 'qrcode';
import { createInvoice, getProfile, getSigningKey, todayId } from '../../utils/nota';

const emptyItem = () => ({ name: '', qty: 1, price: '' });

export default function BuatNota() {
  const [profile] = useState(() => getProfile());
  const [form, setForm] = useState(() => ({
    buyer: '',
    note: '',
    date: todayId(),
    items: [emptyItem()],
  }));
  const [result, setResult] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const signingKey = getSigningKey();
  const total = form.items.reduce(
    (sum, item) => sum + (Number(item.qty) || 0) * (Number(item.price) || 0),
    0
  );

  const handleField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleItem = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    }));
  };

  const handleAddItem = () => {
    setForm((prev) =>
      prev.items.length >= 10 ? prev : { ...prev, items: [...prev.items, emptyItem()] }
    );
  };

  const handleRemoveItem = (index) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    setError('');
    setResult(null);
    try {
      const payload = await createInvoice({
        storeId: profile?.storeId || '',
        buyer: form.buyer,
        note: form.note,
        date: form.date,
        items: form.items,
      });
      const qr = await QRCode.toDataURL(JSON.stringify(payload), { width: 320, margin: 2 });
      setResult({ payload, qr });
      setNotice('Nota berhasil ditandatangani dan siap dipakai.');
    } catch (err) {
      setError(err.message || 'Gagal membuat nota. Periksa kembali isi nota.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = () => {
    if (!result) return;
    const link = document.createElement('a');
    link.href = result.qr;
    link.download = `${result.payload.data.invoiceNo}.png`;
    link.click();
  };

  const handleShare = async () => {
    if (!result) return;
    const { invoiceNo, total: amount } = result.payload.data;
    const text = `Nota ${invoiceNo} · total Rp ${amount.toLocaleString('id-ID')}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Nota Aman', text });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(JSON.stringify(result.payload));
        setNotice('Payload QR disalin ke clipboard.');
      } else {
        setNotice('Bagikan tidak tersedia di perangkat ini.');
      }
    } catch {
      setNotice('Bagikan dibatalkan.');
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-gray-900">Buat Nota</h1>

      {!signingKey && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-800">
          Kunci penandatangan belum tersedia. Buat kunci di menu Kunci dan tunggu persetujuan admin.
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs space-y-3 print:hidden"
      >
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-gray-700">Tanggal</label>
            <input
              type="text"
              value={form.date}
              onChange={(event) => handleField('date', event.target.value)}
              placeholder="dd-mm-yyyy"
              required
              className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-slate-900"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-gray-700">Pembeli (opsional)</label>
            <input
              type="text"
              value={form.buyer}
              onChange={(event) => handleField('buyer', event.target.value)}
              placeholder="Nama pembeli"
              className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-slate-900"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-900">Item Nota</h2>
            <button
              type="button"
              onClick={handleAddItem}
              disabled={form.items.length >= 10}
              className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-50 disabled:opacity-40"
            >
              + Tambah item
            </button>
          </div>
          {form.items.map((item, index) => (
            <div key={index} className="rounded-lg border border-gray-200 bg-gray-50 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-gray-700">Item {index + 1}</p>
                <button
                  type="button"
                  onClick={() => handleRemoveItem(index)}
                  disabled={form.items.length === 1}
                  className="text-[11px] font-semibold text-rose-600 disabled:opacity-40"
                >
                  Hapus
                </button>
              </div>
              <input
                type="text"
                value={item.name}
                onChange={(event) => handleItem(index, 'name', event.target.value)}
                placeholder="Nama barang"
                required
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={item.qty}
                  onChange={(event) => handleItem(index, 'qty', event.target.value)}
                  placeholder="Jumlah"
                  required
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900"
                />
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={item.price}
                  onChange={(event) => handleItem(index, 'price', event.target.value)}
                  placeholder="Harga satuan"
                  required
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900"
                />
              </div>
            </div>
          ))}
        </div>

        <div>
          <label className="block text-[11px] font-medium text-gray-700">Catatan (opsional)</label>
          <input
            type="text"
            value={form.note}
            onChange={(event) => handleField('note', event.target.value)}
            placeholder="Tambahkan catatan..."
            className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
          />
        </div>

        <div className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2.5">
          <span className="text-xs font-medium text-gray-700">Total</span>
          <span className="text-sm font-bold text-gray-900">
            Rp {total.toLocaleString('id-ID')}
          </span>
        </div>

        <button
          type="submit"
          disabled={busy || !signingKey}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
        >
          Buat nota dan QR
        </button>
      </form>

      {result && (
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-900">Nota siap dipakai</h2>
            <span className="rounded-full border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700">
              Offline siap
            </span>
          </div>
          <img
            src={result.qr}
            alt="QR nota digital"
            className="mx-auto h-48 w-48 rounded-lg border border-gray-200 bg-white p-2"
          />
          <div className="text-center text-xs text-gray-600">
            <p className="font-mono font-bold text-gray-900">{result.payload.data.invoiceNo}</p>
            <p>Rp {result.payload.data.total.toLocaleString('id-ID')}</p>
          </div>
          <div className="grid grid-cols-3 gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-lg border border-gray-300 bg-white py-2.5 text-xs font-semibold text-gray-800 hover:bg-gray-50"
            >
              Cetak
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="rounded-lg border border-gray-300 bg-white py-2.5 text-xs font-semibold text-gray-800 hover:bg-gray-50"
            >
              Simpan gambar
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="rounded-lg border border-gray-300 bg-white py-2.5 text-xs font-semibold text-gray-800 hover:bg-gray-50"
            >
              Bagikan
            </button>
          </div>
        </div>
      )}

      {notice && <p className="text-xs font-medium text-emerald-700">{notice}</p>}
      {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
    </div>
  );
}
