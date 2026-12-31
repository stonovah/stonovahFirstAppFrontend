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
import { DEFAULT_ICE_SERVERS, buildIceConfig, iceRefreshDelayMs } from '../../utils/meetingIce';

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

function VideoTile({ stream, label, role, muted, videoOff, isSelf, handRaised, size }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream || null;
  }, [stream]);
  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-[#202124] ring-1 ring-white/10 ${size ? '' : 'aspect-video w-full'}`}
      style={size ? { width: size.width, height: size.height } : undefined}
    >
      <video ref={ref} autoPlay playsInline muted={isSelf} className="h-full w-full object-cover" />
      {videoOff && (
        <div className="absolute inset-0 grid place-items-center bg-[#202124]">
          <div className="grid h-[26%] max-h-24 min-h-10 w-[26%] min-w-10 max-w-24 place-items-center rounded-full bg-[#3c4043] text-xl font-semibold text-white">
            {(label || '?').slice(0, 1).toUpperCase()}
          </div>
        </div>
      )}
      {handRaised && (
        <div className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-black shadow">
          <FaHandPaper size={11} />
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/70 via-black/20 to-transparent px-2.5 py-2">
        <span className="truncate text-xs font-semibold text-white drop-shadow">{label}{isSelf ? ' (You)' : ''}</span>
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

function ScreenShareStage({ stream, presenterName, isSelf }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.srcObject = stream || null; }, [stream]);
  return (
    <div className="relative flex min-h-0 flex-1 overflow-hidden rounded-2xl bg-black ring-1 ring-white/10">
      <video ref={ref} autoPlay playsInline muted={isSelf} className="h-full w-full object-contain bg-black" />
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
  const renegotiationRef = useRef(new Map());
  const stage = useElementSize(stageRef);

  useEffect(() => { screenShareRef.current = screenShare; }, [screenShare]);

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
      }));
    return [selfTile, ...others];
  }, [localStream, self, micOn, camOn, handRaised, participants, selfId, streams]);

  const tileGap = stage.width > 0 && stage.width < 640 ? 6 : 10;
  const tileSize = computeTileSize(tiles.length, Math.max(stage.width, 0), Math.max(stage.height, 0), tileGap);

  const send = useCallback((payload) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload));
  }, []);

  const screenSupported = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia;
  const isPresenting = screenShare?.userId === selfId;
  const remoteScreenStream = screenShare?.userId ? remoteScreenStreams[screenShare.userId] : null;
  const presenterName = screenShare?.userId === selfId ? 'You' : (screenShare?.displayName || participants[screenShare?.userId]?.displayName || 'A participant');

  const renegotiatePeer = useCallback((userId, pc = pcsRef.current.get(userId)) => {
    if (!pc || pc.signalingState !== 'stable') return;
    const previous = renegotiationRef.current.get(userId) || Promise.resolve();
    const next = previous.then(async () => {
      if (pcsRef.current.get(userId) !== pc || pc.signalingState !== 'stable') return;
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      send({ type: 'signal', targetUserId: userId, payload: { sdp: pc.localDescription } });
    }).catch(() => {});
    renegotiationRef.current.set(userId, next);
  }, [send]);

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
    const renegotiationQueues = renegotiationRef.current;
    const cameraStreamIds = new Map();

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
      const looksLikeScreen = Boolean(share && share.userId === fromUserId && (share.streamId === stream.id || (event.track.kind === 'video' && knownCameraId && knownCameraId !== stream.id)));
      if (looksLikeScreen) {
        setRemoteScreenStreams((state) => ({ ...state, [fromUserId]: stream }));
        event.track.onended = () => {
          setRemoteScreenStreams((state) => {
            const current = state[fromUserId];
            if (!current || current.id !== stream.id) return state;
            const next = { ...state }; delete next[fromUserId]; return next;
          });
        };
        return;
      }
      if (event.track.kind === 'video' || event.track.kind === 'audio') {
        if (event.track.kind === 'video' && !knownCameraId) cameraStreamIds.set(fromUserId, stream.id);
        setStreams((state) => ({ ...state, [fromUserId]: stream }));
      }
    };

    const createPeer = (userId) => {
      if (pcs.has(userId)) return pcs.get(userId);
      const pc = new RTCPeerConnection(iceConfigRef.current);
      pcs.set(userId, pc);
      if (local) {
        local.getTracks().forEach((track) => pc.addTrack(track, local));
      } else {
        pc.addTransceiver('audio', { direction: 'recvonly' });
        pc.addTransceiver('video', { direction: 'recvonly' });
      }
      const activeScreen = screenStreamRef.current;
      if (activeScreen) {
        activeScreen.getTracks().forEach((track) => { try { pc.addTrack(track, activeScreen); } catch { /* ignore */ } });
      }
      pc.onicecandidate = (event) => {
        if (event.candidate) send({ type: 'signal', targetUserId: userId, payload: { candidate: event.candidate } });
      };
      pc.ontrack = (event) => classifyRemoteTrack(userId, event);
      pc.onconnectionstatechange = () => {
        if (['failed', 'closed'].includes(pc.connectionState)) {
          pcs.delete(userId);
          cameraStreamIds.delete(userId);
          setStreams((state) => { const next = { ...state }; delete next[userId]; return next; });
          setRemoteScreenStreams((state) => { const next = { ...state }; delete next[userId]; return next; });
        }
      };
      return pc;
    };

    const offerTo = (userId) => {
      renegotiatePeer(userId, createPeer(userId));
    };

    const handleSignal = async ({ fromUserId, payload }) => {
      if (!fromUserId || !payload) return;
      try {
        const pc = createPeer(fromUserId);
        if (payload.sdp) {
          await pc.setRemoteDescription(payload.sdp);
          if (payload.sdp.type === 'offer') {
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            send({ type: 'signal', targetUserId: fromUserId, payload: { sdp: pc.localDescription } });
          }
        } else if (payload.candidate) {
          await pc.addIceCandidate(payload.candidate);
        }
      } catch {
        // ignore transient WebRTC errors
      }
    };

    const dropPeer = (userId) => {
      const pc = pcs.get(userId);
      if (pc) { pc.onicecandidate = null; pc.ontrack = null; pc.close(); pcs.delete(userId); }
      cameraStreamIds.delete(userId);
      setStreams((state) => { const next = { ...state }; delete next[userId]; return next; });
      setRemoteScreenStreams((state) => { const next = { ...state }; delete next[userId]; return next; });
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
            (local?.getVideoTracks() || []).forEach((track) => { track.enabled = false; });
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
          if (share.userId === selfUserId) break;
          setStreams((state) => {
            const current = state[share.userId];
            if (current && current.id === share.streamId) {
              if (cameraStreamIds.get(share.userId) === share.streamId) cameraStreamIds.delete(share.userId);
              const next = { ...state }; delete next[share.userId];
              setRemoteScreenStreams((rm) => ({ ...rm, [share.userId]: current }));
              return next;
            }
            return state;
          });
          break;
        }
        case 'screen-share-stopped': {
          const stoppedUserId = data.userId || screenShareRef.current?.userId;
          setScreenShare((current) => (!current || current.userId === stoppedUserId ? null : current));
          if (screenShareRef.current && (!stoppedUserId || screenShareRef.current.userId === stoppedUserId)) screenShareRef.current = null;
          if (stoppedUserId) setRemoteScreenStreams((state) => { const next = { ...state }; delete next[stoppedUserId]; return next; });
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

      try {
        local = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 } }, audio: true });
      } catch {
        try {
          local = await navigator.mediaDevices.getUserMedia({ audio: true });
          camRef.current = false;
          setCamOn(false);
        } catch {
          local = null;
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
      setLocalStream(local);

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
      renegotiationQueues.clear();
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
  }, [roomId, providedToken, send, renegotiatePeer]);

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

  const toggleMic = () => {
    if (!permissions.microphone && !isHostUser) return;
    const next = !micRef.current;
    (localRef.current?.getAudioTracks() || []).forEach((track) => { track.enabled = next; });
    micRef.current = next;
    setMicOn(next);
    send({ type: 'state', muted: !next, video: camRef.current });
  };

  const toggleCam = () => {
    if (!permissions.camera && !isHostUser) return;
    const next = !camRef.current;
    (localRef.current?.getVideoTracks() || []).forEach((track) => { track.enabled = next; });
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
    if (!screenSupported) { toast.error('Screen sharing is not supported in this browser.'); return; }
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
      const name = err?.name;
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') toast.error('Screen sharing permission was denied.');
      else if (name === 'NotFoundError') toast.error('No screen or window was available to share.');
      else if (name === 'NotReadableError') toast.error('The selected screen could not be captured.');
      else if (name === 'SecurityError') toast.error('Screen sharing requires a secure (HTTPS) context.');
      else if (name !== 'AbortError') toast.error('Could not start screen sharing.');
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
                <ScreenShareStage stream={isPresenting ? localScreenStream : remoteScreenStream} presenterName={presenterName} isSelf={isPresenting} />
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {tiles.map((tile) => (
                    <div key={tile.key} className="w-40 shrink-0 sm:w-52">
                      <VideoTile stream={tile.stream} label={tile.label} role={tile.role} muted={tile.muted} videoOff={tile.videoOff} isSelf={tile.isSelf} handRaised={tile.handRaised} />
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
              <button type="button" onClick={isPresenting ? stopScreenShare : startScreenShare} disabled={screenStarting || (!isPresenting && Boolean(screenShare))} className={`inline-flex h-11 items-center gap-2 rounded-full px-4 text-xs font-bold uppercase tracking-wider transition ${isPresenting ? 'bg-red-500/20 text-red-200 ring-1 ring-red-500/40 hover:bg-red-500/30' : 'bg-[#3c4043] text-white/90 hover:bg-[#4a4d51]'} disabled:cursor-not-allowed disabled:opacity-40`} title={!screenSupported ? 'Screen sharing is not supported in this browser' : isPresenting ? 'Stop presenting' : screenShare ? `${screenShare.displayName || 'Another participant'} is already presenting` : 'Share your screen'}>
                <FiMonitor className="text-base" /> <span className="hidden sm:inline">{screenStarting ? 'Starting...' : isPresenting ? 'Stop sharing' : 'Share screen'}</span>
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
