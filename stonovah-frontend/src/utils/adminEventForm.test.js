import assert from 'node:assert/strict';
import test from 'node:test';
import {
  adminEventPayload,
  adminEventToForm,
  adminTierBody,
  emptyAdminEventForm,
  emptyAdminTier,
  validateAdminEventForm,
} from './adminEventForm.js';

const start = new Date(Date.now() + 86400000 * 30).toISOString();
const end = new Date(Date.now() + 86400000 * 31).toISOString();
const templates = [{ id: 'tpl_1', isActive: true }, { id: 'tpl_off', isActive: false }];

const validForm = () => ({
  ...emptyAdminEventForm(),
  title: 'Lagos Summer Gala',
  description: 'A night of live music',
  posterUrl: 'https://res.cloudinary.com/demo/image/upload/poster.jpg',
  venue: 'Eko Convention Centre',
  venueAddress: 'Lagos',
  startAt: start,
  endAt: end,
  ticketTemplateId: 'tpl_1',
  tiers: [
    { key: 'a', id: null, name: 'VIP', slug: 'vip-gala', price: '25000', quantity: '50' },
    { key: 'b', id: null, name: 'General', slug: '', price: '0', quantity: '100' },
  ],
});

test('empty form and tier defaults are valid starting points', () => {
  const f = emptyAdminEventForm();
  assert.equal(f.title, '');
  assert.equal(f.tiers.length, 0);
  assert.ok(emptyAdminTier().key.startsWith('local-'));
});

test('draft validation requires title and valid dates only when provided', () => {
  assert.equal(validateAdminEventForm(emptyAdminEventForm()).valid, false);
  assert.match(validateAdminEventForm(emptyAdminEventForm()).errors.title, /at least 3/);

  const draft = { ...emptyAdminEventForm(), title: 'Draft Event', startAt: start, endAt: end };
  assert.equal(validateAdminEventForm(draft).valid, true);
  assert.equal(validateAdminEventForm({ ...draft, endAt: start }).valid, false);
});

test('publish validation enforces venue, future start, tiers and active template', () => {
  const minimal = { ...emptyAdminEventForm(), title: 'Publish Me' };
  const res = validateAdminEventForm(minimal, { publish: true, templates });
  assert.equal(res.valid, false);
  assert.ok(res.errors.venue);
  assert.ok(res.errors.startAt);
  assert.ok(res.errors.tiers);
  assert.ok(res.errors.ticketTemplateId);

  assert.equal(validateAdminEventForm(validForm(), { publish: true, templates }).valid, true);
  assert.ok(validateAdminEventForm({ ...validForm(), ticketTemplateId: 'tpl_off' }, { publish: true, templates }).errors.ticketTemplateId);
  assert.ok(validateAdminEventForm({ ...validForm(), startAt: new Date(Date.now() - 3600000).toISOString() }, { publish: true, templates }).errors.startAt);
});

test('slug, image URL and ticket tier validation reject invalid input', () => {
  const f = validForm();
  assert.ok(validateAdminEventForm({ ...f, slug: 'admin' }).errors.slug);
  assert.ok(validateAdminEventForm({ ...f, posterUrl: 'javascript:alert(1)' }).errors.posterUrl);
  assert.ok(validateAdminEventForm({ ...f, description: 'x'.repeat(5001) }).errors.description);

  const badTier = { key: 'x', name: '', price: '-5', quantity: '0', slug: 'manage' };
  const res = validateAdminEventForm({ ...f, tiers: [badTier] });
  assert.ok(res.tierErrors.x.name);
  assert.ok(res.tierErrors.x.price);
  assert.ok(res.tierErrors.x.quantity);
  assert.ok(res.tierErrors.x.slug);

  const duplicate = validateAdminEventForm({ ...f, tiers: [
    { key: '1', name: 'A', price: '100', quantity: '1', slug: 'same-slug' },
    { key: '2', name: 'B', price: '100', quantity: '1', slug: 'same-slug' },
  ] });
  assert.ok(duplicate.tierErrors['2'].slug);
});

test('payload maps naira prices, normalizes slugs and omits empty optional fields', () => {
  const f = validForm();
  f.slug = '';
  const payload = adminEventPayload(f, { publish: false });
  assert.equal(payload.title, 'Lagos Summer Gala');
  assert.equal(payload.slug, 'lagos-summer-gala');
  assert.equal(payload.startAt, start);
  assert.equal(payload.endAt, end);
  assert.equal(payload.ticketTemplateId, 'tpl_1');
  assert.equal(payload.tiers[0].price, 25000);
  assert.equal(payload.tiers[0].slug, 'vip-gala');
  assert.equal(payload.tiers[1].price, 0);
  assert.equal(payload.tiers[1].isFree, true);
  assert.equal(Object.hasOwn(payload, 'venueAddress'), true);

  const noTemplate = adminEventPayload({ ...f, ticketTemplateId: '' }, { editing: true });
  assert.equal(noTemplate.ticketTemplateId, null);
  assert.deepEqual(adminTierBody({ name: 'Free', price: '', quantity: '10', slug: ' Free Pass ' }), {
    name: 'Free', price: 0, quantity: 10, isFree: true, slug: 'free-pass',
  });
});

test('adminEventToForm converts kobo tiers and dates back to editable form values', () => {
  const form = adminEventToForm({
    title: 'Existing',
    slug: 'existing',
    startAt: start,
    endAt: end,
    feeHandling: 'BUYER_ADDED',
    ticketTemplateId: 'tpl_1',
    tiers: [{ id: 'tier_1', name: 'VIP', slug: 'vip', price: 2500000, quantity: 40, quantitySold: 0 }],
  });
  assert.equal(form.feeHandling, 'BUYER_ADDED');
  assert.equal(form.tiers[0].price, '25000');
  assert.equal(form.tiers[0].quantity, '40');
  assert.equal(form.tiers[0].id, 'tier_1');
  assert.equal(form.startAt, toLocal(start));
});

function toLocal(iso) {
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
