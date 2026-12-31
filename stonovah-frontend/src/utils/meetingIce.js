export const DEFAULT_STUN_URLS = [
  'stun:stun.l.google.com:19302',
  'stun:stun1.l.google.com:19302',
];

export const DEFAULT_ICE_SERVERS = DEFAULT_STUN_URLS.map((urls) => ({ urls }));

const ICE_URL = /^(?:stun|turn|turns):[^\s/?#@]+(?::\d{1,5})?(?:\?[^\s#]*)?$/i;

function validUrl(value) {
  return typeof value === 'string' && ICE_URL.test(value.trim());
}

export function normalizeIceServers(value) {
  if (!Array.isArray(value)) return DEFAULT_ICE_SERVERS;
  const seen = new Set();
  const servers = [];
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') continue;
    const urls = Array.isArray(entry.urls) ? entry.urls : [entry.urls];
    const clean = urls.filter(validUrl);
    if (!clean.length) continue;
    const key = clean.join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    const server = { urls: clean.length === 1 ? clean[0] : clean };
    if (typeof entry.username === 'string' && entry.username) server.username = entry.username;
    if (typeof entry.credential === 'string' && entry.credential) server.credential = entry.credential;
    servers.push(server);
  }
  return servers.length ? servers : DEFAULT_ICE_SERVERS;
}

export function buildIceConfig(value) {
  return { iceServers: normalizeIceServers(value) };
}

export function iceRefreshDelayMs(expiresAt, now = Date.now()) {
  const expiry = Number(expiresAt);
  if (!Number.isFinite(expiry) || expiry <= 0) return null;
  return Math.max(15_000, expiry - now - 60_000);
}
