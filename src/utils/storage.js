import { generateKeyPairJwk, signData, sha256Hex } from './crypto.js';

const KEYS = {
  ADMIN_KEY: 'na_admin_key',
  DIRECTORY: 'na_directory',
  VERIFICATIONS: 'na_verifications',
  AUDIT_LOGS: 'na_audit_logs',
  SAMPLE_QR: 'na_sample_qr',
};

export function getStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function setStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export async function addAuditLog(actor, action) {
  const logs = getStorage(KEYS.AUDIT_LOGS, []);
  const prevHash = logs.length > 0 ? logs[0].hash : '0'.repeat(64);
  const timestamp = new Date().toLocaleString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const entryCore = { timestamp, actor, action, prevHash };
  const hash = await sha256Hex(entryCore);
  const newEntry = { id: crypto.randomUUID(), ...entryCore, hash };
  setStorage(KEYS.AUDIT_LOGS, [newEntry, ...logs]);
  return newEntry;
}

export async function initSeedData() {
  if (getStorage(KEYS.DIRECTORY, null)) return;

  const adminKeys = await generateKeyPairJwk();
  const toko1Keys = await generateKeyPairJwk();
  const toko2Keys = await generateKeyPairJwk();
  const toko3Keys = await generateKeyPairJwk();

  const stores = [
    {
      storeId: 'TOKO-001',
      name: 'Toko Berkah Jaya',
      address: 'Jl. MT Haryono No. 12, Kendari',
      status: 'Aktif',
      publicKeyJwk: toko1Keys.publicKeyJwk,
      privateKeyJwk: toko1Keys.privateKeyJwk, // disimpan hanya untuk demo/simulasi
      fingerprint: toko1Keys.fingerprint,
      registeredAt: '12-11-2026',
    },
    {
      storeId: 'TOKO-002',
      name: 'Warung Sari Rasa',
      address: 'Jl. Ahmad Yani No. 45, Kendari',
      status: 'Aktif',
      publicKeyJwk: toko2Keys.publicKeyJwk,
      fingerprint: toko2Keys.fingerprint,
      registeredAt: '29-11-2026',
    },
    {
      storeId: 'TOKO-003',
      name: 'Kios Fotokopi Cahaya',
      address: 'Jl. HEA Mokodompit, Kendari',
      status: 'Dicabut',
      revokedReason: 'HP hilang',
      revokedAt: '20-11-2026',
      publicKeyJwk: toko3Keys.publicKeyJwk,
      fingerprint: toko3Keys.fingerprint,
      registeredAt: '02-10-2026',
    },
  ];

const dirPayload = {
    version: 12,
    updatedAt: '29-11-2026',
    stores: stores.map((store) => {
      const publicStore = { ...store };
      delete publicStore.privateKeyJwk;
      return publicStore;
    }),
  };
  const adminSignature = await signData(dirPayload, adminKeys.privateKeyJwk);

  setStorage(KEYS.ADMIN_KEY, adminKeys);
  setStorage(KEYS.DIRECTORY, {
    ...dirPayload,
    adminPublicKeyJwk: adminKeys.publicKeyJwk,
    adminSignature,
    // Simpan privateKey toko1 terpisah untuk keperluan simulasi Uji Keamanan
    demoStorePrivateKey: toko1Keys.privateKeyJwk,
  });

  // Buat 1 contoh payload QR nota valid milik Toko Berkah Jaya
  const sampleData = {
    v: 1,
    storeId: 'TOKO-001',
    invoiceNo: 'NB-2026-000187',
    date: '29-11-2026',
    items: [
      { name: 'Kertas HVS A4', qty: 1, price: 55000 },
      { name: 'Tinta Hitam', qty: 1, price: 30000 },
    ],
    total: 85000,
  };
  const sampleSig = await signData(sampleData, toko1Keys.privateKeyJwk);
  setStorage(KEYS.SAMPLE_QR, {
    data: sampleData,
    sig: sampleSig,
    meta: { buyer: 'Bendahara Sekolah', note: 'ATK Rapat' },
  });

  setStorage(KEYS.VERIFICATIONS, []);
  await addAuditLog('Sistem', 'Inisialisasi sistem & Merkle root harian ditandatangani');
  await addAuditLog('Admin', 'Cabut kunci Kios Fotokopi Cahaya');
  await addAuditLog('Admin', 'Terbitkan direktori v12');
}

export { KEYS };