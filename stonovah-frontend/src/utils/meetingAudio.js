export function isScreenStream({
  streamId,
  videoTrackIds = [],
  shareUserId,
  fromUserId,
  shareStreamId,
  knownCameraStreamId,
  knownScreenStreamIds = [],
  knownScreenTrackIds = [],
}) {
  if (knownScreenStreamIds.includes(streamId)) return true;
  if (videoTrackIds.some((id) => knownScreenTrackIds.includes(id))) return true;
  if (!shareUserId || shareUserId !== fromUserId) return false;
  if (shareStreamId && shareStreamId === streamId) return true;
  if (knownCameraStreamId && knownCameraStreamId !== streamId && videoTrackIds.length > 0) return true;
  return false;
}

export function resolveOfferCollision({ polite, signalingState }) {
  if (signalingState === 'stable') return 'accept';
  if (signalingState === 'have-local-offer' && polite) return 'rollback';
  return 'ignore';
}

export function trackReport(track) {
  if (!track) return null;
  return {
    id: track.id,
    kind: track.kind,
    readyState: track.readyState,
    enabled: track.enabled,
    muted: track.muted,
    label: typeof track.label === 'string' ? track.label.slice(0, 80) : undefined,
  };
}

export function streamAudioReport(stream) {
  if (!stream || typeof stream.getAudioTracks !== 'function') return [];
  return stream.getAudioTracks().map(trackReport);
}

export function peerAudioReport(pc) {
  if (!pc) return null;
  const senders = typeof pc.getSenders === 'function' ? pc.getSenders() : [];
  const receivers = typeof pc.getReceivers === 'function' ? pc.getReceivers() : [];
  const transceivers = typeof pc.getTransceivers === 'function' ? pc.getTransceivers() : [];
  return {
    signalingState: pc.signalingState,
    iceConnectionState: pc.iceConnectionState,
    connectionState: pc.connectionState,
    audioSenders: senders.filter((s) => s.track?.kind === 'audio').map((s) => trackReport(s.track)),
    audioReceivers: receivers.filter((r) => r.track?.kind === 'audio').map((r) => trackReport(r.track)),
    audioTransceivers: transceivers
      .filter((t) => t.receiver?.track?.kind === 'audio' || t.sender?.track?.kind === 'audio')
      .map((t) => ({ direction: t.direction, currentDirection: t.currentDirection, mid: t.mid })),
  };
}

export function audioStatsReport(stats, { trackIds } = {}) {
  const result = { outboundBytesSent: 0, inboundBytesReceived: 0, inboundAudioLevels: [], inboundPacketsReceived: 0 };
  if (!stats || typeof stats.forEach !== 'function') return result;
  stats.forEach((entry) => {
    if (entry?.kind !== 'audio' || !['outbound-rtp', 'inbound-rtp'].includes(entry.type)) return;
    if (entry.type === 'outbound-rtp') result.outboundBytesSent += Number(entry.bytesSent) || 0;
    if (entry.type === 'inbound-rtp') {
      if (trackIds && entry.trackId && !trackIds.includes(entry.trackId)) return;
      result.inboundBytesReceived += Number(entry.bytesReceived) || 0;
      result.inboundPacketsReceived += Number(entry.packetsReceived) || 0;
      if (Number.isFinite(Number(entry.audioLevel))) result.inboundAudioLevels.push(Number(entry.audioLevel));
    }
  });
  return result;
}

export function maxInboundAudioLevel(report) {
  const levels = report?.inboundAudioLevels || [];
  return levels.length ? Math.max(...levels) : 0;
}

export function audioLevelFromRms(samples) {
  if (!samples || !samples.length) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const value = (samples[i] - 128) / 128;
    sum += value * value;
  }
  return Math.min(1, Math.sqrt(sum / samples.length));
}

export function updateSpeakingState(
  current,
  level,
  { now = Date.now(), startThreshold = 0.005, stopThreshold = 0.002, holdMs = 400 } = {},
) {
  const value = Number.isFinite(level) ? Math.max(0, Math.min(1, level)) : 0;
  const wasSpeaking = Boolean(current?.speaking);
  const lastActiveAt = wasSpeaking ? (current.lastActiveAt || now) : (current?.lastActiveAt || 0);
  let speaking = wasSpeaking;
  let nextLastActiveAt = lastActiveAt;
  if (value >= startThreshold) {
    speaking = true;
    nextLastActiveAt = now;
  } else if (wasSpeaking && value >= stopThreshold) {
    nextLastActiveAt = now;
  } else if (wasSpeaking && now - lastActiveAt > holdMs) {
    speaking = false;
    nextLastActiveAt = 0;
  }
  const previousLevel = Number.isFinite(current?.level) ? current.level : 0;
  return { speaking, level: previousLevel * 0.6 + value * 0.4, lastActiveAt: nextLastActiveAt };
}
