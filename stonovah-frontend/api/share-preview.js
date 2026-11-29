const DEFAULT_API_BASE = 'https://stonovah-api-staging.onrender.com';
const SHARE_LOGO_PATH = '/stonovah-share.png';

const PRIVATE_PATH_PREFIXES = [
  '/admin',
  '/seller',
  '/checkout',
  '/login',
  '/forgot-password',
  '/reset-password',
  '/accept-invite',
  '/organizer',
  '/organiser-dashboard',
  '/my-events',
  '/create-event',
  '/publishing/library',
  '/publishing/account',
  '/publishing/sell',
  '/publishing/quote',
  '/publishing/request/confirmation',
  '/publishing/store/order',
  '/publishing/store/return',
  '/publishing/store/checkout',
  '/production/proposal',
  '/production/shortlist',
  '/production/pitch',
  '/production/update',
  '/production/build-package',
  '/production/request',
];

const STATIC_EVENT_PAGES = new Set(['past', 'coordination', 'livestream', 'media', 'ticketing']);

const CONTENT_ROUTES = [
  { pattern: /^\/events\/past\/([^/]+)$/, type: 'past-event' },
  { pattern: /^\/events\/([^/]+)$/, type: 'event', excluded: STATIC_EVENT_PAGES },
  { pattern: /^\/publishing\/store\/books\/([^/]+)$/, type: 'book' },
  { pattern: /^\/publishing\/store\/authors\/([^/]+)$/, type: 'author' },
  { pattern: /^\/production\/services\/([^/]+)$/, type: 'production-service' },
  { pattern: /^\/production\/types\/([^/]+)$/, type: 'production-type' },
  { pattern: /^\/production\/(?:projects|past)\/([^/]+)$/, type: 'production-project' },
];

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function normalizeSharePath(rawValue) {
  if (typeof rawValue !== 'string') return null;

  let decoded;
  try {
    decoded = decodeURIComponent(rawValue);
  } catch {
    return null;
  }

  decoded = decoded.split(/[?#]/)[0];
  if (!decoded) decoded = '/';
  if (decoded.includes('\\')) return null;
  if (!decoded.startsWith('/')) decoded = `/${decoded}`;

  const segments = decoded.split('/').filter(Boolean);
  if (segments.some((segment) => segment === '.' || segment === '..')) return null;
  return `/${segments.join('/')}`;
}

export function isPrivateSharePath(path) {
  return PRIVATE_PATH_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

export function mapSharePath(rawPath) {
  const path = normalizeSharePath(rawPath);
  if (!path || isPrivateSharePath(path)) return null;

  for (const route of CONTENT_ROUTES) {
    const match = path.match(route.pattern);
    if (!match) continue;
    if (route.excluded?.has(match[1])) continue;
    return { type: route.type, identifier: match[1] };
  }

  return { type: 'page', path };
}

function firstHeader(value) {
  if (Array.isArray(value)) return value[0];
  if (typeof value === 'string') return value.split(',')[0].trim();
  return null;
}

export function buildCanonicalUrl(headers = {}, path) {
  const authority = firstHeader(headers['x-forwarded-host']) || firstHeader(headers.host) || process.env.VERCEL_URL;
  if (!authority) return null;

  const host = authority.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const protocol = firstHeader(headers['x-forwarded-proto']) || (host.includes('localhost') ? 'http' : 'https');

  try {
    return new URL(path, `${protocol}://${host}`).toString();
  } catch {
    return null;
  }
}

function rootUrl(canonicalUrl) {
  if (!canonicalUrl) return '/';
  const url = new URL(canonicalUrl);
  return `${url.origin}/`;
}

function backendBaseUrl() {
  const configured =
    process.env.SHARE_PREVIEW_API_URL || process.env.VITE_API_URL || DEFAULT_API_BASE;
  return configured.replace(/\/+$/, '').replace(/\/api$/, '');
}

function renderFallbackHtml({ canonicalUrl, imageUrl, title, description, noindex = false }) {
  const root = rootUrl(canonicalUrl);
  const safeTitle = escapeHtml(title || 'Stonovah | Stonovah');
  const safeDescription = escapeHtml(description || 'Events, publishing, and production work by Stonovah.');
  const safeCanonicalUrl = escapeHtml(canonicalUrl || root);
  const safeImageUrl = escapeHtml(imageUrl);

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${safeTitle}</title>
  <meta name="description" content="${safeDescription}">
  <meta name="robots" content="${noindex ? 'noindex,nofollow' : 'index,follow'}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Stonovah">
  <meta property="og:title" content="${safeTitle}">
  <meta property="og:description" content="${safeDescription}">
  <meta property="og:url" content="${safeCanonicalUrl}">
  <meta property="og:image" content="${safeImageUrl}">
  <meta property="og:image:secure_url" content="${safeImageUrl}">
  <meta property="og:image:alt" content="Stonovah preview image">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${safeTitle}">
  <meta name="twitter:description" content="${safeDescription}">
  <meta name="twitter:url" content="${safeCanonicalUrl}">
  <meta name="twitter:image" content="${safeImageUrl}">
  <meta name="twitter:image:alt" content="Stonovah preview image">
  <link rel="canonical" href="${safeCanonicalUrl}">
</head>
<body>
  <main>
    <h1>${safeTitle}</h1>
    <p>${safeDescription}</p>
    <p><a href="${safeCanonicalUrl}">Continue to Stonovah</a></p>
  </main>
</body>
</html>`;
}

function sendHtml(res, status, html, cacheControl = 'no-store') {
  res.status(status);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', cacheControl);
  res.send(html);
}

function pathFromRequest(req) {
  const queryPath = req.query?.path;
  if (typeof queryPath === 'string') return queryPath;
  if (Array.isArray(queryPath)) return queryPath.join('/');

  try {
    return new URL(req.url || '/', 'http://localhost').searchParams.get('path') || '/';
  } catch {
    return '/';
  }
}

export default async function handler(req, res) {
  const path = normalizeSharePath(pathFromRequest(req));
  const canonicalUrl = path ? buildCanonicalUrl(req.headers, path) : null;
  const imageUrl = buildCanonicalUrl(req.headers, SHARE_LOGO_PATH) || `${rootUrl(canonicalUrl)}${SHARE_LOGO_PATH.slice(1)}`;

  if (!path || isPrivateSharePath(path)) {
    sendHtml(
      res,
      404,
      renderFallbackHtml({
        canonicalUrl: rootUrl(canonicalUrl),
        imageUrl,
        noindex: true,
      }),
    );
    return;
  }

  const mapped = mapSharePath(path);
  const targetPath = mapped.type === 'page'
    ? `/share/page/${path.split('/').filter(Boolean).map(encodeURIComponent).join('/')}`
    : `/share/${mapped.type}/${encodeURIComponent(mapped.identifier)}`;
  const target = `${backendBaseUrl()}${targetPath}?url=${encodeURIComponent(canonicalUrl || '')}`;

  try {
    const upstream = await fetch(target, {
      headers: { 'user-agent': firstHeader(req.headers['user-agent']) || 'StonovahSharePreview/1.0' },
      signal: AbortSignal.timeout(8000),
    });
    const html = await upstream.text();
    res.status(upstream.status);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader(
      'Cache-Control',
      upstream.headers.get('cache-control') || 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
    );
    const lastModified = upstream.headers.get('last-modified');
    if (lastModified) res.setHeader('Last-Modified', lastModified);
    res.send(html);
  } catch {
    sendHtml(
      res,
      200,
      renderFallbackHtml({
        canonicalUrl,
        imageUrl,
      }),
      'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
    );
  }
}
