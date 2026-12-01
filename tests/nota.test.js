import assert from 'node:assert/strict';
import test from 'node:test';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {
  generateKeyPairJwk,
  getKeyFingerprint,
  signData,
  verifySignature,
} from '../src/utils/crypto.js';
import { getStorage, setStorage, initSeedData, KEYS } from '../src/utils/storage.js';
import {
  NOTA_KEYS,
  checkRegistration,
  createInvoice,
  isDirectoryVerified,
  nextInvoiceNo,
  publishDirectory,
  savePendingRegistration,
} from '../src/utils/nota.js';

const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => (storage.has(key) ? storage.get(key) : null),
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: (key) => storage.delete(key),
  clear: () => storage.clear(),
};

function reset() {
  storage.clear();
}

function directoryWith(keys, storeId = 'TOKO-030') {
  return {
    version: 1,
    updatedAt: '01-12-2026',
    stores: [
      {
        storeId,
        name: 'Toko Uji',
        status: 'Aktif',
        publicKeyJwk: keys.publicKeyJwk,
        fingerprint: keys.fingerprint,
        registeredAt: '01-12-2026',
      },
    ],
  };
}

test('kunci P-256 menghasilkan tanda tangan yang cocok dan menolak perubahan', async () => {
  reset();
  const keys = await generateKeyPairJwk();
  assert.equal(keys.publicKeyJwk.crv, 'P-256');
  assert.equal(await getKeyFingerprint(keys.publicKeyJwk), keys.fingerprint);

  const data = {
    v: 1,
    storeId: 'TOKO-030',
    invoiceNo: 'NB-2026-000188',
    date: '01-12-2026',
    items: [{ name: 'Kertas HVS A4', qty: 2, price: 55000 }],
    total: 110000,
  };
  const sig = await signData(data, keys.privateKeyJwk);

  assert.equal(await verifySignature(data, sig, keys.publicKeyJwk), true);
  assert.equal(await verifySignature({ ...data, total: 999999 }, sig, keys.publicKeyJwk), false);
  assert.equal(await verifySignature({ ...data, date: '02-12-2026' }, sig, keys.publicKeyJwk), false);
  assert.equal(
    await verifySignature(
      { ...data, items: [{ name: 'Kertas HVS A4', qty: 3, price: 55000 }] },
      sig,
      keys.publicKeyJwk
    ),
    false
  );
});

test('nota toko mengikuti kontrak QR dan meta tidak ikut ditandatangani', async () => {
  reset();
  const keys = await generateKeyPairJwk();
  setStorage(KEYS.DIRECTORY, directoryWith(keys));
  setStorage(NOTA_KEYS.PROFILE, { storeId: 'TOKO-030', name: 'Toko Uji' });
  setStorage(NOTA_KEYS.STORE_KEYS, [
    {
      keyId: 'KUNCI-001',
      publicKeyJwk: keys.publicKeyJwk,
      privateKeyJwk: keys.privateKeyJwk,
      fingerprint: keys.fingerprint,
      status: 'Aktif (terbit)',
      createdAt: '01-12-2026',
    },
  ]);

  const payload = await createInvoice({
    storeId: 'TOKO-030',
    buyer: 'Bendahara Sekolah',
    note: 'ATK Rapat',
    date: '01-12-2026',
    items: [{ name: 'Kertas HVS A4', qty: '2', price: '500' }],
  });

  assert.deepEqual(Object.keys(payload).sort(), ['data', 'meta', 'sig']);
  assert.deepEqual(Object.keys(payload.data).sort(), [
    'date',
    'invoiceNo',
    'items',
    'storeId',
    'total',
    'v',
  ]);
  assert.equal(payload.data.total, 1000);
  assert.match(payload.data.invoiceNo, /^NB-\d{4}-\d{6}$/);
  assert.equal(await verifySignature(payload.data, payload.sig, keys.publicKeyJwk), true);

  payload.meta.buyer = 'Diubah';
  assert.equal(await verifySignature(payload.data, payload.sig, keys.publicKeyJwk), true);
  assert.equal(getStorage(NOTA_KEYS.NOTES, []).length, 1);
});

test('nomor nota berurutan dan aman dari pemakaian ulang', () => {
  reset();
  const now = new Date(2026, 0, 1);
  assert.equal(nextInvoiceNo('TOKO-031', now), 'NB-2026-000001');
  assert.equal(nextInvoiceNo('TOKO-031', now), 'NB-2026-000002');
  assert.equal(nextInvoiceNo('TOKO-001', now), 'NB-2026-000188');
});

test('direktori administrasi ditandatangani dan terverifikasi', async () => {
  reset();
  const admin = await generateKeyPairJwk();
  setStorage(KEYS.ADMIN_KEY, admin);
  const storeKeys = await generateKeyPairJwk();
  const stores = [
    {
      storeId: 'TOKO-032',
      name: 'Toko Uji',
      status: 'Aktif',
      publicKeyJwk: storeKeys.publicKeyJwk,
      fingerprint: storeKeys.fingerprint,
      registeredAt: '01-12-2026',
    },
  ];

  const directory = await publishDirectory(stores, 'Terbitkan direktori uji');
  assert.equal(directory.version, 2);
  assert.equal(directory.stores[0].privateKeyJwk, undefined);
  assert.equal(await isDirectoryVerified(directory), true);

  const tampered = {
    ...directory,
    stores: [...directory.stores, { ...directory.stores[0], status: 'Dicabut' }],
  };
  assert.equal(await isDirectoryVerified(tampered), false);
});

test('pemeriksaan kunci pendaftaran bersifat kriptografis', async () => {
  reset();
  const keys = await generateKeyPairJwk();
  const registration = await savePendingRegistration(
    {
      storeId: 'TOKO-033',
      name: 'Toko Uji',
      address: 'Jl. Uji',
      npwp: '-',
      contact: '0812',
    },
    {
      publicKeyJwk: keys.publicKeyJwk,
      privateKeyJwk: keys.privateKeyJwk,
      fingerprint: keys.fingerprint,
    }
  );

  assert.equal(await checkRegistration(registration), true);
  assert.equal(await checkRegistration({ ...registration, fingerprint: 'AA:BB:CC:...:DD' }), false);
  assert.equal(await checkRegistration({ ...registration, name: 'Toko Palsu' }), false);
});

test('QR payload dapat di-decode ulang', () => {
  const payload = {
    data: {
      v: 1,
      storeId: 'TOKO-030',
      invoiceNo: 'NB-2026-000188',
      date: '01-12-2026',
      items: [{ name: 'Kertas HVS A4', qty: 1, price: 55000 }],
      total: 55000,
    },
    sig: 'AAAA',
    meta: { buyer: 'Bendahara Sekolah', note: 'ATK Rapat' },
  };
  const text = JSON.stringify(payload);
  const qr = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const margin = 4;
  const scale = 4;
  const size = (qr.modules.size + margin * 2) * scale;
  const rgba = new Uint8ClampedArray(size * size * 4).fill(255);

  for (let row = 0; row < qr.modules.size; row += 1) {
    for (let col = 0; col < qr.modules.size; col += 1) {
      const value = qr.modules.get(row, col) ? 0 : 255;
      for (let dy = 0; dy < scale; dy += 1) {
        for (let dx = 0; dx < scale; dx += 1) {
          const index =
            (((row + margin) * scale + dy) * size + (col + margin) * scale + dx) * 4;
          rgba[index] = value;
          rgba[index + 1] = value;
          rgba[index + 2] = value;
        }
      }
    }
  }

  assert.equal(jsQR(rgba, size, size)?.data, text);
});

test('integrasi: nota toko dan direktori admin sesuai kontrak verifier', async () => {
  reset();
  await initSeedData();

  const payload = await createInvoice({
    storeId: 'TOKO-001',
    buyer: 'Bendahara Sekolah',
    note: 'ATK Rapat',
    date: '01-12-2026',
    items: [{ name: 'Kertas HVS A4', qty: 1, price: 55000 }],
  });

  const seeded = getStorage(KEYS.DIRECTORY, null);
  const seededStore = seeded.stores.find((store) => store.storeId === payload.data.storeId);
  assert.equal(seededStore.status, 'Aktif');
  assert.notEqual(payload.data.invoiceNo, 'NB-2026-000187');
  assert.equal(await verifySignature(payload.data, payload.sig, seededStore.publicKeyJwk), true);

  const published = await publishDirectory(seeded.stores, 'Terbitkan direktori integrasi');
  const publishedStore = published.stores.find((store) => store.storeId === payload.data.storeId);
  assert.equal(await verifySignature(payload.data, payload.sig, publishedStore.publicKeyJwk), true);
  assert.equal(await isDirectoryVerified(published), true);
});
