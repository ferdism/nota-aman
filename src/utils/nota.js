import {
  generateKeyPairJwk,
  getKeyFingerprint,
  sha256Hex,
  signData,
  verifySignature,
} from './crypto.js';
import { getStorage, setStorage, addAuditLog, KEYS } from './storage.js';

export const NOTA_KEYS = {
  PROFILE: 'na_toko_profile',
  STORE_KEYS: 'na_toko_keys',
  NOTES: 'na_toko_notes',
  COUNTER: 'na_toko_counter',
  PENDING: 'na_pending_stores',
  REVOCATION: 'na_laporan_cabut',
};

export function todayId(now = new Date()) {
  return now
    .toLocaleDateString('id-ID', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
    .replace(/\//g, '-');
}

export function isValidDateId(value) {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value || '');
  if (!match) return false;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function getProfile() {
  return getStorage(NOTA_KEYS.PROFILE, null);
}

export function saveProfile(profile) {
  setStorage(NOTA_KEYS.PROFILE, profile);
  return profile;
}

export function nextStoreId() {
  const directory = getStorage(KEYS.DIRECTORY, { stores: [] });
  const used = new Set(directory.stores.map((store) => store.storeId));
  let number = 1;
  while (used.has(`TOKO-${String(number).padStart(3, '0')}`)) number += 1;
  return `TOKO-${String(number).padStart(3, '0')}`;
}

export function getStoreKeys() {
  return getStorage(NOTA_KEYS.STORE_KEYS, []);
}

export function nextInvoiceNo(storeId, now = new Date()) {
  const counters = getStorage(NOTA_KEYS.COUNTER, {});
  const start = storeId === 'TOKO-001' ? 187 : 0;
  const next = Number(counters[storeId] || start) + 1;
  setStorage(NOTA_KEYS.COUNTER, { ...counters, [storeId]: next });
  return `NB-${now.getFullYear()}-${String(next).padStart(6, '0')}`;
}

export function syncKeyStatuses() {
  const directory = getStorage(KEYS.DIRECTORY, { stores: [] });
  const activeFingerprints = new Set(
    directory.stores
      .filter((store) => store.status === 'Aktif')
      .map((store) => store.fingerprint)
  );
  const keys = getStoreKeys();
  const updated = keys.map((key) => {
    if (activeFingerprints.has(key.fingerprint)) {
      return { ...key, status: 'Aktif (terbit)' };
    }
    if (key.status === 'Aktif (terbit)') {
      return { ...key, status: 'Pensiun' };
    }
    return key;
  });
  if (JSON.stringify(updated) !== JSON.stringify(keys)) {
    setStorage(NOTA_KEYS.STORE_KEYS, updated);
  }
  return updated;
}

export async function createStoreKey(status = 'Menunggu persetujuan') {
  const generated = await generateKeyPairJwk();
  const keys = getStoreKeys();
  const entry = {
    keyId: `KUNCI-${String(keys.length + 1).padStart(3, '0')}`,
    publicKeyJwk: generated.publicKeyJwk,
    privateKeyJwk: generated.privateKeyJwk,
    fingerprint: generated.fingerprint,
    status,
    createdAt: todayId(),
  };
  setStorage(NOTA_KEYS.STORE_KEYS, [entry, ...keys]);
  return entry;
}

export function getSigningKey() {
  const directory = getStorage(KEYS.DIRECTORY, { stores: [] });
  const profile = getProfile();
  const activeStore = profile?.storeId
    ? directory.stores.find((store) => store.storeId === profile.storeId && store.status === 'Aktif')
    : directory.stores.find((store) => store.status === 'Aktif');
  if (!activeStore) return null;

  const local = getStoreKeys().find(
    (key) =>
      key.fingerprint === activeStore.fingerprint &&
      key.publicKeyJwk?.x === activeStore.publicKeyJwk?.x &&
      key.publicKeyJwk?.y === activeStore.publicKeyJwk?.y
  );
  if (local) return local;

  const demo = directory.demoStorePrivateKey;
  if (
    demo &&
    activeStore.publicKeyJwk?.x === demo.x &&
    activeStore.publicKeyJwk?.y === demo.y
  ) {
    return {
      privateKeyJwk: demo,
      fingerprint: activeStore.fingerprint,
      status: 'Aktif (terbit)',
    };
  }
  return null;
}

export async function savePendingRegistration(profile, key) {
  const createdAt = todayId();
  const registration = {
    id: crypto.randomUUID(),
    storeId: profile.storeId,
    name: profile.name,
    address: profile.address || '',
    contact: profile.contact || '',
    npwp: profile.npwp || '',
    publicKeyJwk: key.publicKeyJwk,
    fingerprint: key.fingerprint,
    challenge: await sha256Hex(`${profile.storeId}|${key.fingerprint}|${createdAt}`),
    createdAt,
  };
  registration.proof = await signData(registration, key.privateKeyJwk);

  const pending = getStorage(NOTA_KEYS.PENDING, []);
  const remaining = pending.filter(
    (item) => !(item.storeId === registration.storeId && item.fingerprint === registration.fingerprint)
  );
  setStorage(NOTA_KEYS.PENDING, [registration, ...remaining]);
  return registration;
}

export async function checkRegistration(registration) {
  try {
    const publicKeyJwk = registration?.publicKeyJwk;
    if (publicKeyJwk?.kty !== 'EC' || publicKeyJwk?.crv !== 'P-256') return false;
    if (!registration.proof) return false;
    const calculated = await getKeyFingerprint(publicKeyJwk);
    if (calculated !== registration.fingerprint) return false;
    const { proof, ...payload } = registration;
    return await verifySignature(payload, proof, publicKeyJwk);
  } catch {
    return false;
  }
}

export async function createInvoice({ storeId, buyer, note, date, items }) {
  if (!storeId) throw new Error('Profil toko belum tersedia.');
  if (!isValidDateId(date)) throw new Error('Tanggal nota harus berformat dd-mm-yyyy.');
  if (!Array.isArray(items) || items.length === 0 || items.length > 10) {
    throw new Error('Nota harus memiliki 1 sampai 10 item.');
  }

  const cleanItems = items.map((item) => {
    const name = String(item.name || '').trim();
    const qty = Number(item.qty);
    const price = Number(item.price);
    if (!name || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price) || price <= 0) {
      throw new Error('Nama, jumlah, dan harga setiap item harus valid.');
    }
    return { name, qty, price };
  });

  const key = getSigningKey();
  if (!key) {
    throw new Error('Kunci penandatangan belum tersedia. Buat kunci dan tunggu persetujuan admin.');
  }

  const data = {
    v: 1,
    storeId,
    invoiceNo: nextInvoiceNo(storeId),
    date,
    items: cleanItems,
    total: cleanItems.reduce((sum, item) => sum + item.qty * item.price, 0),
  };
  const sig = await signData(data, key.privateKeyJwk);
  const payload = {
    data,
    sig,
    meta: {
      buyer: String(buyer || '').trim(),
      note: String(note || '').trim(),
    },
  };

  const notes = getStorage(NOTA_KEYS.NOTES, []);
  setStorage(NOTA_KEYS.NOTES, [
    { payload, createdDate: todayId(), createdAt: new Date().toLocaleString('id-ID') },
    ...notes,
  ]);
  return payload;
}

function stripPrivateFields(store) {
  const clean = { ...store };
  delete clean.privateKeyJwk;
  delete clean.proof;
  delete clean.challenge;
  return clean;
}

export async function publishDirectory(stores, action) {
  const directory = getStorage(KEYS.DIRECTORY, {
    version: 1,
    updatedAt: '-',
    stores: [],
  });
  const adminKeys = getStorage(KEYS.ADMIN_KEY, null);
  if (!adminKeys?.privateKeyJwk) {
    throw new Error('Kunci privat admin tidak tersedia.');
  }

  const dirPayload = {
    version: Number(directory.version || 1) + 1,
    updatedAt: todayId(),
    stores: (stores || directory.stores).map(stripPrivateFields),
  };
  const adminSignature = await signData(dirPayload, adminKeys.privateKeyJwk);
  const updated = {
    ...directory,
    ...dirPayload,
    adminPublicKeyJwk: adminKeys.publicKeyJwk,
    adminSignature,
  };

  setStorage(KEYS.DIRECTORY, updated);
  syncKeyStatuses();
  if (action) await addAuditLog('Admin', action);
  return updated;
}

export async function isDirectoryVerified(directory) {
  if (!directory?.adminPublicKeyJwk || !directory?.adminSignature) return false;
  return verifySignature(
    {
      version: directory.version,
      updatedAt: directory.updatedAt,
      stores: directory.stores,
    },
    directory.adminSignature,
    directory.adminPublicKeyJwk
  );
}

export function saveRevocationReport(storeId) {
  const report = { storeId, createdAt: todayId() };
  setStorage(NOTA_KEYS.REVOCATION, report);
  return report;
}
