import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseStoreFilters,
  storeApiParams,
  storeUrlParams,
  buildCheckoutPayload,
  paymentVerdict,
  buildCustomerRegistration,
  buildClaimRequest,
  buildClaimVerification,
  claimMessage,
  isSixDigitCode,
  isInactiveAccount,
  retrySeconds,
  normalizeLibrary,
  libraryArchiveParams,
  removeLibraryRow,
  readingAccess,
  normalizeDrmPreparationStatus,
  drmPreparationMessage,
  drmPreparationSummary,
  guestDrmPreparationStatus,
  aggregateDrmPreparationStatus,
  customerDrmPreparationStatus,
} from './publishingCustomer.js';
import { ROUTES, homeFor } from '../config/routes.js';

test('store filters are canonical and URL-addressable', () => {
  const filters = parseStoreFilters({ q: '  river ', genre: 'Fiction', minPrice: '12a', maxPrice: '5000', sort: 'bad', page: '0' });
  assert.deepEqual(filters, {
    search: 'river',
    genre: 'Fiction',
    minPrice: '12',
    maxPrice: '5000',
    sort: 'newest',
    page: 1,
  });
  assert.equal(storeUrlParams(filters).toString(), 'q=river&genre=Fiction&minPrice=12&maxPrice=5000');
  assert.equal(storeApiParams(filters).limit, 12);
});

test('authenticated checkout payload includes required buyer fields without client user id', () => {
  const payload = buildCheckoutPayload({
    bookId: 'book-1',
    buyerName: 'Ada',
    buyerEmail: 'Ada@Example.COM',
    user: { id: 'customer-1', role: 'CUSTOMER', name: 'Ada Okafor', email: 'buyer@example.com' },
  });
  assert.deepEqual(payload, {
    bookId: 'book-1',
    buyerName: 'Ada',
    buyerEmail: 'ada@example.com',
  });
  assert.ok(!JSON.stringify(payload).includes('customer-1'));
});

test('checkout payload always satisfies required buyer fields', () => {
  const payload = buildCheckoutPayload({
    bookId: 'book-1',
    buyerName: 'A',
    buyerEmail: 'bad-email',
    user: { role: 'CUSTOMER', email: 'a.b@example.com' },
  });
  assert.equal(payload.buyerName.length >= 2, true);
  assert.equal(payload.buyerEmail, 'a.b@example.com');
  assert.ok(!JSON.stringify(payload).includes('"id"'));
});

test('guest checkout payload keeps buyer details only', () => {
  assert.deepEqual(
    buildCheckoutPayload({ bookId: 'book-1', buyerName: ' Ada ', buyerEmail: 'ADA@Example.com' }),
    { bookId: 'book-1', buyerName: 'Ada', buyerEmail: 'ada@example.com' },
  );
});

test('payment verdict handles all five backend statuses without false success', () => {
  assert.equal(paymentVerdict({
    order: { status: 'PENDING', reference: 'ORD-1' },
    verification: { status: 'paid', orderReference: 'ORD-1' },
    returnedReference: 'PAYSTACK-1',
  }), 'paid');
  assert.equal(paymentVerdict({
    order: { status: 'PAID', reference: 'ORD-1' },
    verification: { status: 'pending', orderReference: 'ORD-1' },
  }), 'pending');
  assert.equal(paymentVerdict({
    order: { status: 'PENDING', reference: 'ORD-1' },
    verification: { status: 'failed', orderReference: 'ORD-1' },
  }), 'failed');
  assert.equal(paymentVerdict({
    order: { status: 'PENDING', reference: 'ORD-1' },
    verification: { status: 'mismatch', orderReference: 'ORD-1' },
  }), 'mismatch');
  assert.equal(paymentVerdict({
    order: { status: 'PENDING', reference: 'ORD-1' },
    verification: { status: 'unknown', orderReference: 'ORD-1' },
  }), 'unknown');
  assert.equal(paymentVerdict({ order: { status: 'PENDING', reference: 'ORD-1' } }), 'pending');
});

test('payment verdict trusts backend status and only compares verified order references', () => {
  assert.equal(paymentVerdict({
    order: { status: 'PENDING', reference: 'ORD-1' },
    verification: { status: 'paid', orderReference: 'ORD-1' },
    returnedReference: 'DIFFERENT-PAYSTACK-REF',
  }), 'paid');
  assert.equal(paymentVerdict({
    order: { status: 'PAID', reference: 'ORD-1' },
    verification: { status: 'paid', orderReference: 'ORD-2' },
  }), 'mismatch');
});

test('registration and claim payloads are normalized and scoped', () => {
  assert.deepEqual(buildCustomerRegistration({ email: ' Ada@Example.com ', password: 'secret12' }), {
    email: 'ada@example.com',
    password: 'secret12',
  });
  assert.deepEqual(buildClaimRequest({ email: ' Ada@Example.com ', purchaseReference: 'ORD-1' }), {
    email: 'ada@example.com',
  });
  assert.deepEqual(buildClaimVerification({ email: 'ada@example.com', code: ' 12 34 56 ' }), {
    email: 'ada@example.com',
    code: '123456',
  });
  assert.equal(isSixDigitCode('123456'), true);
  assert.equal(isSixDigitCode('12345'), false);
  assert.equal(isSixDigitCode('12ab34'), false);
  assert.equal(buildClaimVerification({ email: 'ada@example.com', code: '12ab34' }).code, '1234');
});

test('claim messages stay generic and cooldown is parsed from nested bodies', () => {
  assert.match(claimMessage('request'), /If those details match/);
  assert.match(claimMessage('verify'), /If that code is valid/);
  assert.match(claimMessage('verify', { response: { status: 400 } }), /could not be used/);
  const limited = { response: { status: 429, headers: { 'retry-after': '12' }, data: { data: {} } } };
  assert.equal(retrySeconds(limited), 12);
  assert.match(claimMessage('request', limited), /Try again in 12 seconds/);
});

test('library rows normalize entitlement status without inventing download data', () => {
  const rows = normalizeLibrary({ data: [
    { id: 'ent-1', book: { id: 'book-1', title: 'River Road', authorName: 'Ada', slug: 'river-road' }, orderToken: 'tok', status: 'ACTIVE', url: 'secret' },
    { id: 'ent-2', book: { title: 'Old Road' }, status: 'REVOKED' },
  ] });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].bookId, 'book-1');
  assert.equal(rows[0].title, 'River Road');
  assert.equal(rows[0].author, 'Ada');
  assert.equal(rows[0].orderToken, 'tok');
  assert.equal(rows[0].status, 'ACTIVE');
  assert.equal(rows[1].revoked, true);
  assert.ok(!('url' in rows[0]));
  assert.ok(!('canDownload' in rows[0]));
});

test('reading access exposes active DRM formats for an owned book', () => {
  const access = readingAccess(
    { id: 'ent-1', bookId: 'book-1', title: 'River Road', status: 'ACTIVE', formats: ['PDF', 'EPUB'] },
    [{ entitlementId: 'ent-1', formats: [{ format: 'PDF', packageVersionId: 'ver-1' }], packages: [{ format: 'PDF', status: 'READY' }] }],
  );
  assert.deepEqual(access.readFormats, [{ format: 'PDF', packageVersionId: 'ver-1' }]);
  assert.deepEqual(access.preparingFormats, ['EPUB']);
  assert.deepEqual(access.messages, []);
});

test('reading access reports queued DRM packages as preparing instead of hiding the book', () => {
  const access = readingAccess(
    { id: 'ent-2', bookId: 'book-2', title: 'Old Road', status: 'ACTIVE', formats: ['EPUB'] },
    [{ entitlementId: 'ent-2', formats: [], packages: [{ format: 'EPUB', status: 'PREPARING' }] }],
  );
  assert.deepEqual(access.readFormats, []);
  assert.deepEqual(access.preparingFormats, ['EPUB']);
  assert.match(access.messages[0], /Book is being prepared: the protected EPUB edition is not ready yet\./);
});

test('reading access names unavailable and restricted editions', () => {
  const access = readingAccess(
    { id: 'ent-3', bookId: 'book-3', title: 'Lost Road', status: 'ACTIVE', formats: ['PDF', 'EPUB'] },
    [{ entitlementId: 'ent-3', formats: [], packages: [
      { format: 'PDF', status: 'UNAVAILABLE' },
      { format: 'EPUB', status: 'RESTRICTED' },
    ] }],
  );
  assert.deepEqual(access.preparingFormats, []);
  assert.equal(access.messages.length, 2);
  assert.match(access.messages[0], /protected PDF edition is not available right now/);
  assert.match(access.messages[1], /Access to the protected EPUB edition is restricted/);
});

test('reading access explains a failed DRM library load without claiming preparation', () => {
  const access = readingAccess(
    { id: 'ent-4', bookId: 'book-4', title: 'Silent Road', status: 'ACTIVE', formats: ['PDF'] },
    [],
    'Network error',
  );
  assert.deepEqual(access.readFormats, []);
  assert.match(access.messages[0], /We could not load your reading access/);
  assert.equal(access.messages.some((message) => /being prepared/.test(message)), false);
});

test('reading access matches nested DRM items and exposes ready package-only formats', () => {
  const access = readingAccess(
    { id: 'ent-5', bookId: 'book-5', title: 'Bright Road', formats: ['PDF'] },
    [{ book: { id: 'book-5', title: 'Bright Road' }, formats: [], packages: [{ format: 'PDF', status: 'READY' }] }],
  );
  assert.deepEqual(access.readFormats.map((entry) => entry.format), ['PDF']);
  assert.deepEqual(access.preparingFormats, []);
});

test('reading access normalizes string DRM formats into readable entries', () => {
  const access = readingAccess(
    { id: 'ent-6', bookId: 'book-6', title: 'Stone Road', formats: ['EPUB'] },
    [{ bookId: 'book-6', formats: ['EPUB'] }],
  );
  assert.deepEqual(access.readFormats, [{ format: 'EPUB' }]);
  assert.deepEqual(access.preparingFormats, []);
});

test('inactive customer accounts are detected without blocking unknown statuses', () => {
  assert.equal(isInactiveAccount({ role: 'CUSTOMER', status: 'SUSPENDED' }), true);
  assert.equal(isInactiveAccount({ role: 'CUSTOMER', accountStatus: 'INACTIVE' }), true);
  assert.equal(isInactiveAccount({ role: 'CUSTOMER', isActive: false }), true);
  assert.equal(isInactiveAccount({ role: 'CUSTOMER', status: 'ACTIVE' }), false);
  assert.equal(isInactiveAccount({ role: 'CUSTOMER' }), false);
});

test('customers always land on their dashboard while other roles keep their homes', () => {
  assert.equal(homeFor({ role: 'CUSTOMER' }), ROUTES.customerDashboard);
  assert.equal(homeFor({ role: 'CUSTOMER' }, '/publishing/store?q=river'), ROUTES.customerDashboard);
  assert.equal(homeFor({ role: 'SELLER' }), ROUTES.sellerHome);
  assert.equal(homeFor({ role: 'ADMIN' }), ROUTES.adminHome);
});

test('DRM preparation statuses use customer-safe messages without stage percentages', () => {
  assert.equal(normalizeDrmPreparationStatus('queued'), 'QUEUED');
  assert.equal(normalizeDrmPreparationStatus('BUILDING'), 'BUILDING');
  assert.equal(normalizeDrmPreparationStatus('PREPARING'), 'BUILDING');
  assert.equal(normalizeDrmPreparationStatus('READY'), 'ACTIVE');
  assert.equal(normalizeDrmPreparationStatus('UNAVAILABLE'), 'UNAVAILABLE');
  assert.equal(normalizeDrmPreparationStatus('unknown'), '');
  assert.equal(drmPreparationMessage('QUEUED'), 'Waiting to prepare your book');
  assert.equal(drmPreparationMessage('BUILDING'), 'Preparing your secure book');
  assert.equal(drmPreparationMessage('ACTIVE'), 'Your book is ready to read');
  assert.equal(drmPreparationMessage('FAILED'), 'We encountered a problem preparing your book');
  assert.equal(drmPreparationMessage('UNAVAILABLE'), 'This edition is not available to read right now');
  assert.doesNotMatch(Object.values({ status: drmPreparationMessage('BUILDING') }).join(' '), /\d+\s*%/);
});

test('guest bootstrap maps only active access to ready and explicit DRM failure to failure', () => {
  assert.equal(guestDrmPreparationStatus({ available: true, status: 'ACTIVE' }), 'ACTIVE');
  assert.equal(guestDrmPreparationStatus({ available: false, status: 'QUEUED' }), 'BUILDING');
  assert.equal(guestDrmPreparationStatus(null, { response: { status: 409, data: { message: 'DRM package is not available' } } }), 'BUILDING');
  assert.equal(guestDrmPreparationStatus(null, { response: { status: 409, data: { message: 'DRM package failed' } } }), 'FAILED');
  assert.equal(guestDrmPreparationStatus(null, { response: { status: 503 } }), 'BUILDING');
});

test('library preparation summary polls preparing books and stops when ready or failed', () => {
  const row = { id: 'ent-1', bookId: 'book-1', title: 'River Road', status: 'ACTIVE', formats: ['EPUB'] };
  const preparing = drmPreparationSummary(row, [{ entitlementId: 'ent-1', formats: [], packages: [{ format: 'EPUB', status: 'PREPARING' }] }]);
  assert.equal(preparing.status, 'BUILDING');
  assert.equal(preparing.shouldPoll, true);
  assert.equal(preparing.formats[0].message, 'Preparing your secure book');

  const queued = drmPreparationSummary(row, [{ entitlementId: 'ent-1', formats: [], packages: [{ format: 'EPUB', status: 'QUEUED' }] }]);
  assert.equal(queued.status, 'QUEUED');
  assert.equal(queued.formats[0].message, 'Waiting to prepare your book');
  assert.equal(queued.shouldPoll, true);

  const ready = drmPreparationSummary(row, [{ entitlementId: 'ent-1', formats: [{ format: 'EPUB', packageVersionId: 'ver-1' }], packages: [{ format: 'EPUB', status: 'READY' }] }]);
  assert.equal(ready.status, 'ACTIVE');
  assert.equal(ready.shouldPoll, false);
  assert.deepEqual(ready.formats, []);

  const unavailable = drmPreparationSummary(row, [{ entitlementId: 'ent-1', formats: [], packages: [{ format: 'EPUB', status: 'UNAVAILABLE' }] }]);
  assert.equal(unavailable.status, 'UNAVAILABLE');
  assert.equal(unavailable.shouldPoll, false);
  assert.equal(unavailable.formats[0].message, 'This edition is not available to read right now');

  const failed = drmPreparationSummary(row, [{ entitlementId: 'ent-1', formats: [], packages: [{ format: 'EPUB', status: 'FAILED' }] }]);
  assert.equal(failed.status, 'FAILED');
  assert.equal(failed.shouldPoll, false);
  assert.equal(failed.formats[0].message, 'We encountered a problem preparing your book');

  const errored = drmPreparationSummary(row, [], 'Network error');
  assert.equal(errored.status, '');
  assert.equal(errored.shouldPoll, false);
});

test('aggregate preparation status stops only on ready or failed', () => {
  assert.equal(aggregateDrmPreparationStatus([]), '');
  assert.equal(aggregateDrmPreparationStatus(['QUEUED', 'QUEUED']), 'QUEUED');
  assert.equal(aggregateDrmPreparationStatus(['QUEUED', 'BUILDING']), 'BUILDING');
  assert.equal(aggregateDrmPreparationStatus(['ACTIVE', 'BUILDING']), 'BUILDING');
  assert.equal(aggregateDrmPreparationStatus(['ACTIVE', 'READY']), 'ACTIVE');
  assert.equal(aggregateDrmPreparationStatus(['BUILDING', 'UNAVAILABLE']), 'UNAVAILABLE');
  assert.equal(aggregateDrmPreparationStatus(['BUILDING', 'FAILED']), 'FAILED');
});

test('customer DRM status is derived from the protected library for a specific format', () => {
  const row = { id: '', bookId: 'book-1', title: 'River Road', formats: ['PDF', 'EPUB'] };
  const items = [{ entitlementId: 'ent-1', bookId: 'book-1', formats: [{ format: 'PDF' }], packages: [
    { format: 'PDF', status: 'READY' },
    { format: 'EPUB', status: 'PREPARING' },
  ] }];
  assert.equal(customerDrmPreparationStatus(items, row, 'PDF'), 'ACTIVE');
  assert.equal(customerDrmPreparationStatus(items, row, 'EPUB'), 'BUILDING');
  assert.equal(customerDrmPreparationStatus([], row, 'EPUB'), 'BUILDING');
});

test('library normalization preserves archive state without changing purchase status', () => {
  const rows = normalizeLibrary({ data: [
    { id: 'ent_a', status: 'ACTIVE', archived: true, archivedAt: '2026-02-01T00:00:00.000Z', book: { title: 'Book A', authorName: 'Author' } },
    { id: 'ent_b', status: 'ACTIVE', archivedAt: null, book: { title: 'Book B', authorName: 'Author' } },
  ] });

  assert.equal(rows[0].archived, true);
  assert.equal(rows[0].archivedAt, '2026-02-01T00:00:00.000Z');
  assert.equal(rows[0].status, 'ACTIVE');
  assert.equal(rows[1].archived, false);
  assert.equal(rows[1].archivedAt, null);
});

test('archive view params and row removal keep library scoping explicit', () => {
  assert.deepEqual(libraryArchiveParams(false), { archived: false });
  assert.deepEqual(libraryArchiveParams(true), { archived: true });

  const rows = [{ id: 'ent_a' }, { id: 'ent_b' }];
  assert.deepEqual(removeLibraryRow(rows, { id: 'ent_a' }).map((row) => row.id), ['ent_b']);
  assert.deepEqual(removeLibraryRow(rows, { data: { id: 'ent_b' } }).map((row) => row.id), ['ent_a']);
  assert.deepEqual(removeLibraryRow(rows, {}), rows);
  assert.deepEqual(rows.map((row) => row.id), ['ent_a', 'ent_b']);
  assert.equal(ROUTES.customerArchive, '/publishing/library/archive');
});
