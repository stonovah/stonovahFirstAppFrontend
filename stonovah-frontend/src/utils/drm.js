const encoder = new TextEncoder();

export const utf8 = (value) => encoder.encode(String(value ?? ''));
export const bytesToHex = (bytes) => Array.from(new Uint8Array(bytes)).map((b) => b.toString(16).padStart(2, '0')).join('');

export function bytesToBase64url(bytes) {
  const binary = Array.from(new Uint8Array(bytes)).map((b) => String.fromCharCode(b)).join('');
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64(value, urlSafe) {
  let text = String(value ?? '');
  if (urlSafe) text = text.replace(/-/g, '+').replace(/_/g, '/');
  const padding = text.length % 4 ? '='.repeat(4 - (text.length % 4)) : '';
  const binary = atob(text + padding);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

export function utf8ToBytes(value, encoding = 'utf8') {
  if (encoding === 'base64url') return decodeBase64(value, true);
  if (encoding === 'base64') return decodeBase64(value, false);
  return utf8(value);
}

export function randomBase64url(byteLength = 32) {
  const bytes = new Uint8Array(byteLength);
  cryptoApi().getRandomValues(bytes);
  return bytesToBase64url(bytes);
}

export function canonicalJson(value) {
  const sort = (v) => {
    if (Array.isArray(v)) return v.map(sort);
    if (v && typeof v === 'object') {
      return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(v[k])]));
    }
    return v;
  };
  return JSON.stringify(sort(value));
}

export const canonicalJsonBytes = (value) => utf8(canonicalJson(value));

const cryptoApi = () => {
  const c = globalThis.crypto;
  if (!c?.subtle) throw new Error('This browser does not support WebCrypto.');
  return c;
};

export async function sha256Bytes(bytes) {
  return new Uint8Array(await cryptoApi().subtle.digest('SHA-256', bytes));
}

export async function sha256Hex(bytes) {
  return bytesToHex(await sha256Bytes(bytes));
}

export function equalHex(a, b) {
  return String(a || '').toLowerCase() === String(b || '').toLowerCase();
}

export async function verifyEd25519(jwk, signature, payloadBytes) {
  if (!jwk) throw new Error('The signed artifact is missing its verification key.');
  let key;
  try {
    key = await cryptoApi().subtle.importKey('jwk', jwk, { name: 'Ed25519' }, false, ['verify']);
  } catch (e) {
    if (e?.name === 'NotSupportedError') throw new Error('Ed25519 verification is not supported in this browser.');
    throw new Error('The signing key is invalid.');
  }
  let sig;
  try { sig = utf8ToBytes(signature, 'base64url'); } catch { throw new Error('The signature encoding is invalid.'); }
  const ok = await cryptoApi().subtle.verify('Ed25519', key, sig, payloadBytes);
  if (!ok) throw new Error('A signature did not verify.');
  return true;
}

export async function verifyManifest({ manifestText, manifestSignature, manifestHash, session, expected = {} }) {
  const bytes = utf8(manifestText);
  const computed = await sha256Hex(bytes);
  if (!equalHex(computed, manifestHash)) throw new Error('The manifest hash does not match the response.');
  if (session?.manifestHash && !equalHex(computed, session.manifestHash)) throw new Error('The manifest hash does not match the session.');

  let manifest;
  try { manifest = JSON.parse(manifestText); } catch { throw new Error('The manifest is not valid JSON.'); }
  if (manifest.v !== 1 || manifest.kind !== 'stonovah-drm/manifest/v1') throw new Error('Unsupported manifest format.');
  if (expected.format && manifest.format !== expected.format) throw new Error('The manifest format does not match the requested format.');
  if (expected.packageId && manifest.packageId !== expected.packageId) throw new Error('The manifest package does not match the expected package.');
  if (expected.packageVersionId && manifest.packageVersionId !== expected.packageVersionId) throw new Error('The manifest version does not match the expected version.');
  if (expected.version != null && manifest.version !== expected.version) throw new Error('The manifest version number does not match the expected version.');
  if (session?.cekId && manifest.key?.cekId !== session.cekId) throw new Error('The manifest key does not match the session.');

  const verificationJwk = session?.signingPublicJwk || manifest.key?.signingPublicJwk;
  await verifyEd25519(verificationJwk, manifestSignature, bytes);
  return manifest;
}

export async function verifyKeyEnvelope({ keyEnvelope, keyEnvelopeSignature, keyEnvelopeHash, manifestHash, expectedManifestHash, session, manifest, responseWrapPublicJwk, localWrapPublicJwk }) {
  const computed = await sha256Hex(utf8(keyEnvelope));
  const expectedHash = keyEnvelopeHash || session?.keyEnvelopeHash;
  if (!expectedHash) throw new Error('The key envelope hash is missing from the response.');
  if (!equalHex(computed, expectedHash)) throw new Error('The key envelope hash does not match the response.');
  if (session?.keyEnvelopeHash && !equalHex(computed, session.keyEnvelopeHash)) throw new Error('The key envelope hash does not match the session.');
  if (expectedManifestHash && !equalHex(manifestHash, expectedManifestHash)) throw new Error('The key response does not match the verified manifest.');
  if (session?.manifestHash && expectedManifestHash && !equalHex(expectedManifestHash, session.manifestHash)) throw new Error('The verified manifest does not match the session.');

  let envelope;
  try { envelope = JSON.parse(keyEnvelope); } catch { throw new Error('The key envelope is not valid JSON.'); }
  const unsigned = { ...envelope };
  delete unsigned.signature;
  const verificationJwk = session?.signingPublicJwk || envelope.signingPublicJwk || manifest?.key?.signingPublicJwk;
  await verifyEd25519(verificationJwk, keyEnvelopeSignature, canonicalJsonBytes(unsigned));

  const pairs = [
    ['packageId', envelope.packageId, manifest?.packageId],
    ['packageVersionId', envelope.packageVersionId, manifest?.packageVersionId],
    ['version', envelope.version, manifest?.version],
    ['cekId', envelope.cekId, manifest?.key?.cekId],
    ['sourceSha256', envelope.sourceSha256, manifest?.sourceSha256],
    ['format', envelope.format, manifest?.format],
  ];
  for (const [field, a, b] of pairs) {
    if (b != null && a !== b) throw new Error(`The key envelope ${field} does not match the manifest.`);
  }
  if (session?.cekId && envelope.cekId !== session.cekId) throw new Error('The key envelope does not match the session.');

  let responseJwk = responseWrapPublicJwk;
  if (typeof responseJwk === 'string') {
    try { responseJwk = JSON.parse(responseJwk); } catch { throw new Error('The wrap key JWK is invalid.'); }
  }
  if (!responseJwk) throw new Error('The wrap key is missing from the key response.');
  if (localWrapPublicJwk && canonicalJson(responseJwk) !== canonicalJson(localWrapPublicJwk)) {
    throw new Error('The wrap key does not match this device.');
  }
  return envelope;
}

export async function unwrapCek(wrappedCek, wrapPrivateJwk) {
  const bytes = utf8ToBytes(wrappedCek, 'base64url');
  let key;
  try {
    key = await cryptoApi().subtle.importKey('jwk', wrapPrivateJwk, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
  } catch { throw new Error('The device wrap key is invalid.'); }
  let raw;
  try {
    raw = new Uint8Array(await cryptoApi().subtle.decrypt({ name: 'RSA-OAEP' }, key, bytes));
  } catch { throw new Error('The session key could not be unwrapped.'); }
  if (raw.length !== 32) throw new Error('The session key has an invalid length.');
  return raw;
}

export function chunkMaterial({ manifest, resource, chunk }) {
  return {
    packageId: manifest.packageId,
    packageVersionId: manifest.packageVersionId,
    version: manifest.version,
    cekId: manifest.key.cekId,
    resourceId: resource.resourceId,
    chunkId: chunk.chunkId,
    sequence: chunk.sequence,
    format: manifest.format,
    mimeType: resource.mimeType,
    sourceSha256: manifest.sourceSha256,
    plaintextSha256: chunk.plaintextSha256,
    plaintextLength: chunk.plaintextLength,
    offset: chunk.offset,
  };
}

export async function deriveChunkKeys(cek, material) {
  const subtle = cryptoApi().subtle;
  const salt = await sha256Bytes(canonicalJsonBytes(material));
  let base;
  try { base = await subtle.importKey('raw', cek, 'HKDF', false, ['deriveBits']); } catch { throw new Error('The session key is invalid.'); }
  const derive = (info, bits) => subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info: utf8(info) }, base, bits);
  const [keyBits, nonceBits] = await Promise.all([
    derive('stonovah-drm/chunk-key/v1', 256),
    derive('stonovah-drm/chunk-nonce/v1', 96),
  ]);
  const aesKey = await subtle.importKey('raw', new Uint8Array(keyBits), { name: 'AES-GCM' }, false, ['decrypt']);
  return { aesKey, nonce: new Uint8Array(nonceBits) };
}

export const chunkAad = (material) => canonicalJsonBytes({ v: 1, purpose: 'stonovah-drm/chunk/v1', ...material });

export async function decryptChunk({ chunkResponse, manifest, resource, chunk, cek }) {
  if (chunkResponse.resourceId !== resource.resourceId || chunkResponse.chunkId !== chunk.chunkId) {
    throw new Error('The chunk response does not match the manifest.');
  }
  if (chunkResponse.sequence !== chunk.sequence || chunkResponse.nonce !== chunk.nonce) {
    throw new Error('The chunk metadata does not match the manifest.');
  }

  const ciphertext = utf8ToBytes(chunkResponse.ciphertext, 'base64');
  if (ciphertext.length < 16) throw new Error('The encrypted chunk is too short.');
  const actualCipherHash = await sha256Hex(ciphertext);
  if (!equalHex(actualCipherHash, chunkResponse.ciphertextSha256)) throw new Error('The chunk ciphertext hash does not match.');
  if (chunk.ciphertextSha256 && !equalHex(actualCipherHash, chunk.ciphertextSha256)) throw new Error('The chunk ciphertext hash does not match the manifest.');

  const material = chunkMaterial({ manifest, resource, chunk });
  const { aesKey, nonce } = await deriveChunkKeys(cek, material);
  let plaintext;
  try {
    plaintext = new Uint8Array(await cryptoApi().subtle.decrypt(
      { name: 'AES-GCM', iv: nonce, additionalData: chunkAad(material), tagLength: 128 },
      aesKey,
      ciphertext,
    ));
  } catch { throw new Error('The chunk could not be decrypted.'); }

  if (plaintext.length !== chunk.plaintextLength) throw new Error('The decrypted chunk length does not match the manifest.');
  if (chunkResponse.plaintextLength != null && plaintext.length !== chunkResponse.plaintextLength) throw new Error('The decrypted chunk length does not match the response.');
  if (!equalHex(await sha256Hex(plaintext), chunk.plaintextSha256)) throw new Error('The decrypted chunk hash does not match the manifest.');
  return plaintext;
}

export function orderedDrmResources(manifest) {
  const items = Array.isArray(manifest?.resources) ? [...manifest.resources] : [];
  if (manifest?.format !== 'EPUB') return items;
  const rank = (r) => (r.kind === 'EPUB_HTML' || r.kind === 'EPUB_NAV' ? 0 : 1);
  return items.sort((a, b) => rank(a) - rank(b));
}

export function createDrmTaskQueue() {
  let tail = Promise.resolve();
  return (run) => {
    const result = tail.then(run);
    tail = result.then(() => undefined, () => undefined);
    return result;
  };
}

export function drmErrorInfo(error) {
  const status = error?.response?.status;
  const message = error?.response?.data?.message || error?.message || '';
  const errors = error?.response?.data?.errors;
  const validation = errors ? Object.values(errors).flat().filter(Boolean).join(' ') : '';
  const text = validation || message;
  let kind = 'error';
  let retryable = false;
  let resetDevice = false;
  if (status === 401) { kind = 'session'; retryable = true; }
  else if (status === 403) { kind = 'revoked'; resetDevice = true; }
  else if (status === 404) kind = 'missing';
  else if (status === 409) kind = 'state';
  else if (status === 410) { kind = 'expired'; retryable = true; }
  else if (status === 429) kind = 'rate';
  else if (status === 503) { kind = 'preparing'; retryable = true; }
  else if (status >= 500) kind = 'server';
  return { status, message: text || 'Something went wrong. Please try again.', kind, retryable, resetDevice };
}

export function drmGateMessage(status) {
  const s = String(status || '').toUpperCase();
  if (s === 'QUEUED' || s === 'BUILDING') return 'The protected reader is being prepared. Please try again shortly.';
  if (s === 'FAILED') return 'The protected reader could not be prepared. Please contact support.';
  if (s === 'COMPROMISED' || s === 'RETIRED') return 'This edition is no longer available. Contact the Publishing desk.';
  return 'This book is not available through the protected reader yet.';
}
