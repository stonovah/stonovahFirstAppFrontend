export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;

const SORTS = new Set(['newest', 'price_asc', 'price_desc', 'title']);

const readParam = (params, key) => {
  const value = typeof params?.get === 'function' ? params.get(key) : params?.[key];
  return value == null ? '' : String(value);
};

const digits = (value) => String(value ?? '').replace(/\D/g, '');

export function parseStoreFilters(params = {}) {
  const sort = readParam(params, 'sort');
  const page = Number.parseInt(readParam(params, 'page'), 10);
  return {
    search: (readParam(params, 'search') || readParam(params, 'q') || '').trim(),
    genre: readParam(params, 'genre').trim(),
    minPrice: digits(readParam(params, 'minPrice')),
    maxPrice: digits(readParam(params, 'maxPrice')),
    sort: SORTS.has(sort) ? sort : 'newest',
    page: Number.isFinite(page) && page > 0 ? page : 1,
  };
}

export function storeApiParams(filters = {}, limit = 12) {
  const f = parseStoreFilters(filters);
  return {
    search: f.search,
    genre: f.genre,
    minPrice: f.minPrice,
    maxPrice: f.maxPrice,
    sort: f.sort,
    page: f.page,
    limit,
  };
}

export function storeUrlParams(filters = {}) {
  const f = parseStoreFilters(filters);
  const params = new URLSearchParams();
  if (f.search) params.set('q', f.search);
  if (f.genre) params.set('genre', f.genre);
  if (f.minPrice) params.set('minPrice', f.minPrice);
  if (f.maxPrice) params.set('maxPrice', f.maxPrice);
  if (f.sort !== 'newest') params.set('sort', f.sort);
  if (f.page > 1) params.set('page', String(f.page));
  return params;
}

export function hasStoreFilters(filters = {}) {
  const f = parseStoreFilters(filters);
  return !!(f.search || f.genre || f.minPrice || f.maxPrice);
}

const trimmed = (value) => (typeof value === 'string' ? value.trim() : '');

export function customerBuyerDetails(user = null) {
  const email = trimmed(user?.email).toLowerCase();
  const emailName = email ? email.split('@')[0].replace(/[._-]+/g, ' ').trim() : '';
  const name = [
    user?.name,
    user?.fullName,
    user?.customerName,
    user?.customerProfile?.name,
    user?.customerProfile?.fullName,
    user?.profile?.name,
    user?.profile?.fullName,
    emailName,
    'Reader',
  ].map(trimmed).find((value) => value.length >= 2) || 'Reader';
  return { name: name.slice(0, 120), email };
}

export function buildCheckoutPayload({ bookId, buyerName = '', buyerEmail = '', user = null } = {}) {
  if (!bookId) return null;
  const account = user?.role === 'CUSTOMER' ? customerBuyerDetails(user) : null;
  const suppliedName = String(buyerName).trim();
  const suppliedEmail = String(buyerEmail).trim().toLowerCase();
  const name = account && suppliedName.length < 2 ? account.name : suppliedName;
  const email = account && !EMAIL_RE.test(suppliedEmail) ? account.email : suppliedEmail;
  return {
    bookId: String(bookId).trim(),
    buyerName: name.slice(0, 120),
    buyerEmail: email,
  };
}

const status = (value) => String(value ?? '').trim().toLowerCase();

const VERDICTS = new Set(['paid', 'pending', 'failed', 'mismatch', 'unknown']);

export function paymentVerdict({ order = {}, verification = {} } = {}) {
  const paymentStatus = status(verification.status);
  const orderStatus = status(order.status);
  const verifiedOrder = String(verification.orderReference ?? '').trim().toLowerCase();
  const expectedOrder = String(order.reference ?? order.orderReference ?? '').trim().toLowerCase();

  if (verifiedOrder && expectedOrder && verifiedOrder !== expectedOrder) return 'mismatch';
  if (VERDICTS.has(paymentStatus)) return paymentStatus;
  if (orderStatus === 'paid') return 'paid';
  if (orderStatus === 'failed' || orderStatus === 'cancelled' || orderStatus === 'canceled') return 'failed';
  if (orderStatus === 'pending' || orderStatus === 'processing' || orderStatus === 'initialized') return 'pending';
  return 'unknown';
}

export function buildCustomerRegistration({ email = '', password = '' } = {}) {
  return {
    email: String(email).trim().toLowerCase(),
    password: String(password),
  };
}

export function buildClaimRequest({ email = '' } = {}) {
  return {
    email: String(email).trim().toLowerCase(),
  };
}

export const claimCode = (value) => digits(value);

export const isSixDigitCode = (value) => /^\d{6}$/.test(claimCode(value));

export function buildClaimVerification({ email = '', code = '' } = {}) {
  return {
    email: String(email).trim().toLowerCase(),
    code: claimCode(code),
  };
}

const INACTIVE_STATUSES = new Set(['INACTIVE', 'SUSPENDED', 'DEACTIVATED', 'DISABLED', 'BLOCKED']);

export function isInactiveAccount(user) {
  const value = String(user?.status ?? user?.accountStatus ?? user?.customerProfile?.status ?? user?.customer?.status ?? '').trim().toUpperCase();
  return INACTIVE_STATUSES.has(value)
    || user?.isActive === false
    || user?.active === false
    || user?.isSuspended === true
    || user?.suspended === true;
}

export function isRateLimited(error) {
  return error?.response?.status === 429;
}

export function retrySeconds(error) {
  if (!isRateLimited(error)) return null;
  const header = Number(error.response?.headers?.['retry-after']);
  const body = Number(error.response?.data?.retryAfter ?? error.response?.data?.retryAfterSeconds
    ?? error.response?.data?.data?.retryAfter ?? error.response?.data?.data?.retryAfterSeconds);
  const value = Number.isFinite(header) && header > 0 ? header : Number.isFinite(body) && body > 0 ? body : 60;
  return Math.min(Math.max(Math.ceil(value), 1), 3600);
}

export function claimMessage(kind, error = null) {
  if (isRateLimited(error)) {
    const seconds = retrySeconds(error);
    return `Too many attempts. Try again in ${seconds} second${seconds === 1 ? '' : 's'}.`;
  }
  if (error) {
    return kind === 'verify'
      ? 'That code could not be used. Please check it and try again.'
      : 'We could not send a code right now. Please try again.';
  }
  if (kind === 'request') return 'If those details match a purchase, a verification code is on its way.';
  if (kind === 'verify') return 'If that code is valid, your purchase has been added to your library.';
  return 'We could not complete that request. Please try again.';
}

export const libraryArchiveParams = (archived = false) => ({ archived: archived === true });

export function removeLibraryRow(rows, result) {
  const id = String(result?.id ?? result?.data?.id ?? result?.entitlementId ?? '');
  if (!id) return rows;
  return rows.filter((row) => row.id !== id);
}

const first = (...values) => values.find((value) => value !== undefined && value !== null && value !== '');

const UNAVAILABLE = new Set(['REVOKED', 'REFUNDED', 'EXPIRED', 'CANCELLED', 'CANCELED']);

export function normalizeLibrary(payload) {
  const rows = Array.isArray(payload)
    ? payload
    : payload?.data ?? payload?.entitlements ?? payload?.orders ?? payload?.books ?? [];
  if (!Array.isArray(rows)) return [];

  return rows.filter(Boolean).map((row, index) => {
    const book = row.book ?? {};
    const order = row.order ?? {};
    const statusValue = String(first(row.status, row.entitlementStatus, order.status, '')).trim().toUpperCase();
    const revoked = UNAVAILABLE.has(statusValue) || row.revoked === true || order.revoked === true;
    const archivedAt = row.archivedAt ?? book.archivedAt ?? null;
    const archived = row.archived === true || Boolean(archivedAt);
    return {
      id: first(row.entitlementId, row.id, order.id, `entitlement-${index + 1}`),
      bookId: first(row.bookId, book.id),
      title: first(row.title, row.bookTitle, book.title, 'Untitled book'),
      author: first(row.authorName, book.authorName, 'Unknown author'),
      coverUrl: first(row.coverUrl, book.coverUrl),
      slug: first(row.slug, book.slug),
      orderToken: first(row.orderToken, row.token, order.token),
      reference: first(row.reference, row.orderReference, order.reference),
      status: statusValue || 'UNKNOWN',
      revoked,
      archived,
      archivedAt,
      formats: row.formats ?? book.formats ?? [],
      expiresAt: first(row.expiresAt, order.expiresAt),
    };
  });
}

const DRM_STATUS_ALIASES = {
  QUEUED: 'QUEUED',
  PREPARING: 'BUILDING',
  BUILDING: 'BUILDING',
  ACTIVE: 'ACTIVE',
  READY: 'ACTIVE',
  FAILED: 'FAILED',
  UNAVAILABLE: 'UNAVAILABLE',
  RESTRICTED: 'RESTRICTED',
};

export const DRM_PREPARATION_MESSAGES = Object.freeze({
  QUEUED: 'Waiting to prepare your book',
  BUILDING: 'Preparing your secure book',
  ACTIVE: 'Your book is ready to read',
  FAILED: 'We encountered a problem preparing your book',
  UNAVAILABLE: 'This edition is not available to read right now',
  RESTRICTED: 'Access to this edition is restricted',
});

export function normalizeDrmPreparationStatus(value) {
  const key = String(value ?? '').trim().toUpperCase();
  return DRM_STATUS_ALIASES[key] || '';
}

export function drmPreparationMessage(status) {
  return DRM_PREPARATION_MESSAGES[normalizeDrmPreparationStatus(status)] || '';
}

export function guestDrmPreparationStatus(response, error = null) {
  if (response?.status === 'ACTIVE' || response?.available === true) return 'ACTIVE';
  const message = String(error?.response?.data?.message || error?.message || '').toLowerCase();
  if (Number(error?.response?.status) === 409 && message.includes('failed')) return 'FAILED';
  return 'BUILDING';
}

const formatName = (value) => String(value?.format ?? value ?? '').trim().toUpperCase();

const accessMessage = (format, status) => {
  const key = normalizeDrmPreparationStatus(status);
  if (key === 'FAILED') return `The protected ${format} edition could not be prepared.`;
  if (key === 'UNAVAILABLE') return `The protected ${format} edition is not available right now.`;
  if (key === 'RESTRICTED') return `Access to the protected ${format} edition is restricted.`;
  return `Book is being prepared: the protected ${format} edition is not ready yet.`;
};

const idValue = (value) => String(value ?? '').trim();
const titleValue = (value) => String(value ?? '').trim().toLowerCase();

const matchesDrmItem = (item, row) => {
  const entitlementId = idValue(first(item?.entitlementId, item?.entitlement?.id, item?.id));
  const bookId = idValue(first(item?.bookId, item?.book?.id));
  const title = titleValue(first(item?.title, item?.book?.title));
  return (entitlementId && entitlementId === idValue(row?.id))
    || (bookId && bookId === idValue(row?.bookId))
    || (title && title === titleValue(row?.title));
};

const formatEntry = (value) => {
  const name = formatName(value);
  if (!name) return null;
  return value && typeof value === 'object' ? value : { format: name };
};

export function readingAccess(row, drmItems = [], readerError = '') {
  const item = drmItems.find((x) => matchesDrmItem(x, row));
  const packages = Array.isArray(item?.packages) ? item.packages : [];
  const readyPackages = packages
    .filter((x) => normalizeDrmPreparationStatus(x?.status) === 'ACTIVE')
    .map((x) => ({ format: formatName(x), packageVersionId: first(x?.packageVersionId, x?.versionId) }))
    .filter((x) => x.format);
  const readFormats = [];
  const readNames = new Set();
  for (const value of [...(Array.isArray(item?.formats) ? item.formats : []), ...readyPackages]) {
    const entry = formatEntry(value);
    if (!entry) continue;
    const name = formatName(entry);
    if (readNames.has(name)) continue;
    readNames.add(name);
    readFormats.push(entry);
  }
  const sourceNames = (Array.isArray(row?.formats) ? row.formats : []).map(formatName).filter(Boolean);
  const packageNames = packages.map((x) => formatName(x));
  const allNames = [...new Set([...sourceNames, ...packageNames])];
  const blockedFormats = new Set(packages
    .filter((x) => ['FAILED', 'UNAVAILABLE', 'RESTRICTED'].includes(normalizeDrmPreparationStatus(x?.status)))
    .map((x) => formatName(x)));
  const preparingFormats = allNames.filter((name) => !readNames.has(name) && !blockedFormats.has(name));
  const messages = packages
    .filter((x) => ['FAILED', 'UNAVAILABLE', 'RESTRICTED'].includes(normalizeDrmPreparationStatus(x?.status)))
    .map((x) => accessMessage(formatName(x), normalizeDrmPreparationStatus(x.status)));
  if (!messages.length && !readFormats.length && preparingFormats.length) {
    messages.push(...preparingFormats.map((name) => accessMessage(name, 'PREPARING')));
  }
  if (readerError && !readFormats.length) return { item, readFormats, preparingFormats, packages, messages: ['We could not load your reading access. Please refresh and try again.'] };
  return { item, readFormats, preparingFormats, packages, messages };
}

export function drmPreparationSummary(row, drmItems = [], readerError = '') {
  const access = readingAccess(row, drmItems, readerError);
  if (readerError && !access.readFormats.length) {
    return { status: '', formats: [], shouldPoll: false, messages: access.messages, access };
  }
  const blockedFormats = new Set(access.packages
    .filter((x) => ['FAILED', 'UNAVAILABLE', 'RESTRICTED'].includes(normalizeDrmPreparationStatus(x?.status)))
    .map((x) => formatName(x)));
  const names = [...new Set([
    ...(Array.isArray(row?.formats) ? row.formats : []).map(formatName).filter(Boolean),
    ...access.packages.map((x) => formatName(x)).filter(Boolean),
  ])];
  const formats = names.map((name) => {
    const ready = access.readFormats.some((x) => formatName(x) === name);
    const pkg = access.packages.find((x) => formatName(x) === name);
    const status = ready ? 'ACTIVE' : (normalizeDrmPreparationStatus(pkg?.status) || (blockedFormats.has(name) ? '' : 'BUILDING'));
    return { format: name, status, message: drmPreparationMessage(status) };
  }).filter((entry) => entry.status && entry.status !== 'ACTIVE');
  const statuses = formats.map((entry) => entry.status);
  const status = statuses.includes('FAILED') ? 'FAILED'
    : statuses.includes('RESTRICTED') ? 'RESTRICTED'
      : statuses.includes('UNAVAILABLE') ? 'UNAVAILABLE'
        : statuses.includes('BUILDING') ? 'BUILDING'
          : statuses.includes('QUEUED') ? 'QUEUED'
            : access.readFormats.length ? 'ACTIVE' : '';
  return { status, formats, shouldPoll: status === 'QUEUED' || status === 'BUILDING', messages: access.messages, access };
}

export function aggregateDrmPreparationStatus(statuses = []) {
  const list = statuses.map(normalizeDrmPreparationStatus).filter(Boolean);
  if (list.length === 0) return '';
  if (list.includes('FAILED')) return 'FAILED';
  if (list.includes('RESTRICTED')) return 'RESTRICTED';
  if (list.includes('UNAVAILABLE')) return 'UNAVAILABLE';
  if (list.every((value) => value === 'ACTIVE')) return 'ACTIVE';
  if (list.every((value) => value === 'QUEUED')) return 'QUEUED';
  return 'BUILDING';
}

export function customerDrmPreparationStatus(items, row, format) {
  const summary = drmPreparationSummary(row, items);
  const wanted = formatName(format);
  const entry = summary.formats.find((x) => x.format === wanted);
  if (entry) return entry.status;
  const matched = summary.access.packages.find((x) => formatName(x) === wanted);
  const known = normalizeDrmPreparationStatus(matched?.status);
  if (known) return known;
  return summary.status && summary.status !== 'RESTRICTED' ? summary.status : 'BUILDING';
}
