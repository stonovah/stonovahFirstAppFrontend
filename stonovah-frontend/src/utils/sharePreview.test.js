import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { buildCanonicalUrl, isPrivateSharePath, mapSharePath, normalizeSharePath } from '../../api/share-preview.js';

test('share paths are normalized safely', () => {
  assert.equal(normalizeSharePath('publishing/store/books/a-book'), '/publishing/store/books/a-book');
  assert.equal(normalizeSharePath('/events/livestream?utm=wa#top'), '/events/livestream');
  assert.equal(normalizeSharePath('/../secret'), null);
});

test('public page paths map to the correct preview resolver', () => {
  assert.deepEqual(mapSharePath('/publishing/store/books/a-book'), {
    type: 'book',
    identifier: 'a-book',
  });
  assert.deepEqual(mapSharePath('/events/past/past-1'), {
    type: 'past-event',
    identifier: 'past-1',
  });
  assert.deepEqual(mapSharePath('/production/services/editing'), {
    type: 'production-service',
    identifier: 'editing',
  });
  assert.deepEqual(mapSharePath('/events/livestream'), {
    type: 'page',
    path: '/events/livestream',
  });
});

test('private and tokenized paths never produce share metadata', () => {
  assert.equal(mapSharePath('/publishing/library/archive'), null);
  assert.equal(mapSharePath('/publishing/store/order/secret-token'), null);
  assert.equal(mapSharePath('/production/proposal/secret-token'), null);
  assert.equal(isPrivateSharePath('/admin/production'), true);
});

test('canonical URLs and logo URLs are absolute and use forwarded headers', () => {
  const headers = {
    host: '127.0.0.1:3000',
    'x-forwarded-host': 'stonovah.example.com',
    'x-forwarded-proto': 'https',
  };

  assert.equal(
    buildCanonicalUrl(headers, '/publishing/store/books/a-book'),
    'https://stonovah.example.com/publishing/store/books/a-book',
  );
  assert.equal(
    buildCanonicalUrl(headers, '/stonovah-share.png'),
    'https://stonovah.example.com/stonovah-share.png',
  );
});

test('public Stonovah logo asset is available for previews', () => {
  assert.equal(existsSync('public/stonovah-share.png'), true);
});
