# Panduan Kerja Lanjutan — Modul Toko & Direktori Kunci (Praya)

## 1. Cara Menjalankan Proyek
1. Jalankan `npm install`
2. Jalankan `npm run dev`
3. Pilih tab peran **Toko (Praya)** atau **Admin -> Direktori Kunci** pada bilah atas.

## 2. Batas File (Agar Tidak Konflik Saat Digabung)
- **File yang dikerjakan Praya:**
  - `src/pages/toko/BerandaToko.jsx`
  - `src/pages/toko/BuatNota.jsx`
  - `src/pages/toko/RiwayatNota.jsx`
  - `src/pages/toko/KunciSaya.jsx`
  - `src/pages/toko/ProfilToko.jsx`
  - `src/pages/admin/DirektoriKunci.jsx`
- **Jangan ubah file berikut:** `src/App.jsx`, `src/utils/crypto.js`, `src/pages/verifier/*`, `src/pages/admin/KunciDicabut.jsx`, `src/pages/admin/AuditLog.jsx`, `src/pages/admin/UjiKeamanan.jsx`.

## 3. Fungsi Kriptografi yang Sudah Tersedia (`src/utils/crypto.js`)
Gunakan fungsi ini agar tanda tangan cocok dengan Verifier:
- `generateKeyPairJwk()` -> menghasilkan `{ publicKeyJwk, privateKeyJwk, fingerprint }` (ECDSA P-256).
- `signData(payload, privateKeyJwk)` -> menghasilkan string tanda tangan Base64URL (SHA-256).
- `verifySignature(payload, signature, publicKeyJwk)` -> mengembalikan `true` / `false`.

## 4. Kontrak Format JSON QR Nota (Wajib Identik)
String JSON yang dimasukkan ke dalam QR Code **harus** mengikuti struktur berikut agar terbaca oleh `ScanVerifikasi.jsx`:

```json
{
  "data": {
    "v": 1,
    "storeId": "TOKO-001",
    "invoiceNo": "NB-2026-000188",
    "date": "29-11-2026",
    "items": [
      { "name": "Kertas HVS A4", "qty": 1, "price": 55000 }
    ],
    "total": 55000
  },
  "sig": "<hasil_signData(data, privateKeyJwk)>",
  "meta": {
    "buyer": "Opsional (tidak ikut ditandatangani)",
    "note": "Opsional (tidak ikut ditandatangani)"
  }
}