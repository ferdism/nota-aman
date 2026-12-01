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
  const today = new Date()
    .toLocaleDateString('id-ID', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
    .replace(/\//g, '-');

  const dirPayload = {
    version: 1,
    updatedAt: today,
    stores: [],
  };
  const adminSignature = await signData(dirPayload, adminKeys.privateKeyJwk);

  setStorage(KEYS.ADMIN_KEY, adminKeys);
  setStorage(KEYS.DIRECTORY, {
    ...dirPayload,
    adminPublicKeyJwk: adminKeys.publicKeyJwk,
    adminSignature,
  });

  setStorage(KEYS.VERIFICATIONS, []);
  await addAuditLog('Sistem', 'Inisialisasi sistem (database bersih)');
}

export { KEYS };