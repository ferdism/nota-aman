import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { Camera, Upload, Download, AlertTriangle } from 'lucide-react';
import { verifySignature, sha256Hex } from '../../utils/crypto';
import { getStorage, setStorage, addAuditLog, KEYS } from '../../utils/storage';

export default function ScanVerifikasi() {
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [scanResult, setScanResult] = useState(null);
  const [savedNotice, setSavedNotice] = useState('');

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);

  const evaluateQrText = async (rawText) => {
    setSavedNotice('');
    const verifiedAt = new Date().toLocaleString('id-ID');
    const rawHash = await sha256Hex(rawText);
    const existing = getStorage(KEYS.VERIFICATIONS, []);

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      const isDuplicate = existing.some((item) => item.noteHash === rawHash);
      setScanResult({
        status: isDuplicate ? 'GANDA' : 'TIDAK VALID',
        reason: isDuplicate
          ? 'QR luar sistem ini sudah pernah dicatat sebelumnya'
          : 'QR dari luar sistem (bukan format nota digital terdaftar)',
        raw: rawText,
        noteHash: rawHash,
        verifiedAt,
      });
      return;
    }

    const { data, sig, meta } = parsed || {};
    if (!data || !sig || !data.storeId || !data.invoiceNo) {
      const isDuplicate = existing.some((item) => item.noteHash === rawHash);
      setScanResult({
        status: isDuplicate ? 'GANDA' : 'TIDAK VALID',
        reason: isDuplicate
          ? 'QR luar sistem ini sudah pernah dicatat sebelumnya'
          : 'QR dari luar sistem (struktur data nota atau tanda tangan tidak sesuai)',
        raw: rawText,
        noteHash: rawHash,
        verifiedAt,
      });
      return;
    }

    const directory = getStorage(KEYS.DIRECTORY, { stores: [] });
    const store = directory.stores.find((s) => s.storeId === data.storeId);

    if (!store) {
      setScanResult({
        status: 'TIDAK VALID',
        reason: 'Nota berasal dari toko yang tidak terdaftar di direktori',
        data,
        sig,
        meta,
        raw: rawText,
        storeName: data.storeId,
        verifiedAt,
      });
      return;
    }

    if (store.status === 'Dicabut') {
      setScanResult({
        status: 'KUNCI DICABUT',
        reason: `Toko tidak lagi terpercaya (${store.revokedReason || 'kunci dicabut'})`,
        data,
        sig,
        meta,
        raw: rawText,
        storeName: store.name,
        verifiedAt,
      });
      return;
    }

    const isSigValid = await verifySignature(data, sig, store.publicKeyJwk);
    if (!isSigValid) {
      setScanResult({
        status: 'TIDAK VALID',
        reason: 'Tanda tangan tidak cocok — isi nota telah diubah',
        data,
        sig,
        meta,
        raw: rawText,
        storeName: store.name,
        verifiedAt,
      });
      return;
    }

    const noteHash = await sha256Hex({ data, sig });
    const isDuplicate = existing.some(
      (item) => item.noteHash === noteHash || item.invoiceNo === data.invoiceNo
    );

    if (isDuplicate) {
      setScanResult({
        status: 'GANDA',
        reason: 'Nota ini sudah pernah dicatat sebelumnya',
        data,
        sig,
        meta,
        raw: rawText,
        noteHash,
        storeName: store.name,
        verifiedAt,
      });
      return;
    }

    setScanResult({
      status: 'VALID',
      reason: 'Tanda tangan toko cocok',
      data,
      sig,
      meta,
      raw: rawText,
      noteHash,
      storeName: store.name,
      verifiedAt,
    });
  };

  useEffect(() => {
    if (!cameraActive) return undefined;

    let stream = null;
    let animationId = null;

    const startCamera = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const tick = () => {
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imgData.data, imgData.width, imgData.height);
            if (code && code.data) {
              setCameraActive(false);
              evaluateQrText(code.data);
              return;
            }
          }
          animationId = requestAnimationFrame(tick);
        };
        animationId = requestAnimationFrame(tick);
      } catch {
        setCameraError('Kamera tidak tersedia atau izin ditolak. Gunakan unggah gambar QR.');
        setCameraActive(false);
      }
    };

    startCamera();

    return () => {
      if (animationId) cancelAnimationFrame(animationId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [cameraActive]);

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imgData.data, imgData.width, imgData.height);
        if (code && code.data) {
          evaluateQrText(code.data);
        } else {
          setScanResult({
            status: 'TIDAK VALID',
            reason: 'QR tidak terbaca pada gambar yang diunggah',
            verifiedAt: new Date().toLocaleString('id-ID'),
          });
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRecordNote = async () => {
    if (!scanResult) return;
    const records = getStorage(KEYS.VERIFICATIONS, []);
    const isSystemNote = Boolean(scanResult.data);

    const noteHash =
      scanResult.noteHash ||
      (isSystemNote
        ? await sha256Hex({ data: scanResult.data, sig: scanResult.sig })
        : await sha256Hex(scanResult.raw || ''));

    const today = new Date()
      .toLocaleDateString('id-ID', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
      .replace(/\//g, '-');

    const newRecord = isSystemNote
      ? {
          id: crypto.randomUUID(),
          invoiceNo: scanResult.data.invoiceNo,
          noteHash,
          storeId: scanResult.data.storeId,
          storeName: scanResult.storeName || scanResult.data.storeId,
          date: scanResult.data.date,
          items: scanResult.data.items || [],
          total: scanResult.data.total || 0,
          status: scanResult.status,
          reason: scanResult.reason,
          verifiedAt: scanResult.verifiedAt,
          note: '',
        }
      : {
          id: crypto.randomUUID(),
          invoiceNo: `QR-LUAR-${noteHash.slice(0, 8).toUpperCase()}`,
          noteHash,
          storeId: 'EKSTERNAL',
          storeName: 'QR Luar Sistem',
          date: today,
          items: [],
          total: 0,
          status: scanResult.status,
          reason: scanResult.reason,
          verifiedAt: scanResult.verifiedAt,
          note: scanResult.raw ? `Isi QR: ${scanResult.raw.slice(0, 120)}` : '',
          rawText: scanResult.raw || '',
        };

    setStorage(KEYS.VERIFICATIONS, [newRecord, ...records]);
    await addAuditLog(
      'Verifier Keuangan',
      `Catat hasil verifikasi ${newRecord.invoiceNo} (${newRecord.status})`
    );
    setSavedNotice('Nota berhasil dicatat ke Hasil Verifikasi.');
  };

  // Alat uji cepat untuk mengunduh contoh QR dari luar sistem
  const downloadExternalSampleQr = async () => {
    const externalText = 'https://contoh-toko-luar.id/struk/INV-99812';
    const dataUrl = await QRCode.toDataURL(externalText, { width: 320, margin: 2 });
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = 'contoh-qr-luar-sistem.png';
    link.click();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-gray-900">Scan dan Verifikasi</h1>
        <span className="text-xs font-medium text-gray-500">Siap offline</span>
      </div>

      {/* Area Kamera */}
      <div className="rounded-xl border border-dashed border-gray-300 bg-gray-100 p-4 text-center">
        {cameraActive ? (
          <div className="space-y-2">
            <video ref={videoRef} className="mx-auto max-h-60 w-full rounded-lg object-cover" />
            <canvas ref={canvasRef} className="hidden" />
            <button
              type="button"
              onClick={() => setCameraActive(false)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700"
            >
              Hentikan Kamera
            </button>
          </div>
        ) : (
          <div className="py-6">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl border-2 border-gray-800">
              <Camera className="h-6 w-6 text-gray-800" />
            </div>
            <p className="mt-3 text-xs text-gray-600">Arahkan kamera ke QR nota</p>
            <button
              type="button"
              onClick={() => {
                setCameraError('');
                setCameraActive(true);
              }}
              className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
            >
              Aktifkan Kamera
            </button>
          </div>
        )}
        {cameraError && (
          <p className="mt-2 flex items-center justify-center gap-1 text-xs text-rose-600">
            <AlertTriangle className="h-3.5 w-3.5" /> {cameraError}
          </p>
        )}
      </div>

      {/* Tombol Unggah Gambar QR */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        className="hidden"
      />
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white py-3 text-sm font-medium text-gray-900 hover:bg-gray-50"
      >
        <Upload className="h-4 w-4" />
        Atau unggah gambar QR
      </button>

      {/* Kartu Hasil Verifikasi */}
      {scanResult && (
        <div className="rounded-xl border border-gray-300 bg-white p-4 shadow-xs">
          <span
            className={`inline-block rounded-md px-2.5 py-1 text-xs font-bold tracking-wide ${
              scanResult.status === 'VALID'
                ? 'bg-slate-900 text-white'
                : 'border border-gray-800 bg-gray-100 text-gray-900'
            }`}
          >
            {scanResult.status}
          </span>

          {scanResult.data ? (
            <div className="mt-2.5 space-y-0.5">
              <p className="text-sm font-bold text-gray-900">
                {scanResult.storeName} · {scanResult.data.invoiceNo}
              </p>
              <p className="text-xs text-gray-700">
                {scanResult.data.date} · {(scanResult.data.items || []).length} item · Rp{' '}
                {Number(scanResult.data.total || 0).toLocaleString('id-ID')}
              </p>
            </div>
          ) : (
            scanResult.raw && (
              <div className="mt-2.5 rounded-lg bg-gray-50 p-2.5">
                <p className="text-xs font-bold text-gray-900">QR Luar Sistem</p>
                <p className="mt-0.5 break-all font-mono text-[11px] text-gray-600">
                  {scanResult.raw.length > 120
                    ? `${scanResult.raw.slice(0, 120)}...`
                    : scanResult.raw}
                </p>
              </div>
            )
          )}

          <p className="mt-1.5 text-xs text-gray-600">{scanResult.reason}</p>

          {savedNotice && <p className="mt-2 text-xs font-medium text-emerald-700">{savedNotice}</p>}

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleRecordNote}
              disabled={!scanResult.raw && !scanResult.data || Boolean(savedNotice)}
              className="rounded-lg bg-slate-900 py-2.5 text-xs font-semibold text-white disabled:opacity-40"
            >
              Catat nota
            </button>
            <button
              type="button"
              onClick={() => {
                setScanResult(null);
                setSavedNotice('');
              }}
              className="rounded-lg border border-gray-300 bg-white py-2.5 text-xs font-semibold text-gray-800"
            >
              Scan berikutnya
            </button>
          </div>
        </div>
      )}

      {/* Panduan 4 Status */}
      <div className="space-y-2 pt-1">
        <p className="text-xs font-medium text-gray-500">Status lain yang bisa muncul</p>
        <div className="rounded-lg border border-gray-800 bg-white px-3 py-2 text-xs">
          <span className="font-bold">TIDAK VALID:</span> nota diubah atau QR berasal dari luar sistem
        </div>
        <div className="rounded-lg border border-dashed border-gray-500 bg-white px-3 py-2 text-xs">
          <span className="font-bold">GANDA:</span> nota atau QR ini sudah pernah dicatat
        </div>
        <div className="rounded-lg border border-dotted border-gray-500 bg-white px-3 py-2 text-xs">
          <span className="font-bold">KUNCI DICABUT:</span> toko tidak lagi terpercaya
        </div>
      </div>

      {/* Alat Bantu Pengujian QR Luar Sistem */}
      <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
        <p className="text-[11px] font-semibold text-gray-600">
          Alat Uji Cepat (Simulasi QR Eksternal):
        </p>
        <button
          type="button"
          onClick={downloadExternalSampleQr}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-white py-1.5 text-[11px] font-medium text-gray-800 hover:bg-gray-100"
        >
          <Download className="h-3.5 w-3.5" /> Unduh Contoh QR Luar Sistem
        </button>
      </div>
    </div>
  );
}