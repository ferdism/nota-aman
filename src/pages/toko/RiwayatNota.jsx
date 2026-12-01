import { useState } from 'react';
import QRCode from 'qrcode';
import { getStorage } from '../../utils/storage';
import { NOTA_KEYS } from '../../utils/nota';

export default function RiwayatNota() {
  const [notes] = useState(() => getStorage(NOTA_KEYS.NOTES, []));
  const [openInvoice, setOpenInvoice] = useState(null);
  const [qr, setQr] = useState('');
  const [error, setError] = useState('');

  const handleToggle = async (note) => {
    const invoiceNo = note.payload.data.invoiceNo;
    setError('');
    if (openInvoice === invoiceNo) {
      setOpenInvoice(null);
      return;
    }
    try {
      const dataUrl = await QRCode.toDataURL(JSON.stringify(note.payload), {
        width: 320,
        margin: 2,
      });
      setQr(dataUrl);
      setOpenInvoice(invoiceNo);
    } catch {
      setError('Gagal menampilkan QR nota.');
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-gray-900">Riwayat Nota</h1>

      <div className="space-y-2.5">
        {notes.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-white p-4 text-center text-xs text-gray-500 shadow-xs">
            Belum ada nota yang diterbitkan.
          </div>
        ) : (
          notes.map((note) => {
            const { data } = note.payload;
            const open = openInvoice === data.invoiceNo;
            return (
              <div
                key={data.invoiceNo}
                className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-sm font-bold text-gray-900">{data.invoiceNo}</p>
                    <p className="mt-0.5 text-xs text-gray-500">{data.date}</p>
                  </div>
                  <p className="text-sm font-bold text-gray-900">
                    Rp {data.total.toLocaleString('id-ID')}
                  </p>
                </div>
                <p className="text-xs text-gray-600">
                  {data.items.map((item) => `${item.name} x${item.qty}`).join(', ')}
                </p>
                {note.payload.meta?.buyer && (
                  <p className="text-[11px] text-gray-500">Pembeli: {note.payload.meta.buyer}</p>
                )}
                <button
                  type="button"
                  onClick={() => handleToggle(note)}
                  className="w-full rounded-lg border border-gray-300 bg-white py-2 text-xs font-semibold text-gray-800 hover:bg-gray-50"
                >
                  {open ? 'Sembunyikan QR' : 'Tampilkan QR'}
                </button>
                {open && qr && (
                  <img
                    src={qr}
                    alt={`QR nota ${data.invoiceNo}`}
                    className="mx-auto h-44 w-44 rounded-lg border border-gray-200 bg-white p-2"
                  />
                )}
              </div>
            );
          })
        )}
      </div>

      {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
    </div>
  );
}
