import { EVENT_RESERVED_SLUGS, TICKET_RESERVED_SLUGS, normalizeSlug, slugError, slugFromTitle } from './slug.js';

export const ADMIN_EVENT_CATEGORIES = [
  'Orchestral / Live Concert',
  'Festival / Outdoor',
  'Private Showcase',
];

const FEE_OPTIONS = ['ORGANIZER_ABSORBED', 'BUYER_ADDED'];
let tierCounter = 0;

export const koboToNaira = (kobo) => (Number(kobo) || 0) / 100;

export const toLocalDateTime = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

export const emptyAdminTier = () => ({
  key: `local-${Date.now()}-${tierCounter++}`,
  id: null,
  name: '',
  slug: '',
  price: '',
  quantity: '',
});

export const emptyAdminEventForm = () => ({
  title: '',
  slug: '',
  description: '',
  posterUrl: '',
  category: ADMIN_EVENT_CATEGORIES[0],
  venue: '',
  venueAddress: '',
  startAt: '',
  endAt: '',
  feeHandling: 'ORGANIZER_ABSORBED',
  ticketTemplateId: '',
  tiers: [],
});

export const adminEventToForm = (event = {}) => ({
  title: event.title || '',
  slug: event.slug || '',
  description: event.description || '',
  posterUrl: event.posterUrl || '',
  category: event.category || ADMIN_EVENT_CATEGORIES[0],
  venue: event.venue || '',
  venueAddress: event.venueAddress || '',
  startAt: toLocalDateTime(event.startAt),
  endAt: toLocalDateTime(event.endAt),
  feeHandling: FEE_OPTIONS.includes(event.feeHandling) ? event.feeHandling : 'ORGANIZER_ABSORBED',
  ticketTemplateId: event.ticketTemplateId || '',
  tiers: (event.tiers || []).map((t) => ({
    key: t.id,
    id: t.id,
    name: t.name || '',
    slug: t.slug || '',
    price: String(koboToNaira(t.price)),
    quantity: String(t.quantity ?? ''),
  })),
});

const clean = (v) => (typeof v === 'string' ? v.trim() : '');

export const adminTierBody = (t) => ({
  name: clean(t.name),
  price: Number(t.price) || 0,
  quantity: Number(t.quantity),
  isFree: Number(t.price) === 0,
  ...(clean(t.slug) ? { slug: normalizeSlug(t.slug) } : {}),
});

export const adminEventPayload = (form, { publish = false, editing = false } = {}) => {
  const payload = {
    title: clean(form.title),
    description: clean(form.description),
    posterUrl: clean(form.posterUrl) || undefined,
    category: clean(form.category),
    venue: clean(form.venue),
    venueAddress: clean(form.venueAddress),
    startAt: form.startAt ? new Date(form.startAt).toISOString() : undefined,
    endAt: form.endAt ? new Date(form.endAt).toISOString() : undefined,
    feeHandling: form.feeHandling,
    tiers: (form.tiers || []).map(adminTierBody),
    publish,
  };
  const slug = normalizeSlug(form.slug || (editing ? '' : slugFromTitle(form.title)));
  if (slug) payload.slug = slug;
  if (form.ticketTemplateId) payload.ticketTemplateId = form.ticketTemplateId;
  else if (editing) payload.ticketTemplateId = null;
  return Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== undefined));
};

export const validateAdminTier = (t, seenSlugs = new Set()) => {
  const errors = {};
  if (!clean(t.name)) errors.name = 'Enter a ticket name';
  else if (t.name.trim().length > 80) errors.name = 'Name must be 80 characters or fewer';

  const price = Number(t.price);
  if (t.price === '' || t.price === null || Number.isNaN(price) || price < 0) {
    errors.price = 'Enter a valid price (0 for free)';
  }
  const qty = Number(t.quantity);
  if (t.quantity === '' || !Number.isInteger(qty) || qty < 1 || qty > 1_000_000) {
    errors.quantity = 'Quantity must be a whole number between 1 and 1,000,000';
  }
  const slug = normalizeSlug(t.slug || '');
  if (slug) {
    const err = slugError(slug, TICKET_RESERVED_SLUGS);
    if (err) errors.slug = err;
    else if (seenSlugs.has(slug)) errors.slug = 'Duplicate ticket URL slug';
  }
  return errors;
};

export const validateAdminEventForm = (form, { publish = false, templates = [] } = {}) => {
  const errors = {};
  const now = Date.now();

  if (clean(form.title).length < 3) errors.title = 'Enter an event title (at least 3 characters)';
  else if (form.title.trim().length > 120) errors.title = 'Title must be 120 characters or fewer';

  const slug = normalizeSlug(form.slug || '');
  if (slug) {
    const err = slugError(slug, EVENT_RESERVED_SLUGS);
    if (err) errors.slug = err;
  }
  if (clean(form.description).length > 5000) errors.description = 'Description must be 5000 characters or fewer';
  if (clean(form.posterUrl)) {
    try {
      const parsed = new URL(form.posterUrl.trim());
      if (!['https:', 'http:'].includes(parsed.protocol)) errors.posterUrl = 'Use an HTTPS image URL';
    } catch {
      errors.posterUrl = 'Enter a valid image URL';
    }
  }
  if (clean(form.category).length > 80) errors.category = 'Category must be 80 characters or fewer';
  if (clean(form.venue).length > 200) errors.venue = 'Venue must be 200 characters or fewer';
  if (clean(form.venueAddress).length > 300) errors.venueAddress = 'Address must be 300 characters or fewer';
  if (!FEE_OPTIONS.includes(form.feeHandling)) errors.feeHandling = 'Choose a service fee option';

  const start = form.startAt ? new Date(form.startAt).getTime() : NaN;
  const end = form.endAt ? new Date(form.endAt).getTime() : NaN;
  if (form.startAt && Number.isNaN(start)) errors.startAt = 'Enter a valid start date and time';
  if (form.endAt && Number.isNaN(end)) errors.endAt = 'Enter a valid end date and time';
  if (!Number.isNaN(start) && !Number.isNaN(end) && end <= start) errors.endAt = 'End time must be after the start time';

  const tierErrors = {};
  const seenSlugs = new Set();
  for (const t of form.tiers || []) {
    const err = validateAdminTier(t, seenSlugs);
    if (Object.keys(err).length) tierErrors[t.key] = err;
    const s = normalizeSlug(t.slug || '');
    if (s) seenSlugs.add(s);
  }

  if (publish) {
    if (!clean(form.venue)) errors.venue = 'A venue or online meeting link is required to publish';
    if (!form.startAt || !form.endAt) errors.startAt = 'Start and end times are required to publish';
    else if (start <= now) errors.startAt = 'Start time must be in the future';
    if (!(form.tiers || []).length) errors.tiers = 'Add at least one ticket type to publish';
    const active = new Set((templates || []).filter((t) => t.isActive).map((t) => t.id));
    if (!form.ticketTemplateId || !active.has(form.ticketTemplateId)) {
      errors.ticketTemplateId = 'Select a published ticket template to publish';
    }
  }

  return {
    errors,
    tierErrors,
    valid: !Object.keys(errors).length && !Object.keys(tierErrors).length,
  };
};
