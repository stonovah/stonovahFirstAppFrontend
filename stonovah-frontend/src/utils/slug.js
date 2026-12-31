export const EVENT_RESERVED_SLUGS = new Set([
  'admin', 'api', 'about', 'assets', 'auth', 'browse', 'calendar', 'categories',
  'category', 'checkout', 'contact', 'coordination', 'create', 'dashboard',
  'edit', 'events', 'feedback', 'health', 'home', 'livestream', 'login', 'media',
  'mine', 'new', 'organiser', 'organizer', 'organiser-dashboard', 'past',
  'past-events', 'portfolio', 'pricing', 'privacy', 'public', 'register',
  'request-service', 'search', 'settings', 'share', 'signin', 'signup',
  'terms', 'ticket', 'tickets', 'ticket-templates', 'ticketing',
]);

export const TICKET_RESERVED_SLUGS = new Set([
  'admin', 'api', 'by-slug', 'checkout', 'create', 'edit', 'manage', 'new',
  'public', 'slug-check', 'waitlist',
]);

export const normalizeSlug = (value) =>
  String(value ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 80)
    .replace(/-+$/g, '');

export const slugFromTitle = (title, fallback = 'event') => {
  const clean = normalizeSlug(title);
  return clean.length >= 3 ? clean : normalizeSlug(fallback) || 'event';
};

export const slugError = (value, reserved = EVENT_RESERVED_SLUGS) => {
  const slug = normalizeSlug(value);
  if (!slug) return 'Enter a URL slug (3-80 lowercase letters, numbers and hyphens)';
  if (slug.length < 3) return 'Slug must be at least 3 characters';
  if (slug.length > 80) return 'Slug must be 80 characters or fewer';
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return 'Use lowercase letters, numbers and single hyphens only';
  if (reserved.has(slug)) return 'This URL is reserved by Stonovah. Choose a different slug.';
  return '';
};

export const eventUrl = (slug) => `/events/${encodeURIComponent(slug || '')}`;
export const ticketUrl = (eventSlug, ticketSlug) =>
  `/events/${encodeURIComponent(eventSlug || '')}/tickets/${encodeURIComponent(ticketSlug || '')}`;

export const absoluteUrl = (path) => {
  if (typeof window === 'undefined') return `https://stonovah.com${path}`;
  return `${window.location.origin}${path}`;
};

export async function copyText(text) {
  if (navigator?.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  return false;
}
