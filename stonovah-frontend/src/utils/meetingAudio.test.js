import assert from 'node:assert/strict';
import test from 'node:test';
import {
  audioLevelFromRms,
  audioStatsReport,
  isScreenStream,
  maxInboundAudioLevel,
  peerAudioReport,
  resolveOfferCollision,
  streamAudioReport,
  trackReport,
  updateSpeakingState,
} from './meetingAudio.js';

test('isScreenStream recognizes known screen streams and screen video tracks', () => {
  assert.equal(
    isScreenStream({ streamId: 's1', knownScreenStreamIds: ['s1'] }),
    true,
  );
  assert.equal(
    isScreenStream({ streamId: 's2', videoTrackIds: ['v1'], knownScreenTrackIds: ['v1'] }),
    true,
  );
});

test('isScreenStream classifies a new presenter stream without matching sender stream ids', () => {
  assert.equal(
    isScreenStream({
      streamId: 'remote-screen',
      videoTrackIds: ['remote-v1'],
      shareUserId: 'host',
      fromUserId: 'host',
      shareStreamId: 'sender-local-id',
      knownCameraStreamId: 'remote-camera',
    }),
    true,
  );
});

test('isScreenStream keeps camera/mic streams out of the screen bucket', () => {
  assert.equal(
    isScreenStream({
      streamId: 'remote-camera',
      videoTrackIds: [],
      shareUserId: 'host',
      fromUserId: 'host',
      shareStreamId: 'sender-local-id',
      knownCameraStreamId: 'remote-camera',
    }),
    false,
  );
  assert.equal(
    isScreenStream({
      streamId: 'remote-camera-2',
      videoTrackIds: ['remote-v1'],
      shareUserId: 'other',
      fromUserId: 'host',
      shareStreamId: 'sender-local-id',
      knownCameraStreamId: 'remote-camera',
    }),
    false,
  );
});

test('resolveOfferCollision handles stable, polite rollback, and impolite ignore', () => {
  assert.equal(resolveOfferCollision({ polite: true, signalingState: 'stable' }), 'accept');
  assert.equal(resolveOfferCollision({ polite: true, signalingState: 'have-local-offer' }), 'rollback');
  assert.equal(resolveOfferCollision({ polite: false, signalingState: 'have-local-offer' }), 'ignore');
  assert.equal(resolveOfferCollision({ polite: true, signalingState: 'have-remote-offer' }), 'ignore');
});

test('audio reports expose track and peer state without sensitive fields', () => {
  const track = { id: 'a1', kind: 'audio', readyState: 'live', enabled: true, muted: false, label: 'Mic' };
  assert.deepEqual(trackReport(track), {
    id: 'a1',
    kind: 'audio',
    readyState: 'live',
    enabled: true,
    muted: false,
    label: 'Mic',
  });
  assert.equal(trackReport(null), null);
  assert.deepEqual(streamAudioReport({ getAudioTracks: () => [track] }), [trackReport(track)]);
  assert.deepEqual(streamAudioReport(null), []);
  const pc = {
    signalingState: 'stable',
    iceConnectionState: 'connected',
    connectionState: 'connected',
    getSenders: () => [{ track }],
    getReceivers: () => [],
    getTransceivers: () => [{ direction: 'sendrecv', currentDirection: 'sendrecv', mid: '0', receiver: { track }, sender: { track } }],
  };
  const report = peerAudioReport(pc);
  assert.equal(report.signalingState, 'stable');
  assert.equal(report.audioSenders.length, 1);
  assert.equal(report.audioTransceivers.length, 1);
  assert.equal(peerAudioReport(null), null);
});

test('audioStatsReport summarizes inbound and outbound audio RTP stats', () => {
  const entries = [
    { type: 'outbound-rtp', kind: 'audio', bytesSent: 1200 },
    { type: 'inbound-rtp', kind: 'audio', bytesReceived: 2400, packetsReceived: 30, audioLevel: 0.04 },
    { type: 'inbound-rtp', kind: 'audio', bytesReceived: 600, packetsReceived: 10, audioLevel: 0.02 },
    { type: 'inbound-rtp', kind: 'video', bytesReceived: 99999 },
  ];
  const iterable = { forEach: (fn) => entries.forEach(fn) };
  assert.deepEqual(audioStatsReport(iterable), {
    outboundBytesSent: 1200,
    inboundBytesReceived: 3000,
    inboundPacketsReceived: 40,
    inboundAudioLevels: [0.04, 0.02],
  });
  assert.deepEqual(audioStatsReport(null), {
    outboundBytesSent: 0,
    inboundBytesReceived: 0,
    inboundPacketsReceived: 0,
    inboundAudioLevels: [],
  });
});

test('audioStatsReport can restrict inbound audio to specific receiver tracks', () => {
  const entries = [
    { type: 'inbound-rtp', kind: 'audio', trackId: 'mic-track', bytesReceived: 100, packetsReceived: 5, audioLevel: 0.05 },
    { type: 'inbound-rtp', kind: 'audio', trackId: 'screen-track', bytesReceived: 900, packetsReceived: 40, audioLevel: 0.9 },
  ];
  const iterable = { forEach: (fn) => entries.forEach(fn) };
  const report = audioStatsReport(iterable, { trackIds: ['mic-track'] });
  assert.equal(report.inboundBytesReceived, 100);
  assert.deepEqual(report.inboundAudioLevels, [0.05]);
  assert.equal(maxInboundAudioLevel(report), 0.05);
  assert.equal(maxInboundAudioLevel(null), 0);
});

test('audioLevelFromRms measures silence and tone amplitude', () => {
  assert.equal(audioLevelFromRms(new Uint8Array(64).fill(128)), 0);
  const tone = new Uint8Array(64);
  for (let i = 0; i < tone.length; i += 1) tone[i] = 128 + Math.round(64 * Math.sin(i * 0.5));
  assert.ok(audioLevelFromRms(tone) > 0.3 && audioLevelFromRms(tone) < 0.6);
});

test('updateSpeakingState uses thresholds and hold time instead of mute status', () => {
  let state = updateSpeakingState(null, 0.001, { now: 1000 });
  assert.equal(state.speaking, false);
  state = updateSpeakingState(state, 0.05, { now: 1100 });
  assert.equal(state.speaking, true);
  state = updateSpeakingState(state, 0.001, { now: 1200 });
  assert.equal(state.speaking, true, 'holds briefly through short pauses');
  state = updateSpeakingState(state, 0.001, { now: 1700 });
  assert.equal(state.speaking, false, 'stops after sustained quiet');
  state = updateSpeakingState(state, 0.004, { now: 1800 });
  assert.equal(state.speaking, false, 'does not restart below start threshold');
});
