import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiMessageSquare, FiMic, FiMicOff, FiMonitor, FiPhoneOff, FiSend, FiUserX, FiUsers, FiVideo, FiVideoOff, FiVolumeX, FiX } from 'react-icons/fi';
import { FaHandPaper } from 'react-icons/fa';
import { api, apiErrorMessage } from '../../api/apiClient';
import { meetingApi } from '../../api/academy';
import { confirmDialog } from '../../components/ConfirmDialog';
import { Spinner } from '../talent/publicKit';
import { asArray } from '../academy/academyBits';
import { DEFAULT_ICE_SERVERS, buildIceConfig, iceRefreshDelayMs, selectedCandidatePair } from '../../utils/meetingIce';
import { detectScreenShareSupport, screenShareErrorMessage } from '../../utils/screenShareSupport';
import { audioLevelFromRms, audioStatsReport, isScreenStream, maxInboundAudioLevel, peerAudioReport, resolveOfferCollision, streamAudioReport, updateSpeakingState } from '../../utils/meetingAudio';

const ICE = buildIceConfig(DEFAULT_ICE_SERVERS);

function wsBase() {
  const explicit = import.meta.env.VITE_WS_URL;
  if (explicit) return String(explicit).replace(/\/$/, '');
  const base = String(api.defaults.baseURL || window.location.origin)
    .replace(/\/api\/?$/, '')
    .replace(/\/$/, '');
  return base ? base.replace(/^http/, 'ws') : '';
}

function useElementSize(ref) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

// Pick the column/row combination that gives the largest 16:9 tiles while
// still fitting every participant inside the available stage area.
function computeTileSize(count, width, height, gap) {
  const aspect = 16 / 9;
  if (count < 1 || width <= 0 || height <= 0) return { width: 0, height: 0 };
  let best = { area: -1, width: 0, height: 0 };
  for (let cols = 1; cols <= count; cols += 1) {
    const rows = Math.ceil(count / cols);
    const perWidth = (width - gap * (cols - 1)) / cols;
    const perHeight = (height - gap * (rows - 1)) / rows;
    if (perWidth <= 0 || perHeight <= 0) continue;
    const w = Math.min(perWidth, perHeight * aspect);
    const area = w * (w / aspect);
    if (area > best.area) best = { area, width: w, height: w / aspect };
  }
  return { width: Math.floor(best.width), height: Math.floor(best.height) };
}

function RemoteAudio({ stream, unlockTick, onPlaybackState }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let active = true;
    const attempt = () => {
      if (!el.srcObject) return;
      const result = el.play();
      if (result && typeof result.then === 'function') {
        result
          .then(() => { if (active) onPlaybackState(false); })
          .catch((err) => { if (active && err?.name !== 'AbortError') onPlaybackState(true); });
      }
    };
    el.srcObject = stream || null;
    el.addEventListener('loadedmetadata', attempt);
    el.addEventListener('canplay', attempt);
    attempt();
    return () => {
      active = false;
      el.removeEventListener('loadedmetadata', attempt);
      el.removeEventListener('canplay', attempt);
      el.srcObject = null;
    };
  }, [stream, unlockTick, onPlaybackState]);
  return <audio ref={ref} autoPlay playsInline />;
}

function SoundWaves({ active, level, tick }) {
  const factors = [0.45, 0.85, 1, 0.7, 0.4];
  const amplitude = Math.min(10, 6 + level * 40);
  return (
    <span className="inline-flex h-4 items-end gap-[2px]" aria-hidden="true">
      {factors.map((factor, index) => {
        const height = active
          ? Math.max(4, Math.round(3 + amplitude * factor * (0.5 + 0.5 * Math.abs(Math.sin(tick * 0.65 + index * 0.9)))))
          : 3;
        return <span key={index} className={`w-[2px] rounded-full transition-[height,background-color] duration-100 ${active ? 'bg-emerald-300' : 'bg-white/30'}`} style={{ height: `${height}px` }} />;
      })}
    </span>
  );
}

function VideoTile({ stream, label, role, muted, videoOff, isSelf, handRaised, speaking, level, waveTick, size, connection }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream || null;
  }, [stream]);
  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-[#202124] ${speaking ? 'ring-2 ring-emerald-400' : 'ring-1 ring-white/10'} ${size ? '' : 'aspect-video w-full'}`}
      style={size ? { width: size.width, height: size.height } : undefined}
    >
      <video ref={ref} autoPlay playsInline muted className="h-full w-full object-cover" />
      {videoOff && (
        <div className="absolute inset-0 grid place-items-center bg-[#202124]">
          <div className="grid h-[26%] max-h-24 min-h-10 w-[26%] min-w-10 max-w-24 place-items-center rounded-full bg-[#3c4043] text-xl font-semibold text-white">
            {(label || '?').slice(0, 1).toUpperCase()}
          </div>
        </div>
      )}
      {!isSelf && connection && connection !== 'connected' && (
        <div className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-200">
          {connection === 'failed' ? 'No media connection' : connection === 'disconnected' ? 'Reconnecting...' : 'Connecting media...'}
        </div>
      )}
      {handRaised && (
        <div className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-black shadow">
          <FaHandPaper size={11} />
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/70 via-black/20 to-transparent px-2.5 py-2">
        <span className="flex min-w-0 items-center gap-1.5 truncate text-xs font-semibold text-white drop-shadow">
          <SoundWaves active={speaking} level={level} tick={waveTick} />
          <span className="truncate">{label}{isSelf ? ' (You)' : ''}</span>
        </span>
        <div className="flex items-center gap-1.5">
          {role && role !== 'ATTENDEE' && <span className="rounded bg-white/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider">{role === 'CO_HOST' ? 'Co-host' : 'Host'}</span>}
          <span className={`grid h-5 w-5 place-items-center rounded-full ${muted ? 'bg-red-500 text-white' : 'bg-white/15 text-white'}`}>
            {muted ? <FiMicOff size={11} /> : <FiMic size={11} />}
          </span>
        </div>
      </div>
    </div>
  );
}

function ScreenShareStage({ stream, presenterName }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.srcObject = stream || null; }, [stream]);
  return (
    <div className="relative flex min-h-0 flex-1 overflow-hidden rounded-2xl bg-black ring-1 ring-white/10">
      <video ref={ref} autoPlay playsInline muted className="h-full w-full object-contain bg-black" />
      {!stream && <div className="absolute inset-0 grid place-items-center text-sm text-white/50">Connecting to shared screen...</div>}
      <div className="pointer-events-none absolute left-3 top-3 inline-flex max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-full bg-black/70 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-white ring-1 ring-white/10">
        <FiMonitor className="shrink-0 text-[#e10613]" /> <span className="truncate">{presenterName} is presenting</span>
      </div>
    </div>
  );
}

export default function MeetingRoom() {
  const { roomId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const providedToken = params.get('t');
  const from = params.get('from');

  const [status, setStatus] = useState('connecting');
  const [error, setError] = useState('');
  const [self, setSelf] = useState(null);
  const [title, setTitle] = useState('Meeting');
  const [participants, setParticipants] = useState({});
  const [streams, setStreams] = useState({});
  const [audioStreams, setAudioStreams] = useState({});
  const [screenAudioStreams, setScreenAudioStreams] = useState({});
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [audioUnlockTick, setAudioUnlockTick] = useState(0);
  const [activity, setActivity] = useState({});
  const [waveTick, setWaveTick] = useState(0);
  const [messages, setMessages] = useState([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [localStream, setLocalStream] = useState(null);
  const [permissions, setPermissions] = useState({ chat: true, microphone: true, camera: true });
  const [waiting, setWaiting] = useState([]);
  const [handRaised, setHandRaised] = useState(false);
  const [screenShare, setScreenShare] = useState(null);
  const [localScreenStream, setLocalScreenStream] = useState(null);
  const [remoteScreenStreams, setRemoteScreenStreams] = useState({});
  const [screenStarting, setScreenStarting] = useState(false);
  const [peerStates, setPeerStates] = useState({});

  const selfId = self?.userId;

  const wsRef = useRef(null);
  const pcsRef = useRef(new Map());
  const localRef = useRef(null);
  const screenStreamRef = useRef(null);
  const screenTrackRef = useRef(null);
  const micRef = useRef(true);
  const camRef = useRef(true);
  const closedRef = useRef(false);
  const pendingDecisionRef = useRef(null);
  const stageRef = useRef(null);
  const screenShareRef = useRef(null);
  const iceConfigRef = useRef(ICE);
  const signalingQueuesRef = useRef(new Map());
  const pendingIceRef = useRef(new Map());
  const screenStreamIdsRef = useRef(new Map());
  const screenTrackIdsRef = useRef(new Map());
  const diagnosticsRef = useRef({ micPermission: 'unknown', captureError: null });
  const activityRef = useRef(new Map());
  const audioMeterRef = useRef(null);
  const selfIdRef = useRef(null);
  // The mic and camera transceivers of each peer connection, so tracks can be swapped later.
  const mediaRef = useRef(new WeakMap());
  const camBusyRef = useRef(false);
  const micBusyRef = useRef(false);
  const stage = useElementSize(stageRef);

  useEffect(() => { screenShareRef.current = screenShare; }, [screenShare]);
  useEffect(() => { selfIdRef.current = selfId; }, [selfId]);

  const commitActivity = useCallback((key, state) => {
    const previous = activityRef.current.get(key) || { speaking: false, level: 0, lastActiveAt: 0 };
    activityRef.current.set(key, state);
    if (previous.speaking !== state.speaking || Math.abs(previous.level - state.level) >= 0.015) {
      setActivity((map) => ({
        ...map,
        [key]: { speaking: state.speaking, level: state.level },
      }));
    }
  }, []);

  useEffect(() => {
    const unlock = () => {
      audioMeterRef.current?.resume?.().catch(() => {});
      for (const el of document.querySelectorAll('audio')) {
        const result = el.play?.();
        if (result && typeof result.then === 'function') {
          result.catch((err) => { if (err?.name !== 'AbortError') setAudioBlocked(true); });
        }
      }
      setAudioUnlockTick((tick) => tick + 1);
    };
    document.addEventListener('pointerdown', unlock, true);
    document.addEventListener('keydown', unlock, true);
    return () => {
      document.removeEventListener('pointerdown', unlock, true);
      document.removeEventListener('keydown', unlock, true);
    };
  }, []);

  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    let live = true;
    const update = async () => {
      const peerEntries = await Promise.all([...pcsRef.current.entries()].map(async ([userId, pc]) => {
        const report = peerAudioReport(pc);
        if (report && typeof pc.getStats === 'function') {
          try {
            const rawStats = await pc.getStats();
            report.audioStats = audioStatsReport(rawStats);
            report.candidatePair = selectedCandidatePair(rawStats);
          } catch { /* ignore */ }
        }
        return [userId, report];
      }));
      if (!live) return;
      window.__STONOVAH_MEETING_AUDIO__ = {
        micPermission: diagnosticsRef.current.micPermission,
        captureError: diagnosticsRef.current.captureError,
        localAudio: streamAudioReport(localRef.current),
        peers: Object.fromEntries(peerEntries),
        remoteAudio: Object.fromEntries(Object.entries(audioStreams).map(([userId, stream]) => [userId, streamAudioReport(stream)])),
        screenAudio: Object.fromEntries(Object.entries(screenAudioStreams).map(([userId, stream]) => [userId, streamAudioReport(stream)])),
        audioBlocked,
        audioElements: [...document.querySelectorAll('audio')].map((el) => ({
          paused: el.paused,
          muted: el.muted,
          readyState: el.readyState,
          hasSrcObject: Boolean(el.srcObject),
        })),
        activity: Object.fromEntries(activityRef.current.entries()),
        iceServers: [...new Set([...pcsRef.current.values()].flatMap((pc) => pc.getConfiguration?.().iceServers || []).map((entry) => `${Array.isArray(entry.urls) ? entry.urls.join(',') : entry.urls}|${Boolean(entry.username && entry.credential)}`))].map((key) => {
          const [urls, hasCredentials] = key.split('|');
          return { urls, hasCredentials: hasCredentials === 'true' };
        }),
      };
    };
    update();
    const timer = setInterval(update, 1000);
    return () => { live = false; clearInterval(timer); };
  }, [audioStreams, screenAudioStreams, audioBlocked]);

  useEffect(() => {
    const tracks = localStream?.getAudioTracks?.() || [];
    if (!tracks.length) {
      commitActivity('self', { speaking: false, level: 0, lastActiveAt: 0 });
      return undefined;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return undefined;
    const ctx = new AudioCtx();
    const source = ctx.createMediaStreamSource(new MediaStream(tracks));
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    ctx.resume().catch(() => {});
    audioMeterRef.current = ctx;
    const buffer = new Uint8Array(analyser.fftSize);
    const timer = setInterval(() => {
      if (!micOn) {
        commitActivity('self', { speaking: false, level: 0, lastActiveAt: 0 });
        return;
      }
      analyser.getByteTimeDomainData(buffer);
      const level = audioLevelFromRms(buffer);
      const state = updateSpeakingState(activityRef.current.get('self'), level);
      if (state.speaking) setWaveTick((tick) => tick + 1);
      commitActivity('self', state);
    }, 120);
    return () => {
      clearInterval(timer);
      audioMeterRef.current = null;
      try { source.disconnect(); } catch { /* ignore */ }
      try { analyser.disconnect(); } catch { /* ignore */ }
      ctx.close().catch(() => {});
    };
  }, [localStream, micOn, commitActivity]);

  useEffect(() => {
    if (status !== 'live') return undefined;
    let live = true;
    const timer = setInterval(async () => {
      let anySpeaking = false;
      for (const [userId, pc] of [...pcsRef.current.entries()]) {
        const trackIds = (audioStreams[userId]?.getAudioTracks?.() || []).map((track) => track.id);
        let level = 0;
        if (trackIds.length && typeof pc.getStats === 'function') {
          try {
            level = maxInboundAudioLevel(audioStatsReport(await pc.getStats(), { trackIds }));
          } catch { /* ignore */ }
        }
        if (!live) return;
        const muted = Boolean(participants[userId]?.muted);
        const state = muted
          ? { speaking: false, level: 0, lastActiveAt: 0 }
          : updateSpeakingState(activityRef.current.get(userId), level);
        if (state.speaking) anySpeaking = true;
        commitActivity(userId, state);
      }
      for (const key of [...activityRef.current.keys()]) {
        if (key === 'self' || pcsRef.current.has(key)) continue;
        activityRef.current.delete(key);
        setActivity((map) => {
          if (!(key in map)) return map;
          const next = { ...map }; delete next[key]; return next;
        });
      }
      if (anySpeaking) setWaveTick((tick) => tick + 1);
    }, 250);
    return () => { live = false; clearInterval(timer); };
  }, [status, audioStreams, participants, commitActivity]);

  const tiles = useMemo(() => {
    const rank = { HOST: 0, CO_HOST: 1, ATTENDEE: 2 };
    const selfTile = {
      key: 'self',
      stream: localStream,
      label: self?.displayName || 'You',
      role: self?.role,
      muted: !micOn,
      videoOff: !camOn,
      isSelf: true,
      handRaised,
      speaking: micOn && Boolean(activity.self?.speaking),
      level: micOn ? (activity.self?.level || 0) : 0,
      waveTick,
    };
    const others = Object.values(participants)
      .filter((p) => p.userId !== selfId)
      .sort((a, b) => (rank[a.role] ?? 3) - (rank[b.role] ?? 3))
      .map((p) => ({
        key: p.userId,
        stream: streams[p.userId],
        label: p.displayName || 'Guest',
        role: p.role,
        muted: Boolean(p.muted),
        videoOff: p.video === false,
        isSelf: false,
        handRaised: Boolean(p.handRaised),
        connection: peerStates[p.userId],
        speaking: !p.muted && Boolean(activity[p.userId]?.speaking),
        level: p.muted ? 0 : (activity[p.userId]?.level || 0),
        waveTick,
      }));
    return [selfTile, ...others];
  }, [localStream, self, micOn, camOn, handRaised, participants, selfId, streams, activity, waveTick, peerStates]);

  const tileGap = stage.width > 0 && stage.width < 640 ? 6 : 10;
  const tileSize = computeTileSize(tiles.length, Math.max(stage.width, 0), Math.max(stage.height, 0), tileGap);

  const send = useCallback((payload) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload));
  }, []);

  const screenShareSupport = useMemo(() => detectScreenShareSupport({
    isSecureContext: typeof window !== 'undefined' ? window.isSecureContext : true,
    hasMediaDevices: typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices),
    hasGetDisplayMedia: typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getDisplayMedia === 'function',
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    maxTouchPoints: typeof navigator !== 'undefined' ? navigator.maxTouchPoints : 0,
  }), []);
  const screenSupported = screenShareSupport.supported;
  const isPresenting = screenShare?.userId === selfId;
  const remoteScreenStream = screenShare?.userId ? remoteScreenStreams[screenShare.userId] : null;
  const presenterName = screenShare?.userId === selfId ? 'You' : (screenShare?.displayName || participants[screenShare?.userId]?.displayName || 'A participant');

  const enqueueSignaling = useCallback((userId, task) => {
    const previous = signalingQueuesRef.current.get(userId) || Promise.resolve();
    const next = previous.then(task).catch(() => {});
    signalingQueuesRef.current.set(userId, next);
    return next;
  }, []);

  const renegotiatePeer = useCallback((userId, pc = pcsRef.current.get(userId)) => {
    if (!pc) return;
    enqueueSignaling(userId, async () => {
      if (pcsRef.current.get(userId) !== pc || pc.signalingState !== 'stable' || pc.connectionState === 'closed') return;
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      send({ type: 'signal', targetUserId: userId, payload: { sdp: pc.localDescription } });
    });
  }, [enqueueSignaling, send]);

  // localRef keeps one stable MediaStream; the preview gets a fresh copy so React re-attaches it.
  const refreshPreview = useCallback(() => {
    if (localRef.current) setLocalStream(new MediaStream(localRef.current.getTracks()));
  }, []);

  const replaceOnPeers = useCallback(async (kind, track) => {
    await Promise.all([...pcsRef.current.values()].map((pc) => (
      mediaRef.current.get(pc)?.[kind]?.sender.replaceTrack(track).catch(() => {})
    )));
  }, []);

  // Stopping the track (not just disabling it) is what turns the camera light off.
  const releaseCamera = useCallback(() => {
    const stream = localRef.current;
    if (!stream) return;
    stream.getVideoTracks().forEach((track) => { track.stop(); stream.removeTrack(track); });
    replaceOnPeers('video', null);
    refreshPreview();
  }, [replaceOnPeers, refreshPreview]);

  const stopLocalScreenShare = useCallback((notify = true, reason) => {
    const currentStream = screenStreamRef.current;
    const share = screenShareRef.current;
    screenStreamRef.current = null;
    screenTrackRef.current = null;
    setLocalScreenStream(null);
    if (currentStream) {
      const tracks = currentStream.getTracks();
      tracks.forEach((track) => { track.onended = null; try { track.stop(); } catch { /* ignore */ } });
      for (const pc of pcsRef.current.values()) {
        const senders = typeof pc.getSenders === 'function' ? pc.getSenders() : [];
        for (const sender of senders) {
          if (sender.track && tracks.some((t) => t.id === sender.track.id)) {
            try { pc.removeTrack(sender); } catch { /* ignore */ }
          }
        }
      }
      for (const [userId, pc] of pcsRef.current.entries()) renegotiatePeer(userId, pc);
    }
    if (share?.userId === selfId) {
      setScreenShare(null);
      screenShareRef.current = null;
      if (notify && share.streamId) send({ type: 'screen-share-stop', streamId: share.streamId, ...(reason ? { reason } : {}) });
    }
  }, [selfId, send, renegotiatePeer]);

  useEffect(() => {
    closedRef.current = false;
    let cancelled = false;
    const pcs = pcsRef.current;
    let ws = null;
    let local = null;
    let selfUserId = null;
    let iceRefreshTimer = null;
    const cameraStreamIds = new Map();
    const signalingQueues = signalingQueuesRef.current;
    const pendingIce = pendingIceRef.current;
    const screenStreamIds = screenStreamIdsRef.current;
    const screenTrackIds = screenTrackIdsRef.current;
    const activityMap = activityRef.current;

    const clearPeerMedia = (userId) => {
      cameraStreamIds.delete(userId);
      signalingQueues.delete(userId);
      pendingIce.delete(userId);
      screenStreamIds.delete(userId);
      screenTrackIds.delete(userId);
      activityMap.delete(userId);
      setActivity((map) => { if (!(userId in map)) return map; const next = { ...map }; delete next[userId]; return next; });
      setStreams((state) => { const next = { ...state }; delete next[userId]; return next; });
      setAudioStreams((state) => { const next = { ...state }; delete next[userId]; return next; });
      setRemoteScreenStreams((state) => { const next = { ...state }; delete next[userId]; return next; });
      setScreenAudioStreams((state) => { const next = { ...state }; delete next[userId]; return next; });
      setPeerStates((state) => { const next = { ...state }; delete next[userId]; return next; });
    };

    const applyIceServers = (iceServers, expiresAt) => {
      iceConfigRef.current = buildIceConfig(iceServers);
      if (typeof RTCPeerConnection !== 'undefined' && 'setConfiguration' in RTCPeerConnection.prototype) {
        for (const pc of pcs.values()) {
          try { pc.setConfiguration(iceConfigRef.current); } catch { /* ignore unsupported configs */ }
        }
      }
      if (iceRefreshTimer) clearTimeout(iceRefreshTimer);
      iceRefreshTimer = null;
      const delay = iceRefreshDelayMs(expiresAt);
      if (delay !== null && !cancelled) {
        iceRefreshTimer = setTimeout(() => {
          if (!cancelled && ws?.readyState === WebSocket.OPEN) send({ type: 'ice-refresh' });
        }, delay);
      }
    };

    const classifyRemoteTrack = (fromUserId, event) => {
      const stream = event.streams?.[0] || new MediaStream([event.track]);
      const share = screenShareRef.current;
      const knownCameraId = cameraStreamIds.get(fromUserId);
      const knownScreenIds = screenStreamIds.get(fromUserId) || new Set();
      const knownScreenTracks = screenTrackIds.get(fromUserId) || new Set();
      const videoTrackIds = typeof stream.getVideoTracks === 'function' ? stream.getVideoTracks().map((track) => track.id) : [];
      const screen = isScreenStream({
        streamId: stream.id,
        videoTrackIds,
        shareUserId: share?.userId,
        fromUserId,
        shareStreamId: share?.streamId,
        knownCameraStreamId: knownCameraId,
        knownScreenStreamIds: [...knownScreenIds],
        knownScreenTrackIds: [...knownScreenTracks],
      });
      if (screen) {
        knownScreenIds.add(stream.id);
        videoTrackIds.forEach((id) => knownScreenTracks.add(id));
        screenStreamIds.set(fromUserId, knownScreenIds);
        screenTrackIds.set(fromUserId, knownScreenTracks);
        if (event.track.kind === 'video') {
          setRemoteScreenStreams((state) => ({ ...state, [fromUserId]: stream }));
        }
        if (event.track.kind === 'video' || event.track.kind === 'audio') {
          setScreenAudioStreams((state) => ({ ...state, [fromUserId]: stream }));
          setAudioStreams((state) => {
            if (state[fromUserId] && state[fromUserId].id !== stream.id) return state;
            const next = { ...state }; delete next[fromUserId]; return next;
          });
        }
        event.track.onended = () => {
          knownScreenIds.delete(stream.id);
          setRemoteScreenStreams((state) => {
            const current = state[fromUserId];
            if (!current || current.id !== stream.id) return state;
            const next = { ...state }; delete next[fromUserId]; return next;
          });
          setScreenAudioStreams((state) => {
            const current = state[fromUserId];
            if (!current || current.id !== stream.id) return state;
            const next = { ...state }; delete next[fromUserId]; return next;
          });
        };
        return;
      }
      if (event.track.kind === 'video') {
        if (!knownCameraId) cameraStreamIds.set(fromUserId, stream.id);
        setStreams((state) => ({ ...state, [fromUserId]: stream }));
      } else if (event.track.kind === 'audio') {
        setAudioStreams((state) => ({ ...state, [fromUserId]: stream }));
      }
    };

    const createPeer = (userId, initiator = false) => {
      if (pcs.has(userId)) return pcs.get(userId);
      const pc = new RTCPeerConnection(iceConfigRef.current);
      pcs.set(userId, pc);
      let restarts = 0;
      // Only the offering side creates transceivers. The answering side reuses the
      // ones that arrive with the offer (see attachLocalMedia).
      if (initiator) {
        const media = {};
        for (const kind of ['audio', 'video']) {
          const track = local?.getTracks().find((t) => t.kind === kind);
          media[kind] = pc.addTransceiver(track || kind, { direction: 'sendrecv', streams: local ? [local] : [] });
        }
        mediaRef.current.set(pc, media);
        const activeScreen = screenStreamRef.current;
        activeScreen?.getTracks().forEach((track) => {
          pc.addTransceiver(track, { direction: 'sendonly', streams: [activeScreen] });
        });
      }
      pc.onicecandidate = (event) => {
        if (event.candidate) send({ type: 'signal', targetUserId: userId, payload: { candidate: event.candidate } });
      };
      pc.ontrack = (event) => classifyRemoteTrack(userId, event);
      pc.onconnectionstatechange = () => {
        const state = pc.connectionState;
        if (import.meta.env.DEV) console.info('[meeting-rtc] connection', { userId, state });
        if (state === 'closed') {
          pcs.delete(userId);
          clearPeerMedia(userId);
          return;
        }
        setPeerStates((map) => ({ ...map, [userId]: state }));
        if (state === 'failed' && initiator && restarts < 2) {
          restarts += 1;
          pc.restartIce?.();
          renegotiatePeer(userId, pc);
        }
      };
      return pc;
    };

    const attachLocalMedia = async (pc) => {
      if (mediaRef.current.has(pc)) return false;
      const media = {};
      mediaRef.current.set(pc, media);
      for (const kind of ['audio', 'video']) {
        const transceiver = pc.getTransceivers().find((t) => t.receiver.track.kind === kind);
        if (!transceiver) continue;
        media[kind] = transceiver;
        transceiver.direction = 'sendrecv';
        if (local) transceiver.sender.setStreams?.(local);
        const track = local?.getTracks().find((t) => t.kind === kind) || null;
        await transceiver.sender.replaceTrack(track);
      }
      return true;
    };

    const flushPendingIce = async (userId, pc) => {
      const queued = pendingIce.get(userId) || [];
      pendingIce.delete(userId);
      await Promise.all(queued.map((candidate) => pc.addIceCandidate(candidate).catch(() => {})));
    };

    const offerTo = (userId) => {
      renegotiatePeer(userId, createPeer(userId, true));
    };

    const handleSignal = ({ fromUserId, payload }) => {
      if (!fromUserId || !payload) return;
      enqueueSignaling(fromUserId, async () => {
        const pc = createPeer(fromUserId);
        if (payload.sdp) {
          const description = payload.sdp;
          if (description.type === 'offer') {
            const polite = String(selfUserId || selfIdRef.current || '') < String(fromUserId);
            const decision = resolveOfferCollision({ polite, signalingState: pc.signalingState });
            if (decision === 'ignore') return;
            if (decision === 'rollback') {
              try { await pc.setLocalDescription({ type: 'rollback' }); } catch { return; }
            }
            await pc.setRemoteDescription(description);
            await flushPendingIce(fromUserId, pc);
            const firstOffer = await attachLocalMedia(pc);
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            send({ type: 'signal', targetUserId: fromUserId, payload: { sdp: pc.localDescription } });
            const activeScreen = screenStreamRef.current;
            if (firstOffer && activeScreen) {
              activeScreen.getTracks().forEach((track) => { try { pc.addTrack(track, activeScreen); } catch { /* ignore */ } });
              renegotiatePeer(fromUserId, pc);
            }
          } else if (description.type === 'answer') {
            if (pc.signalingState !== 'have-local-offer') return;
            await pc.setRemoteDescription(description);
            await flushPendingIce(fromUserId, pc);
          }
        } else if (payload.candidate) {
          if (!pc.remoteDescription) {
            const queued = pendingIce.get(fromUserId) || [];
            queued.push(payload.candidate);
            pendingIce.set(fromUserId, queued);
            return;
          }
          try { await pc.addIceCandidate(payload.candidate); } catch { /* ignore */ }
        }
      });
    };

    const dropPeer = (userId) => {
      const pc = pcs.get(userId);
      if (pc) { pc.onicecandidate = null; pc.ontrack = null; pc.close(); pcs.delete(userId); }
      clearPeerMedia(userId);
    };

    const handleMessage = (raw) => {
      let data;
      try {
        data = JSON.parse(raw);
      } catch {
        return;
      }
      switch (data.type) {
        case 'ready': {
          setSelf(data.self);
          selfUserId = data.self?.userId || null;
          setHandRaised(Boolean(data.self?.handRaised));
          setTitle(data.room?.title || 'Meeting');
          const everyone = asArray(data.participants);
          setParticipants(Object.fromEntries(everyone.filter((p) => p.status !== 'WAITING').map((p) => [p.userId, p])));
          setWaiting(everyone.filter((p) => p.status === 'WAITING'));
          setScreenShare(data.screenShare || null);
          screenShareRef.current = data.screenShare || null;
          applyIceServers(data.iceServers, data.iceServersExpiresAt);
          if (screenStreamRef.current && data.screenShare?.userId !== selfUserId) {
            const shareState = { userId: selfUserId, displayName: data.self?.displayName || 'You', streamId: screenStreamRef.current.id };
            setScreenShare(shareState);
            screenShareRef.current = shareState;
            send({ type: 'screen-share-start', streamId: shareState.streamId });
          }
          setStatus('live');
          const perms = data.room?.permissions;
          const nextPerms = {
            chat: perms ? Boolean(perms.chat) : true,
            microphone: perms ? Boolean(perms.microphone) : true,
            camera: perms ? Boolean(perms.camera) : true,
          };
          setPermissions(nextPerms);
          const hostRole = data.self?.role === 'HOST' || data.self?.role === 'CO_HOST';
          if (!hostRole && !nextPerms.microphone) {
            (local?.getAudioTracks() || []).forEach((track) => { track.enabled = false; });
            micRef.current = false;
            setMicOn(false);
          }
          if (!hostRole && !nextPerms.camera) {
            releaseCamera();
            camRef.current = false;
            setCamOn(false);
          }
          send({ type: 'state', muted: !micRef.current, video: camRef.current });
          if (Array.isArray(data.messages)) {
            setMessages(asArray(data.messages));
          } else if (!providedToken) {
            meetingApi.messages(roomId).then((list) => { if (!cancelled) setMessages(asArray(list)); }).catch(() => {});
          }
          break;
        }
        case 'participant-joined': {
          const p = data.participant;
          if (!p?.userId) break;
          setWaiting((list) => list.filter((x) => x.userId !== p.userId && x.id !== p.id));
          setParticipants((state) => ({ ...state, [p.userId]: { handRaised: false, ...p } }));
          // A join (including a page refresh) means the other side has a brand new
          // connection, so never renegotiate over the old one.
          dropPeer(p.userId);
          offerTo(p.userId);
          break;
        }
        case 'waiting-joined': {
          const p = data.participant;
          if (!p?.id) break;
          setWaiting((list) => (list.some((x) => x.id === p.id) ? list : [...list, p]));
          break;
        }
        case 'waiting-removed':
          if (data.participantId) setWaiting((list) => list.filter((x) => x.id !== data.participantId));
          break;
        case 'participant-invited':
        case 'participant-rejected': {
          const p = data.participant;
          if (!p?.id) break;
          if (pendingDecisionRef.current?.participantId === p.id) pendingDecisionRef.current = null;
          setWaiting((list) => list.filter((x) => x.id !== p.id));
          break;
        }
        case 'participant-left':
        case 'participant-removed': {
          const userId = data.userId;
          if (!userId) break;
          setParticipants((state) => { const next = { ...state }; delete next[userId]; return next; });
          if (screenShareRef.current?.userId === userId) {
            setScreenShare(null);
            screenShareRef.current = null;
            setRemoteScreenStreams((state) => { const next = { ...state }; delete next[userId]; return next; });
          }
          dropPeer(userId);
          break;
        }
        case 'participant-state':
          setParticipants((state) => (state[data.userId] ? { ...state, [data.userId]: { ...state[data.userId], muted: Boolean(data.muted), video: Boolean(data.video) } } : state));
          break;
        case 'participant-hand':
          setParticipants((state) => (state[data.userId] ? { ...state, [data.userId]: { ...state[data.userId], handRaised: Boolean(data.handRaised) } } : state));
          break;
        case 'chat':
          if (data.message) setMessages((list) => [...list, data.message]);
          break;
        case 'signal':
          handleSignal(data);
          break;
        case 'ice-servers':
          applyIceServers(data.iceServers, data.iceServersExpiresAt);
          break;
        case 'screen-share-started': {
          const share = data.screenShare;
          if (!share?.userId) break;
          setScreenShare(share);
          screenShareRef.current = share;
          if (share.userId !== selfUserId) {
            screenStreamIds.set(share.userId, new Set());
            screenTrackIds.set(share.userId, new Set());
          }
          break;
        }
        case 'screen-share-stopped': {
          const stoppedUserId = data.userId || screenShareRef.current?.userId;
          setScreenShare((current) => (!current || current.userId === stoppedUserId ? null : current));
          if (screenShareRef.current && (!stoppedUserId || screenShareRef.current.userId === stoppedUserId)) screenShareRef.current = null;
          if (stoppedUserId) {
            setRemoteScreenStreams((state) => { const next = { ...state }; delete next[stoppedUserId]; return next; });
            setScreenAudioStreams((state) => { const next = { ...state }; delete next[stoppedUserId]; return next; });
            screenStreamIds.delete(stoppedUserId);
            screenTrackIds.delete(stoppedUserId);
          }
          break;
        }
        case 'mute-all':
          if (micRef.current) {
            (local?.getAudioTracks() || []).forEach((track) => { track.enabled = false; });
            micRef.current = false;
            setMicOn(false);
            send({ type: 'state', muted: true, video: camRef.current });
          }
          break;
        case 'kicked':
          setStatus('kicked');
          setError(data.reason === 'removed' ? 'The host removed you from this meeting.' : 'Your access to this meeting ended.');
          break;
        case 'room-ended':
          setStatus('ended');
          break;
        case 'room-status':
          break;
        case 'error': {
          const pending = pendingDecisionRef.current;
          if (pending) {
            pendingDecisionRef.current = null;
            const call = pending.decision === 'admit' ? meetingApi.admit(roomId, pending.participantId) : meetingApi.reject(roomId, pending.participantId);
            call
              .then(() => setWaiting((list) => list.filter((p) => p.id !== pending.participantId)))
              .catch((err) => toast.error(apiErrorMessage(err)));
            break;
          }
          if (data.code === 'SCREEN_SHARE_CONFLICT') { toast.error(data.message || 'Someone else is already presenting.'); break; }
          if (data.code !== 'TARGET_OFFLINE') setError(data.message || '');
          break;
        }
        default:
          break;
      }
    };

    const start = async () => {
      let token = providedToken;
      try {
        if (!token) token = (await meetingApi.joinToken(roomId))?.token;
      } catch (err) {
        if (cancelled) return;
        setStatus('error');
        setError(apiErrorMessage(err));
        return;
      }
      if (!token) {
        setStatus('error');
        setError('Could not get access to this meeting.');
        return;
      }

      if (import.meta.env.DEV && navigator.permissions?.query) {
        navigator.permissions.query({ name: 'microphone' })
          .then((result) => { diagnosticsRef.current.micPermission = result.state; })
          .catch(() => { diagnosticsRef.current.micPermission = 'unavailable'; });
      }
      try {
        local = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 } }, audio: true });
      } catch (err) {
        diagnosticsRef.current.captureError = err?.name || 'UnknownError';
        try {
          local = await navigator.mediaDevices.getUserMedia({ audio: true });
          camRef.current = false;
          setCamOn(false);
        } catch (audioErr) {
          diagnosticsRef.current.captureError = audioErr?.name || err?.name || 'UnknownError';
          local = new MediaStream();
          micRef.current = false;
          camRef.current = false;
          setMicOn(false);
          setCamOn(false);
        }
      }
      if (cancelled) {
        local?.getTracks().forEach((track) => track.stop());
        return;
      }
      localRef.current = local;
      refreshPreview();
      if (import.meta.env.DEV) {
        console.info('[meeting-audio] local capture', {
          permission: diagnosticsRef.current.micPermission,
          captureError: diagnosticsRef.current.captureError,
          audioTracks: streamAudioReport(local),
        });
        (local?.getAudioTracks() || []).forEach((track) => {
          track.onmute = () => console.info('[meeting-audio] local mic muted by browser', { id: track.id });
          track.onunmute = () => console.info('[meeting-audio] local mic unmuted by browser', { id: track.id });
          track.onended = () => console.info('[meeting-audio] local mic ended', { id: track.id });
        });
      }

      ws = new WebSocket(`${wsBase()}/ws/meetings?token=${encodeURIComponent(token)}`);
      wsRef.current = ws;
      ws.onmessage = (event) => handleMessage(event.data);
      ws.onclose = () => {
        if (cancelled || closedRef.current) return;
        setStatus((current) => (current === 'ended' || current === 'kicked' ? current : 'disconnected'));
      };
      ws.onerror = () => {};
    };

    start();

    return () => {
      cancelled = true;
      closedRef.current = true;
      if (iceRefreshTimer) clearTimeout(iceRefreshTimer);
      signalingQueues.clear();
      pendingIce.clear();
      screenStreamIds.clear();
      screenTrackIds.clear();
      activityMap.clear();
      try { ws?.close(1000); } catch { /* ignore */ }
      wsRef.current = null;
      for (const pc of pcs.values()) { try { pc.close(); } catch { /* ignore */ } }
      pcs.clear();
      localRef.current?.getTracks().forEach((track) => track.stop());
      const screen = screenStreamRef.current;
      if (screen) screen.getTracks().forEach((track) => { track.onended = null; try { track.stop(); } catch { /* ignore */ } });
      screenStreamRef.current = null; screenTrackRef.current = null;
      setLocalScreenStream(null);
      meetingApi.leave(roomId).catch(() => {});
    };
  }, [roomId, providedToken, send, enqueueSignaling, renegotiatePeer, releaseCamera, refreshPreview]);

  const isHostUser = self?.role === 'HOST' || self?.role === 'CO_HOST';

  useEffect(() => {
    if (!isHostUser || status !== 'live') return undefined;
    let live = true;
    const load = () => {
      meetingApi.waiting(roomId)
        .then((list) => { if (live) setWaiting(asArray(list)); })
        .catch(() => {});
    };
    load();
    const id = setInterval(load, 5000);
    return () => { live = false; clearInterval(id); };
  }, [isHostUser, status, roomId]);

  const decideWaiting = (participantId, decision) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      pendingDecisionRef.current = { participantId, decision };
      send({ type: decision, participantId });
      return;
    }
    const call = decision === 'admit' ? meetingApi.admit(roomId, participantId) : meetingApi.reject(roomId, participantId);
    call
      .then(() => setWaiting((list) => list.filter((p) => p.id !== participantId)))
      .catch((err) => toast.error(apiErrorMessage(err)));
  };

  const admitWaiting = (participantId) => decideWaiting(participantId, 'admit');
  const rejectWaiting = (participantId) => decideWaiting(participantId, 'reject');

  // Opens a new device track and sends it to everyone. Returns false if that failed.
  const acquireTrack = async (kind) => {
    const stream = localRef.current;
    if (!stream) return false;
    try {
      const capture = await navigator.mediaDevices.getUserMedia(
        kind === 'video' ? { video: { width: { ideal: 1280 } } } : { audio: true },
      );
      const [track] = capture.getTracks();
      // The user may have left while the browser was still opening the device.
      if (closedRef.current || localRef.current !== stream) {
        track.stop();
        return false;
      }
      stream.addTrack(track);
      await replaceOnPeers(kind, track);
      refreshPreview();
      return true;
    } catch (err) {
      toast.error(err?.name === 'NotAllowedError'
        ? `Allow ${kind === 'video' ? 'camera' : 'microphone'} access in your browser settings.`
        : `Could not start your ${kind === 'video' ? 'camera' : 'microphone'}.`);
      return false;
    }
  };

  const toggleMic = async () => {
    if (!permissions.microphone && !isHostUser) return;
    if (micBusyRef.current) return;
    const next = !micRef.current;
    const tracks = (localRef.current?.getAudioTracks() || []).filter((t) => t.readyState === 'live');
    if (next && !tracks.length) {
      micBusyRef.current = true;
      localRef.current?.getAudioTracks().forEach((t) => localRef.current.removeTrack(t));
      const ok = await acquireTrack('audio');
      micBusyRef.current = false;
      if (!ok) return;
    }
    tracks.forEach((track) => { track.enabled = next; });
    micRef.current = next;
    setMicOn(next);
    send({ type: 'state', muted: !next, video: camRef.current });
  };

  const toggleCam = async () => {
    if (!permissions.camera && !isHostUser) return;
    if (camBusyRef.current) return;
    const next = !camRef.current;
    if (next) {
      camBusyRef.current = true;
      const ok = await acquireTrack('video');
      camBusyRef.current = false;
      if (!ok) return;
    } else {
      releaseCamera();
    }
    camRef.current = next;
    setCamOn(next);
    send({ type: 'state', muted: !micRef.current, video: next });
  };

  const toggleHand = () => {
    const next = !handRaised;
    setHandRaised(next);
    send({ type: 'hand', raised: next });
  };

  const startScreenShare = async () => {
    if (!screenSupported) { toast.error(screenShareSupport.message || 'Screen sharing is not supported in this browser.'); return; }
    if (screenShare && screenShare.userId !== selfId) { toast.error(`${screenShare.displayName || 'Another participant'} is already presenting.`); return; }
    if (screenStarting || isPresenting) return;
    setScreenStarting(true);
    let displayStream = null;
    try {
      displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      const [videoTrack] = displayStream.getVideoTracks();
      if (!videoTrack) { displayStream.getTracks().forEach((t) => { try { t.stop(); } catch { /* ignore */ } }); toast.error('No screen video track was available.'); return; }
      try { videoTrack.contentHint = 'detail'; } catch { /* ignore */ }
      screenStreamRef.current = displayStream;
      screenTrackRef.current = videoTrack;
      setLocalScreenStream(displayStream);
      const shareState = { userId: selfId, displayName: self?.displayName || 'You', streamId: displayStream.id };
      setScreenShare(shareState);
      screenShareRef.current = shareState;
      for (const [userId, pc] of pcsRef.current.entries()) {
        displayStream.getTracks().forEach((track) => { try { pc.addTrack(track, displayStream); } catch { /* ignore */ } });
        renegotiatePeer(userId, pc);
      }
      send({ type: 'screen-share-start', streamId: displayStream.id });
      toast.success('You are presenting your screen.');
      videoTrack.onended = () => { stopLocalScreenShare(true, 'browser-stop'); };
    } catch (err) {
      const message = screenShareErrorMessage(err, screenShareSupport);
      if (message) toast.error(message);
      if (displayStream) displayStream.getTracks().forEach((t) => { t.onended = null; try { t.stop(); } catch { /* ignore */ } });
      screenStreamRef.current = null; screenTrackRef.current = null;
      setLocalScreenStream(null);
      setScreenShare((current) => (current?.userId === selfId ? null : current));
    } finally { setScreenStarting(false); }
  };

  const stopScreenShare = () => { stopLocalScreenShare(true, 'user'); toast.success('Screen sharing stopped.'); };

  const sendChat = (event) => {
    event.preventDefault();
    if (!permissions.chat && !isHostUser) return;
    const body = draft.trim();
    if (!body) return;
    send({ type: 'chat', body });
    setDraft('');
  };

  const leave = () => {
    closedRef.current = true;
    stopLocalScreenShare(true, 'leave');
    try { wsRef.current?.close(1000); } catch { /* ignore */ }
    meetingApi.leave(roomId).catch(() => {});
    if (from === 'admin') navigate('/admin/meetings');
    else if (from === 'public') navigate('/');
    else navigate('/publishing/dashboard?tab=live');
  };

  const muteAll = () => send({ type: 'mute-all' });
  const removeParticipant = (userId) => send({ type: 'remove', userId });
  const endMeeting = async () => {
    const ok = await confirmDialog({
      title: 'End meeting',
      message: 'End this meeting for everyone?',
      confirmLabel: 'End meeting',
    });
    if (ok) send({ type: 'end' });
  };

  if (status === 'error') {
    return (
      <div className="grid min-h-screen place-items-center bg-black px-4 text-white">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#141414] p-8 text-center">
          <h1 className="text-xl font-black">Cannot join meeting</h1>
          <p className="mt-2 text-sm text-white/55">{error}</p>
          <button type="button" onClick={() => navigate(-1)} className="mt-6 rounded-lg bg-white/10 px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-white/20">Go back</button>
        </div>
      </div>
    );
  }

  if (status === 'kicked' || status === 'ended' || status === 'disconnected') {
    return (
      <div className="grid min-h-screen place-items-center bg-black px-4 text-white">
        <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#141414] p-8 text-center">
          <h1 className="text-xl font-black">{status === 'ended' ? 'Meeting ended' : status === 'kicked' ? 'Removed from meeting' : 'Connection lost'}</h1>
          <p className="mt-2 text-sm text-white/55">{status === 'ended' ? 'The host has ended this meeting.' : status === 'kicked' ? error : 'The live connection dropped. Rejoin to continue.'}</p>
          <div className="mt-6 flex justify-center gap-2">
            <button type="button" onClick={() => window.location.reload()} className="rounded-lg bg-[#e10613] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#c40510]">Rejoin</button>
            <button type="button" onClick={leave} className="rounded-lg bg-white/10 px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-white/20">Leave</button>
          </div>
        </div>
      </div>
    );
  }

  const list = Object.values(participants).sort((a, b) => {
    const rank = { HOST: 0, CO_HOST: 1, ATTENDEE: 2 };
    return (rank[a.role] ?? 3) - (rank[b.role] ?? 3);
  });
  const isHost = self?.role === 'HOST' || self?.role === 'CO_HOST';
  const handCount = list.filter((p) => p.userId !== selfId && p.handRaised).length;

  return (
    <div className="flex min-h-screen flex-col bg-[#050505] text-white">
      {Object.entries(audioStreams).map(([userId, stream]) => (
        <RemoteAudio key={`mic-${userId}`} stream={stream} unlockTick={audioUnlockTick} onPlaybackState={setAudioBlocked} />
      ))}
      {Object.entries(screenAudioStreams).map(([userId, stream]) => (
        <RemoteAudio key={`screen-${userId}`} stream={stream} unlockTick={audioUnlockTick} onPlaybackState={setAudioBlocked} />
      ))}
      {audioBlocked && (
        <button
          type="button"
          onClick={() => setAudioUnlockTick((tick) => tick + 1)}
          className="flex items-center justify-center gap-2 bg-amber-500/15 px-4 py-2 text-center text-xs font-semibold text-amber-200 ring-1 ring-amber-400/30"
        >
          <FiVolumeX size={13} /> Browser blocked audio playback — click here to enable sound
        </button>
      )}
      {!screenSupported && !screenShare && (
        <div className="bg-white/5 px-4 py-2 text-center text-xs text-white/60 ring-1 ring-white/10" title={screenShareSupport.message}>
          {screenShareSupport.inlineNotice}
        </div>
      )}
      <header className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-black">{title}</p>
          <p className="text-[10px] uppercase tracking-wider text-white/40">
            {status === 'connecting' ? 'Connecting...' : `${list.length} participant${list.length === 1 ? '' : 's'}`}
            {screenShare && <span className="ml-2 text-red-300"><FiMonitor className="mr-1 inline" size={10} />{presenterName} presenting</span>}
            {handCount > 0 && <span className="ml-2 text-amber-300"><FaHandPaper className="mr-1 inline" size={10} />{handCount} hand{handCount === 1 ? '' : 's'} raised</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isHost && (
            <>
              <button type="button" onClick={muteAll} title="Mute everyone" className="hidden items-center gap-1.5 rounded-lg border border-white/15 px-2.5 py-2 text-[10px] font-bold uppercase tracking-wider text-white/70 hover:bg-white/10 sm:inline-flex"><FiVolumeX /> Mute all</button>
              <button type="button" onClick={endMeeting} className="rounded-lg border border-red-500/40 px-2.5 py-2 text-[10px] font-bold uppercase tracking-wider text-red-300 hover:bg-red-500/10">End</button>
            </>
          )}
          {(permissions.chat || isHost) && <button type="button" onClick={() => setChatOpen((open) => !open)} className="relative grid h-9 w-9 place-items-center rounded-lg border border-white/15 text-white/70 hover:bg-white/10"><FiMessageSquare /></button>}
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="relative flex min-h-0 flex-1 overflow-hidden bg-[#050505] p-2 sm:p-3">
            {screenShare ? (
              <div className="flex h-full w-full min-h-0 flex-col gap-2">
                <ScreenShareStage stream={isPresenting ? localScreenStream : remoteScreenStream} presenterName={presenterName} />
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {tiles.map((tile) => (
                    <div key={tile.key} className="w-40 shrink-0 sm:w-52">
                      <VideoTile stream={tile.stream} label={tile.label} role={tile.role} muted={tile.muted} videoOff={tile.videoOff} isSelf={tile.isSelf} handRaised={tile.handRaised} speaking={tile.speaking} level={tile.level} waveTick={tile.waveTick} connection={tile.connection} />
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div ref={stageRef} className="flex h-full w-full flex-wrap content-center items-center justify-center" style={{ gap: tileGap }}>
                {tiles.map((tile) => (
                  <VideoTile
                    key={tile.key}
                    stream={tile.stream}
                    label={tile.label}
                    role={tile.role}
                    muted={tile.muted}
                    videoOff={tile.videoOff}
                    isSelf={tile.isSelf}
                    handRaised={tile.handRaised}
                    speaking={tile.speaking}
                    level={tile.level}
                    waveTick={tile.waveTick}
                    connection={tile.connection}
                    size={tileSize.width > 0 ? tileSize : null}
                  />
                ))}
              </div>
            )}
            {status === 'connecting' && (
              <div className="absolute inset-0 grid place-items-center bg-[#050505]">
                <div className="flex items-center gap-2 text-sm text-white/50"><Spinner /> Connecting to the meeting...</div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 px-3 py-3">
            <div className="flex items-center gap-2 rounded-full bg-[#202124] px-3 py-2 shadow-lg shadow-black/40">
              <button type="button" onClick={toggleMic} disabled={!permissions.microphone && !isHost} className={`grid h-11 w-11 place-items-center rounded-full text-lg transition ${micOn ? 'bg-[#3c4043] text-white hover:bg-[#4a4d51]' : 'bg-[#ea4335] text-white hover:bg-[#d93025]'} disabled:cursor-not-allowed disabled:opacity-40`} title={!permissions.microphone && !isHost ? 'Microphone disabled by host' : micOn ? 'Mute' : 'Unmute'}>{micOn ? <FiMic /> : <FiMicOff />}</button>
              <button type="button" onClick={toggleCam} disabled={!permissions.camera && !isHost} className={`grid h-11 w-11 place-items-center rounded-full text-lg transition ${camOn ? 'bg-[#3c4043] text-white hover:bg-[#4a4d51]' : 'bg-[#ea4335] text-white hover:bg-[#d93025]'} disabled:cursor-not-allowed disabled:opacity-40`} title={!permissions.camera && !isHost ? 'Camera disabled by host' : camOn ? 'Turn camera off' : 'Turn camera on'}>{camOn ? <FiVideo /> : <FiVideoOff />}</button>
              <button type="button" onClick={isPresenting ? stopScreenShare : startScreenShare} disabled={screenStarting || (!screenSupported && !isPresenting) || (!isPresenting && Boolean(screenShare))} className={`inline-flex h-11 items-center gap-2 rounded-full px-4 text-xs font-bold uppercase tracking-wider transition ${isPresenting ? 'bg-red-500/20 text-red-200 ring-1 ring-red-500/40 hover:bg-red-500/30' : 'bg-[#3c4043] text-white/90 hover:bg-[#4a4d51]'} disabled:cursor-not-allowed disabled:opacity-40`} title={!screenSupported ? screenShareSupport.title : isPresenting ? 'Stop presenting' : screenShare ? `${screenShare.displayName || 'Another participant'} is already presenting` : 'Share your screen'}>
                <FiMonitor className="text-base" /> <span className="hidden sm:inline">{screenStarting ? 'Starting...' : isPresenting ? 'Stop sharing' : screenSupported ? 'Share screen' : 'Screen unavailable'}</span>
              </button>
              <button type="button" onClick={toggleHand} aria-pressed={handRaised} className={`inline-flex h-11 items-center gap-2 rounded-full px-4 text-xs font-bold uppercase tracking-wider transition ${handRaised ? 'bg-amber-400 text-black hover:bg-amber-300' : 'bg-[#3c4043] text-white/90 hover:bg-[#4a4d51]'}`} title={handRaised ? 'Lower your hand' : 'Raise your hand to ask a question'}><FaHandPaper /> <span className="hidden sm:inline">{handRaised ? 'Lower hand' : 'Raise hand'}</span></button>
              <button type="button" onClick={leave} className="ml-1 inline-flex h-11 items-center gap-2 rounded-full bg-[#ea4335] px-5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#d93025]"><FiPhoneOff /> Leave</button>
            </div>
          </div>
        </main>

        {chatOpen && (
          <aside className="flex w-full max-w-sm flex-col border-l border-white/10 bg-[#0b0b0b]">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div className="flex gap-1 rounded-lg bg-white/5 p-1">
                <button type="button" onClick={() => setChatOpen(true)} className="rounded px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white/60">Chat</button>
                <button type="button" onClick={() => { setChatOpen(false); }} className="rounded px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white/60">Close</button>
              </div>
              <button type="button" onClick={() => setChatOpen(false)} className="text-white/50 hover:text-white"><FiX /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              {messages.length === 0 && <p className="text-xs text-white/40">No messages yet. Say hello.</p>}
              <ul className="space-y-3">
                {messages.map((message) => (
                  <li key={message.id}>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-white/40">{message.senderName}{message.userId === selfId ? ' (you)' : ''}</p>
                    <p className="mt-0.5 break-words rounded-lg bg-white/[0.06] px-3 py-2 text-sm text-white/80">{message.body}</p>
                  </li>
                ))}
              </ul>
            </div>
            <form onSubmit={sendChat} className="flex items-center gap-2 border-t border-white/10 p-3">
              <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={2000} placeholder="Message" className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/50 px-3 py-2 text-sm text-white placeholder-white/35 outline-none focus:border-[#e10613]" />
              <button type="submit" className="grid h-9 w-9 place-items-center rounded-lg bg-[#e10613] text-white hover:bg-[#c40510]"><FiSend /></button>
            </form>
          </aside>
        )}

        {!chatOpen && isHost && (
          <aside className="hidden w-64 flex-col border-l border-white/10 bg-[#0b0b0b] lg:flex">
            {waiting.length > 0 && (
              <div className="border-b border-white/10">
                <p className="px-4 pt-3 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300/80">Waiting room ({waiting.length})</p>
                <ul className="p-2">
                  {waiting.map((p) => (
                    <li key={p.id} className="rounded-lg px-2 py-2 text-xs hover:bg-white/5">
                      <p className="truncate font-bold text-white/80">{p.displayName || 'Guest'}</p>
                      <p className="truncate text-[10px] text-white/35">{p.guestEmail || 'Guest'}</p>
                      <div className="mt-1.5 flex gap-1.5">
                        <button type="button" onClick={() => admitWaiting(p.id)} className="rounded bg-emerald-500/15 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300 hover:bg-emerald-500/25">Admit</button>
                        <button type="button" onClick={() => rejectWaiting(p.id)} className="rounded bg-red-500/10 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-red-300 hover:bg-red-500/20">Decline</button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="border-b border-white/10 px-4 py-3 font-mono text-[10px] font-bold uppercase tracking-wider text-white/40"><FiUsers className="mr-1 inline" /> Participants</p>
            <ul className="flex-1 overflow-y-auto p-2">
              {list.map((p) => (
                <li key={p.userId} className="flex items-center justify-between gap-2 rounded-lg px-2 py-2 text-xs hover:bg-white/5">
                  <span className="min-w-0 truncate text-white/75">
                    {p.handRaised && <FaHandPaper className="mr-1 inline text-amber-300" size={11} title="Hand raised" />}
                    {p.displayName || 'Guest'}{p.userId === selfId ? ' (you)' : ''}
                  </span>
                  {p.userId !== selfId && p.role !== 'HOST' && (
                    <button type="button" onClick={() => removeParticipant(p.userId)} className="text-red-400/70 hover:text-red-300" title="Remove"><FiUserX /></button>
                  )}
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
    </div>
  );
}