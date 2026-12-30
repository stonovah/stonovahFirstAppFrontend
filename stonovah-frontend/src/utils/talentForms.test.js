import test from 'node:test';
import assert from 'node:assert/strict';
import { ageFrom, toIso, validateFiles, validateDates } from './talentForms.js';

test('ageFrom counts whole years and handles birthdays', () => {
  const now = new Date(2026, 11, 1); // 1 Dec 2026
  assert.equal(ageFrom('2008-12-01', now), 18);
  assert.equal(ageFrom('2008-12-02', now), 17);
  assert.equal(ageFrom('2010-05-14', now), 16);
  assert.equal(ageFrom('', now), null);
  assert.equal(ageFrom('nope', now), null);
});

test('toIso', () => {
  assert.equal(toIso(''), undefined);
  assert.equal(toIso('garbage'), undefined);
  assert.match(toIso('2026-12-10T10:00'), /^2026-12-10T\d{2}:00:00\.000Z$/);
});

test('validateFiles', () => {
  const ok = { name: 'a.pdf', size: 100, type: 'application/pdf' };
  assert.equal(validateFiles([ok]), '');
  assert.match(validateFiles([{ ...ok, size: 16 * 1024 * 1024 }]), /15 MB/);
  assert.match(validateFiles([{ ...ok, type: 'video/mp4' }]), /only PDF/);
  assert.match(validateFiles([{ ...ok, size: 0 }]), /empty/);
  assert.match(validateFiles(Array(11).fill(ok)), /at most 10/);
});

test('validateDates', () => {
  assert.match(validateDates([]), /at least one/);
  assert.match(validateDates([{ startsAt: '', endsAt: '' }]), /start and an end/);
  assert.match(validateDates([{ startsAt: '2026-12-10T14:00', endsAt: '2026-12-10T10:00' }]), /after the start/);
  assert.equal(validateDates([{ startsAt: '2026-12-10T10:00', endsAt: '2026-12-10T14:00' }]), '');
});