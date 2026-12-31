import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_ICE_SERVERS,
  DEFAULT_STUN_URLS,
  buildIceConfig,
  iceRefreshDelayMs,
  normalizeIceServers,
  selectedCandidatePair,
} from './meetingIce.js';

test('defaults preserve both Google STUN servers', () => {
  assert.deepEqual(DEFAULT_STUN_URLS, [
    'stun:stun.l.google.com:19302',
    'stun:stun1.l.google.com:19302',
  ]);
  assert.deepEqual(buildIceConfig(null), { iceServers: DEFAULT_ICE_SERVERS });
});

test('normalizeIceServers preserves Metered STUN/TURN URLs and static credentials', () => {
  const input = [
    { urls: 'stun:stun.relay.metered.ca:80' },
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'turn:global.relay.metered.ca:80', username: 'metered-user', credential: 'metered-cred' },
    { urls: 'turn:global.relay.metered.ca:80?transport=tcp', username: 'metered-user', credential: 'metered-cred' },
    { urls: 'turn:global.relay.metered.ca:443', username: 'metered-user', credential: 'metered-cred' },
    { urls: 'turns:global.relay.metered.ca:443?transport=tcp', username: 'metered-user', credential: 'metered-cred' },
  ];
  assert.deepEqual(normalizeIceServers(input), input);
});

test('normalizeIceServers drops invalid schemes and falls back to STUN', () => {
  assert.deepEqual(normalizeIceServers([{ urls: 'http://evil.example.com' }, { urls: 'stun:' }]), DEFAULT_ICE_SERVERS);
  assert.deepEqual(normalizeIceServers([]), DEFAULT_ICE_SERVERS);
});

test('iceRefreshDelayMs refreshes before expiry and is null with static credentials', () => {
  assert.equal(iceRefreshDelayMs(null), null);
  assert.equal(iceRefreshDelayMs(0), null);
  assert.equal(iceRefreshDelayMs(1_800_000, 1_000_000), 740_000);
  assert.equal(iceRefreshDelayMs(1_010_000, 1_000_000), 15_000);
});

test('selectedCandidatePair reports relay or direct candidate types', () => {
  const stats = new Map([
    ['t1', { type: 'transport', selectedCandidatePairId: 'p1' }],
    ['p1', { type: 'candidate-pair', id: 'p1', state: 'succeeded', nominated: true, localCandidateId: 'c1', remoteCandidateId: 'c2' }],
    ['c1', { type: 'local-candidate', candidateType: 'relay' }],
    ['c2', { type: 'remote-candidate', candidateType: 'srflx' }],
  ]);
  assert.deepEqual(selectedCandidatePair(stats), {
    state: 'succeeded',
    nominated: true,
    localCandidateType: 'relay',
    remoteCandidateType: 'srflx',
  });
  assert.equal(selectedCandidatePair(null), null);
  assert.equal(selectedCandidatePair(new Map()), null);
});
