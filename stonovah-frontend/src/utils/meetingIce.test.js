import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_ICE_SERVERS,
  DEFAULT_STUN_URLS,
  buildIceConfig,
  iceRefreshDelayMs,
  normalizeIceServers,
} from './meetingIce.js';

test('defaults preserve both Google STUN servers', () => {
  assert.deepEqual(DEFAULT_STUN_URLS, [
    'stun:stun.l.google.com:19302',
    'stun:stun1.l.google.com:19302',
  ]);
  assert.deepEqual(buildIceConfig(null), { iceServers: DEFAULT_ICE_SERVERS });
});

test('normalizeIceServers keeps STUN and TURN with short-lived credentials', () => {
  const input = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'turn:turn.example.com:3478?transport=udp', username: '1700003600:room:user', credential: 'hmac' },
    { urls: 'turns:turn.example.com:5349?transport=tcp', username: '1700003600:room:user', credential: 'hmac' },
  ];
  assert.deepEqual(normalizeIceServers(input), input);
});

test('normalizeIceServers drops invalid schemes and falls back to STUN', () => {
  assert.deepEqual(normalizeIceServers([{ urls: 'http://evil.example.com' }, { urls: 'stun:' }]), DEFAULT_ICE_SERVERS);
  assert.deepEqual(normalizeIceServers([]), DEFAULT_ICE_SERVERS);
});

test('iceRefreshDelayMs refreshes before expiry and is null without TURN', () => {
  assert.equal(iceRefreshDelayMs(null), null);
  assert.equal(iceRefreshDelayMs(0), null);
  assert.equal(iceRefreshDelayMs(1_800_000, 1_000_000), 740_000);
  assert.equal(iceRefreshDelayMs(1_010_000, 1_000_000), 15_000);
});
