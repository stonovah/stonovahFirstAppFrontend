import test from 'node:test';
import assert from 'node:assert/strict';
import { formatKobo, nairaToKobo, displayDayRate, buildTalentQuery, suggestedBookingKobo, koboToInput } from './talentMoney.js';

test('formatKobo handles strings, numbers, remainders and null', () => {
  assert.equal(formatKobo('33000000'), '₦330,000');
  assert.equal(formatKobo(15000000), '₦150,000');
  assert.equal(formatKobo('10050'), '₦100.50');
  assert.equal(formatKobo(null), '—');
  assert.equal(formatKobo('abc'), '—');
  assert.equal(formatKobo('1000', { currency: 'USD' }), 'USD 10');
});

test('nairaToKobo parses user input', () => {
  assert.equal(nairaToKobo('850,000'), 85000000);
  assert.equal(nairaToKobo('1.5'), 150);
  assert.equal(nairaToKobo('x'), null);
});

test('displayDayRate hides when not visible', () => {
  assert.equal(displayDayRate({ rateVisible: false, rates: { dayKobo: 1 } }), 'Request rate');
  assert.equal(displayDayRate({ rateVisible: true, rates: { dayKobo: 85000000 } }), '₦850,000');
  assert.equal(displayDayRate({ rateVisible: true, rates: {} }), 'Request rate');
});

test('suggestedBookingKobo uses day rate and date span', () => {
  const talent = { rates: { dayKobo: 85000000 } };
  assert.equal(suggestedBookingKobo(talent), 85000000);
  assert.equal(suggestedBookingKobo(talent, '2026-12-01T10:00:00.000Z', '2026-12-01T12:00:00.000Z'), 85000000);
  assert.equal(suggestedBookingKobo(talent, '2026-12-01T10:00:00.000Z', '2026-12-03T10:00:00.000Z'), 170000000);
  assert.equal(suggestedBookingKobo(talent, '2026-12-03T10:00:00.000Z', '2026-12-01T10:00:00.000Z'), 85000000);
  assert.equal(suggestedBookingKobo({ rates: {} }), null);
});

test('koboToInput returns editable naira', () => {
  assert.equal(koboToInput(85000000), '850000');
  assert.equal(koboToInput('10050'), '100.50');
  assert.equal(koboToInput(null), '');
});

test('buildTalentQuery drops empties and encodes objects', () => {
  assert.deepEqual(buildTalentQuery({ q: '', page: 1, facets: { genre: 'Jazz' }, specs: {} }),
    { page: 1, facets: '{"genre":"Jazz"}' });
});