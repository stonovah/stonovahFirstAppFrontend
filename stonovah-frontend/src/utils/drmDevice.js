import { canonicalJson, randomBase64url } from './drm.js';

const STORAGE_KEY = 'stonovah:drm:device:v1';
const scopeKey = (scope, subjectId) => `${scope}:${subjectId}`;

const defaultStorage = () => {
  if (typeof localStorage === 'undefined') return null;
  return localStorage;
};

const defaultLabel = () => {
  if (typeof navigator === 'undefined' || !navigator.userAgent) return 'Browser';
  return navigator.userAgent.slice(0, 120);
};

function readAll(storage) {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function validRecord(record) {
  return !!record
    && typeof record.deviceId === 'string'
    && record.deviceId.trim().length >= 8
    && record.deviceId.trim().length <= 256
    && record.signingPublicJwk?.kty === 'EC'
    && record.signingPublicJwk?.crv === 'P-256'
    && record.wrapPublicJwk?.kty === 'RSA'
    && !!record.signingPrivateJwk
    && !!record.wrapPrivateJwk;
}

export async function getDrmDeviceIdentity(scope, subjectId, { storage, label } = {}) {
  const store = storage || defaultStorage();
  if (!store) throw new Error('This browser cannot store a stable DRM device identity.');
  const key = scopeKey(scope, subjectId);
  const all = readAll(store);
  const existing = all[key];
  if (existing) {
    if (!validRecord(existing)) throw new Error('The stored DRM device keys are invalid. Revoke this device and start again.');
    return existing;
  }

  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error('This browser does not support WebCrypto.');
  const signing = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const wrap = await subtle.generateKey({
    name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256',
  }, true, ['encrypt', 'decrypt']);
  const [signingPublic, signingPrivate, wrapPublic, wrapPrivate] = await Promise.all([
    subtle.exportKey('jwk', signing.publicKey), subtle.exportKey('jwk', signing.privateKey),
    subtle.exportKey('jwk', wrap.publicKey), subtle.exportKey('jwk', wrap.privateKey),
  ]);
  const record = {
    deviceId: globalThis.crypto?.randomUUID?.() || randomBase64url(24),
    signingPublicJwk: { ...signingPublic, alg: 'ES256' },
    wrapPublicJwk: { ...wrapPublic, alg: 'RSA-OAEP-256' },
    signingPrivateJwk: signingPrivate,
    wrapPrivateJwk: wrapPrivate,
    label: String(label || defaultLabel()).trim().slice(0, 120) || 'Browser',
  };
  all[key] = record;
  store.setItem(STORAGE_KEY, JSON.stringify(all));
  return record;
}

export async function importDrmSigningKey(record) {
  return globalThis.crypto.subtle.importKey(
    'jwk', record.signingPrivateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'],
  );
}

export async function importDrmWrapKey(record) {
  return globalThis.crypto.subtle.importKey(
    'jwk', record.wrapPrivateJwk, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt'],
  );
}

export const drmPublicJwkSignature = (record) => ({
  signing: canonicalJson(record.signingPublicJwk),
  wrap: canonicalJson(record.wrapPublicJwk),
});

export function removeDrmDeviceIdentity(scope, subjectId, { storage } = {}) {
  const store = storage || defaultStorage();
  if (!store) return;
  const all = readAll(store);
  delete all[scopeKey(scope, subjectId)];
  store.setItem(STORAGE_KEY, JSON.stringify(all));
}
