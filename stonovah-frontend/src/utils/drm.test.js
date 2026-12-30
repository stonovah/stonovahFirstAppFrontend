import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bytesToBase64url, canonicalJson, canonicalJsonBytes, createDrmTaskQueue, drmErrorInfo, drmGateMessage, equalHex, orderedDrmResources, sha256Hex, utf8, verifyEd25519, verifyKeyEnvelope,
} from './drm.js';
import { buildDrmRebuildPayload, buildGrantBody, cleanParams, drmAdminPath, drmGuestPath, tokenAppearsInUrl } from './drmEndpoints.js';
import { getDrmDeviceIdentity, removeDrmDeviceIdentity } from './drmDevice.js';

function fakeStorage() {
  const values = new Map();
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
  };
}

test('canonical JSON is stable regardless of object key order', () => {
  assert.equal(canonicalJson({ b: 1, a: { d: 2, c: 3 } }), '{"a":{"c":3,"d":2},"b":1}');
  assert.equal(canonicalJson([{ z: 1, a: 2 }]), '[{"a":2,"z":1}]');
});

test('base64url and hex helpers round-trip binary values', () => {
  const bytes = new Uint8Array([0, 1, 2, 251, 252, 253]);
  assert.match(bytesToBase64url(bytes), /^[A-Za-z0-9_-]+$/);
  assert.equal(equalHex('AABB', 'aabb'), true);
  assert.equal(equalHex('aabb', 'aabc'), false);
});

test('reader tokens stay in POST bodies and never in endpoint paths', () => {
  const token = 'session-token-do-not-log';
  const body = buildGrantBody({
    sessionToken: token,
    resourceId: 'res-1',
    chunkId: 'chunk-1',
    requestNonce: 'nonce-1',
    replaceGrantToken: null,
  });
  assert.deepEqual(body, {
    sessionToken: token,
    resourceId: 'res-1',
    chunkId: 'chunk-1',
    requestNonce: 'nonce-1',
  });
  assert.equal(tokenAppearsInUrl(drmGuestPath.chunk, [token]), false);
  assert.equal(tokenAppearsInUrl(drmGuestPath.manifest, [token]), false);
  assert.deepEqual(cleanParams({ search: '', status: 'READY', page: undefined, limit: 20 }), { status: 'READY', limit: 20 });
});

test('DRM rebuild payload uses backend field names and omits an empty source file id', () => {
  assert.deepEqual(buildDrmRebuildPayload({ bookId: 'book_1', format: 'pdf', sourceFileId: 'file_1' }), {
    bookId: 'book_1',
    format: 'PDF',
    sourceFileId: 'file_1',
  });
  assert.deepEqual(buildDrmRebuildPayload({ bookId: 'book_1', format: 'EPUB', sourceFileId: '   ' }), {
    bookId: 'book_1',
    format: 'EPUB',
  });
  assert.deepEqual(buildDrmRebuildPayload({ packageId: 'pkg_1', version: '3', format: 'PDF' }), {
    bookId: '',
    format: 'PDF',
  });
});

test('admin rebuild endpoint is distinct from the exhausted-version retry endpoint', () => {
  assert.equal(drmAdminPath.rebuild, '/api/admin/publishing/drm/packages/rebuild');
  assert.equal(drmAdminPath.retryVersion('ver_3'), '/api/admin/publishing/drm/versions/ver_3/retry');
  assert.notEqual(drmAdminPath.rebuild, drmAdminPath.retryVersion('ver_3'));
});

test('DRM errors map to reader-visible states without leaking raw response bodies', () => {
  const rate = drmErrorInfo({ response: { status: 429, data: { message: 'Slow down' } } });
  assert.equal(rate.kind, 'rate');
  assert.equal(rate.message, 'Slow down');
  assert.equal(rate.retryable, false);
  assert.equal(drmErrorInfo({ response: { status: 503, data: { message: 'Preparing' } } }).retryable, true);
  assert.equal(drmErrorInfo({ response: { status: 403, data: { message: 'Revoked' } } }).resetDevice, true);
  const invalid = drmErrorInfo({ response: { status: 400, data: { message: 'Validation failed', errors: { format: ['Use PDF'] } } } });
  assert.equal(invalid.message, 'Use PDF');
  assert.match(drmGateMessage('QUEUED'), /being prepared/);
  assert.match(drmGateMessage('COMPROMISED'), /no longer available/);
});

test('EPUB resources put readable sections first', () => {
  const manifest = { format: 'EPUB', resources: [
    { resourceId: 'img', kind: 'EPUB_IMAGE' },
    { resourceId: 'css', kind: 'EPUB_CSS' },
    { resourceId: 'chapter', kind: 'EPUB_HTML' },
    { resourceId: 'nav', kind: 'EPUB_NAV' },
  ] };
  assert.deepEqual(orderedDrmResources(manifest).map((r) => r.resourceId), ['chapter', 'nav', 'img', 'css']);
  assert.deepEqual(orderedDrmResources({ format: 'PDF', resources: manifest.resources }).map((r) => r.resourceId), ['img', 'css', 'chapter', 'nav']);
});

test('WebCrypto SHA-256 and Ed25519 verification work when the runtime supports them', async () => {
  assert.equal(await sha256Hex(utf8('abc')), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  const subtle = globalThis.crypto?.subtle;
  if (!subtle?.generateKey) return;
  let keys;
  try { keys = await subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']); } catch { return; }
  const publicJwk = await subtle.exportKey('jwk', keys.publicKey);
  const signature = await subtle.sign('Ed25519', keys.privateKey, utf8('protected payload'));
  assert.equal(await verifyEd25519(publicJwk, bytesToBase64url(signature), utf8('protected payload')), true);
  await assert.rejects(() => verifyEd25519(publicJwk, bytesToBase64url(signature), utf8('different payload')), /signature did not verify/);
});

test('device identity is stable per scope and can be reset', async () => {
  const storage = fakeStorage();
  const first = await getDrmDeviceIdentity('guest', 'order-1', { storage, label: 'Test browser' });
  const again = await getDrmDeviceIdentity('guest', 'order-1', { storage });
  const other = await getDrmDeviceIdentity('customer', 'order-1', { storage });
  assert.equal(first.deviceId, again.deviceId);
  assert.equal(canonicalJson(first.signingPublicJwk), canonicalJson(again.signingPublicJwk));
  assert.notEqual(first.deviceId, other.deviceId);
  assert.equal(first.label, 'Test browser');
  removeDrmDeviceIdentity('guest', 'order-1', { storage });
  const reset = await getDrmDeviceIdentity('guest', 'order-1', { storage });
  assert.notEqual(first.deviceId, reset.deviceId);
});

async function envelopeFixture() {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle?.generateKey || !subtle.sign) throw new Error('WebCrypto signing is required for DRM envelope tests.');
  const signingKeys = await subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const signingPublicJwk = await subtle.exportKey('jwk', signingKeys.publicKey);
  const wrap = { kty: 'RSA', n: 'test-modulus', e: 'AQAB', alg: 'RSA-OAEP-256' };
  const manifestText = JSON.stringify({
    v: 1,
    kind: 'stonovah-drm/manifest/v1',
    packageId: 'pkg_1',
    packageVersionId: 'ver_1',
    version: 1,
    format: 'PDF',
    sourceSha256: 'a'.repeat(64),
    key: { cekId: 'cek_1', signingPublicJwk },
  });
  const manifestHash = await sha256Hex(utf8(manifestText));
  const envelope = {
    v: 1,
    purpose: 'stonovah-drm/cek-envelope/v1',
    algorithm: 'AES-256-GCM',
    packageId: 'pkg_1',
    packageVersionId: 'ver_1',
    version: 1,
    cekId: 'cek_1',
    kekId: 'kek_1',
    signingKeyId: 'sign_1',
    signingPublicJwk,
    sourceSha256: 'a'.repeat(64),
    format: 'PDF',
    aad: { v: 1, purpose: 'stonovah-drm/cek-envelope/v1' },
    wrappedCek: bytesToBase64url(new Uint8Array(32).fill(7)),
    nonce: bytesToBase64url(new Uint8Array(12).fill(3)),
    tag: bytesToBase64url(new Uint8Array(16).fill(5)),
  };
  const signature = bytesToBase64url(await subtle.sign('Ed25519', signingKeys.privateKey, canonicalJsonBytes(envelope)));
  const keyEnvelope = JSON.stringify({ ...envelope, signature });
  const keyEnvelopeHash = await sha256Hex(utf8(keyEnvelope));
  const session = { keyEnvelopeHash, manifestHash, cekId: 'cek_1' };
  const keyResponse = {
    keyEnvelope,
    keyEnvelopeSignature: signature,
    wrappedCek: envelope.wrappedCek,
    wrapPublicJwk: canonicalJson(wrap),
    cekId: 'cek_1',
    manifestHash,
  };
  return { envelope, keyEnvelope, signature, keyEnvelopeHash, session, manifest: JSON.parse(manifestText), manifestHash, keyResponse, wrap };
}

function verifyFromFixture(fixture, overrides = {}) {
  const {
    keyEnvelope = fixture.keyEnvelope,
    keyEnvelopeHash = fixture.keyEnvelopeHash,
    session = fixture.session,
    ...rest
  } = overrides;
  return verifyKeyEnvelope({
    keyEnvelope,
    keyEnvelopeSignature: fixture.signature,
    keyEnvelopeHash,
    manifestHash: fixture.keyResponse.manifestHash,
    expectedManifestHash: fixture.manifestHash,
    session,
    manifest: fixture.manifest,
    responseWrapPublicJwk: fixture.keyResponse.wrapPublicJwk,
    localWrapPublicJwk: fixture.wrap,
    ...rest,
  });
}

test('key envelope verification accepts the exact response string and matching session hash', async () => {
  const fixture = await envelopeFixture();
  const envelope = await verifyFromFixture(fixture);
  assert.equal(envelope.cekId, 'cek_1');
  assert.equal(envelope.signature, fixture.signature);
});

test('key envelope verification uses the session hash when the key response omits it', async () => {
  const fixture = await envelopeFixture();
  const envelope = await verifyKeyEnvelope({
    keyEnvelope: fixture.keyEnvelope,
    keyEnvelopeSignature: fixture.signature,
    keyEnvelopeHash: undefined,
    manifestHash: fixture.keyResponse.manifestHash,
    expectedManifestHash: fixture.manifestHash,
    session: fixture.session,
    manifest: fixture.manifest,
    responseWrapPublicJwk: fixture.keyResponse.wrapPublicJwk,
    localWrapPublicJwk: fixture.wrap,
  });
  assert.equal(envelope.cekId, 'cek_1');
});

test('key envelope verification rejects a modified envelope with a mismatching hash', async () => {
  const fixture = await envelopeFixture();
  const modified = fixture.keyEnvelope.replace('"format":"PDF"', '"format":"EPUB"');
  assert.notEqual(modified, fixture.keyEnvelope);
  await assert.rejects(() => verifyFromFixture(fixture, { keyEnvelope: modified }), /key envelope hash does not match the response/);
});

test('key envelope verification rejects whitespace-only changes to the original envelope string', async () => {
  const fixture = await envelopeFixture();
  const spaced = fixture.keyEnvelope.replace('{"v":1', '{ "v":1');
  assert.notEqual(spaced, fixture.keyEnvelope);
  await assert.rejects(() => verifyFromFixture(fixture, { keyEnvelope: spaced }), /key envelope hash does not match the response/);
});

test('key envelope verification rejects parsed and re-serialized JSON', async () => {
  const fixture = await envelopeFixture();
  const parsed = JSON.parse(fixture.keyEnvelope);
  const reserialized = JSON.stringify(Object.fromEntries(Object.entries(parsed).reverse()));
  assert.notEqual(reserialized, fixture.keyEnvelope);
  await assert.rejects(() => verifyFromFixture(fixture, { keyEnvelope: reserialized }), /key envelope hash does not match the response/);
});

test('key envelope verification rejects an incorrect backend session hash', async () => {
  const fixture = await envelopeFixture();
  await assert.rejects(
    () => verifyFromFixture(fixture, { session: { ...fixture.session, keyEnvelopeHash: 'f'.repeat(64) } }),
    /key envelope hash does not match the session/,
  );
});

test('key envelope signature still verifies after the hash check', async () => {
  const fixture = await envelopeFixture();
  const envelope = await verifyFromFixture(fixture);
  const unsigned = { ...envelope };
  delete unsigned.signature;
  assert.equal(await verifyEd25519(envelope.signingPublicJwk, fixture.signature, canonicalJsonBytes(unsigned)), true);
});

test('key envelope verification uses the wrap key from the key response', async () => {
  const fixture = await envelopeFixture();
  const changedWrap = { ...fixture.wrap, n: 'different-modulus' };
  await assert.rejects(
    () => verifyFromFixture(fixture, { responseWrapPublicJwk: canonicalJson(changedWrap) }),
    /wrap key does not match this device/,
  );
});

test('DRM task queue serializes resource loads', async () => {
  const queue = createDrmTaskQueue();
  const events = [];
  let active = 0;
  const first = queue(async () => {
    active += 1;
    events.push('first:start');
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(active, 1);
    active -= 1;
    events.push('first:end');
    return 'first';
  });
  const second = queue(async () => {
    active += 1;
    events.push('second:start');
    assert.equal(active, 1);
    active -= 1;
    events.push('second:end');
    return 'second';
  });
  assert.deepEqual(await Promise.all([first, second]), ['first', 'second']);
  assert.deepEqual(events, ['first:start', 'first:end', 'second:start', 'second:end']);
});

test('DRM task queue continues after a failed resource load', async () => {
  const queue = createDrmTaskQueue();
  const failed = queue(async () => { throw new Error('grant failed'); });
  const next = queue(async () => 'next');
  await assert.rejects(failed, /grant failed/);
  assert.equal(await next, 'next');
});
