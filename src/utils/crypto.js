const encoder = new TextEncoder();

// Urutkan key objek secara rekursif agar JSON.stringify selalu deterministik
export function canonicalStringify(obj) {
  if (obj === null || typeof obj !== 'object') return JSON.stringify(obj);
  if (Array.isArray(obj)) {
    return '[' + obj.map((item) => canonicalStringify(item)).join(',') + ']';
  }
  const keys = Object.keys(obj).sort();
  return (
    '{' +
    keys.map((k) => `${JSON.stringify(k)}:${canonicalStringify(obj[k])}`).join(',') +
    '}'
  );
}

function bufToBase64Url(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBuf(base64url) {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function sha256Hex(input) {
  const str = typeof input === 'string' ? input : canonicalStringify(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(str));
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Buat pasangan kunci ECDSA P-256 dalam format JWK
export async function generateKeyPairJwk() {
  const keyPair = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  );
  const publicKeyJwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
  const privateKeyJwk = await crypto.subtle.exportKey('jwk', keyPair.privateKey);
  const fingerprint = await getKeyFingerprint(publicKeyJwk);
  return { publicKeyJwk, privateKeyJwk, fingerprint };
}

export async function getKeyFingerprint(publicKeyJwk) {
  const hex = await sha256Hex({ x: publicKeyJwk.x, y: publicKeyJwk.y });
  const pairs = hex.slice(0, 32).toUpperCase().match(/.{1,2}/g);
  return `${pairs.slice(0, 3).join(':')}:...:${pairs[pairs.length - 1]}`;
}

// Tanda tangani payload menggunakan kunci privat JWK
export async function signData(payload, privateKeyJwk) {
  const privateKey = await crypto.subtle.importKey(
    'jwk',
    privateKeyJwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );
  const dataBytes = encoder.encode(canonicalStringify(payload));
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: { name: 'SHA-256' } },
    privateKey,
    dataBytes
  );
  return bufToBase64Url(signature);
}

// Verifikasi tanda tangan menggunakan kunci publik JWK
export async function verifySignature(payload, signatureBase64Url, publicKeyJwk) {
  try {
    const publicKey = await crypto.subtle.importKey(
      'jwk',
      publicKeyJwk,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );
    const dataBytes = encoder.encode(canonicalStringify(payload));
    const sigBytes = base64UrlToBuf(signatureBase64Url);
    return await crypto.subtle.verify(
      { name: 'ECDSA', hash: { name: 'SHA-256' } },
      publicKey,
      sigBytes,
      dataBytes
    );
  } catch {
    return false;
  }
}

// Hitung Merkle Root dari array string hash hex
export async function computeMerkleRoot(hashes) {
  if (!hashes || hashes.length === 0) return await sha256Hex('EMPTY_ROOT');
  let level = [...hashes];
  while (level.length > 1) {
    const nextLevel = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i];
      const right = i + 1 < level.length ? level[i + 1] : left;
      nextLevel.push(await sha256Hex(left + right));
    }
    level = nextLevel;
  }
  return level[0];
}