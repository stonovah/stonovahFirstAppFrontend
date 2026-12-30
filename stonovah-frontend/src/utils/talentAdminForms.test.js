import test from 'node:test';
import assert from 'node:assert/strict';
import { formFromTalent, buildTalentPatch, settingsToForm, settingsFromForm, applicationSourceFromFlags } from './talentAdminForms.js';

const talent = {
  name: 'Ada Singer', slug: 'ada-singer', category: 'Singers', languages: ['English'],
  rates: { dayKobo: 15000000, otherKobo: 5 }, rateVisible: true, minCallDays: 3, specs: { genre: 'Afrobeats' }, bio: 'Hi',
};

test('no edits -> empty patch', () => {
  assert.deepEqual(buildTalentPatch(talent, formFromTalent(talent)), { patch: {} });
});

test('only changed fields are sent; rates keep other keys', () => {
  const f = { ...formFromTalent(talent), dayRate: '900,000', bio: '  New bio ' };
  const { patch } = buildTalentPatch(talent, f);
  assert.deepEqual(patch, { bio: 'New bio', rates: { dayKobo: 90000000, otherKobo: 5 } });
});

test('clearing optional text sends null; clearing rate removes dayKobo', () => {
  const f = { ...formFromTalent(talent), bio: '', dayRate: '' };
  assert.deepEqual(buildTalentPatch(talent, f).patch, { bio: null, rates: { otherKobo: 5 } });
});

test('validation errors', () => {
  const base = formFromTalent(talent);
  assert.match(buildTalentPatch(talent, { ...base, name: ' ' }).error, /Name/);
  assert.match(buildTalentPatch(talent, { ...base, dayRate: 'abc' }).error, /day rate/);
  assert.match(buildTalentPatch(talent, { ...base, minCallDays: '1.5' }).error, /whole number/);
  assert.match(buildTalentPatch(talent, { ...base, commissionRate: '150' }).error, /0 and 100/);
});

test('category change also sets categories; empty specs dropped', () => {
  const f = { ...formFromTalent(talent), category: 'Actors', specs: { genre: '', height: '6ft' } };
  const { patch } = buildTalentPatch(talent, f);
  assert.deepEqual(patch.categories, ['Actors']);
  assert.deepEqual(patch.specs, { height: '6ft' });
});

const defs = [
  { key: 'enabled', type: 'bool', label: 'Enabled' },
  { key: 'perPage', type: 'number', label: 'Per page', int: true, min: 1, max: 100 },
  { key: 'url', type: 'text', label: 'URL', nullable: true },
  { key: 'title', type: 'text', label: 'Title', required: true },
  { key: 'recipients', type: 'list', label: 'Recipients' },
];

test('application source reads JSON flags safely', () => {
  assert.deepEqual(applicationSourceFromFlags({ source: 'APPLICATION', applicationRef: 'APP-1', applicationId: 'app_1' }), {
    source: 'APPLICATION', ref: 'APP-1', id: 'app_1',
  });
  assert.deepEqual(applicationSourceFromFlags({ applicationRef: 'APP-1' }), { source: '', ref: 'APP-1', id: '' });
  assert.equal(applicationSourceFromFlags(null), null);
  assert.equal(applicationSourceFromFlags([]), null);
  assert.equal(applicationSourceFromFlags({ source: 'APPLICATION' }), null);
});

test('settings round-trip preserves unknown keys', () => {
  const orig = { enabled: true, perPage: 20, url: null, title: 'T', recipients: ['a@x.com'], facetDefinitions: [1] };
  const form = settingsToForm(defs, orig);
  assert.equal(form.recipients, 'a@x.com');
  assert.deepEqual(settingsFromForm(defs, form, orig).value, orig);
});

test('settings validation', () => {
  const form = settingsToForm(defs, { enabled: true, perPage: 20, title: 'T' });
  assert.match(settingsFromForm(defs, { ...form, perPage: '0' }).error, /at least 1/);
  assert.match(settingsFromForm(defs, { ...form, perPage: '2.5' }).error, /whole/);
  assert.match(settingsFromForm(defs, { ...form, title: '' }).error, /required/);
  assert.deepEqual(settingsFromForm(defs, { ...form, recipients: 'a@x.com, b@x.com\nc@x.com', url: '' }).value.recipients, ['a@x.com', 'b@x.com', 'c@x.com']);
  assert.equal(settingsFromForm(defs, { ...form, url: '' }).value.url, null);
});