import test from 'node:test';
import assert from 'node:assert/strict';
import {
  coverEnforcementState,
  coverEnforcementPatch,
  coverEnforcementAfterSave,
  coverEnforcementAfterFailure,
} from './publishingSettings.js';

test('cover enforcement waits for settings before showing a value', () => {
  assert.deepEqual(coverEnforcementState(null), { ready: false, value: null });
  assert.deepEqual(coverEnforcementState({ enforceCoverDimensions: true }), { ready: true, value: true });
  assert.deepEqual(coverEnforcementState({ enforceCoverDimensions: false }), { ready: true, value: false });
});

test('cover enforcement treats a missing backend value as enabled', () => {
  assert.deepEqual(coverEnforcementState({}), { ready: true, value: true });
});

test('cover enforcement patch sends only the changed boolean', () => {
  assert.deepEqual(coverEnforcementPatch(false), { enforceCoverDimensions: false });
  assert.deepEqual(coverEnforcementPatch(true), { enforceCoverDimensions: true });
  assert.deepEqual(Object.keys(coverEnforcementPatch(false)), ['enforceCoverDimensions']);
});

test('cover enforcement follows the server response after a save', () => {
  assert.equal(coverEnforcementAfterSave({ enforceCoverDimensions: false }, true), false);
  assert.equal(coverEnforcementAfterSave({ enforceCoverDimensions: true }, false), true);
  assert.equal(coverEnforcementAfterSave({}, true), true);
});

test('cover enforcement rolls back to the previous value after a failed save', () => {
  assert.equal(coverEnforcementAfterFailure(false), false);
  assert.equal(coverEnforcementAfterFailure(true), true);
});
