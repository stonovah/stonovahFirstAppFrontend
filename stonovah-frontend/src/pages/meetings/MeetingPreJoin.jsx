import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { FiVideo } from 'react-icons/fi';
import { meetingPublicApi } from '../../api/academy';
import { apiErrorMessage } from '../../api/apiClient';
import { Spinner } from '../talent/publicKit';

const inputCls =
  'w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-white placeholder-white/30 outline-none focus:border-[#e10613]';

export default function MeetingPreJoin() {
  const { code } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const inviteToken = params.get('invite') || undefined;

  const [room, setRoom] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [waitToken, setWaitToken] = useState('');
  const [waitState, setWaitState] = useState('');

  useEffect(() => {
    let live = true;
    setLoading(true);
    meetingPublicApi
      .get(code)
      .then((data) => { if (live) { setRoom(data); setLoadError(''); } })
      .catch((err) => { if (live) setLoadError(apiErrorMessage(err)); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [code]);

  const enterRoom = useCallback(
    (data) => {
      navigate(`/meetings/${data.roomId}?t=${encodeURIComponent(data.token)}&from=public`, { replace: true });
    },
    [navigate],
  );

  useEffect(() => {
    if (!waitToken) return undefined;
    let live = true;
    const poll = async () => {
      try {
        const status = await meetingPublicApi.waitingStatus(waitToken);
        if (!live) return;
        setWaitState(status.state);
        if (status.state === 'ADMITTED') {
          enterRoom(status);
          return;
        }
        if (status.state === 'REJECTED' || status.state === 'ENDED') return;
        setTimeout(poll, 3000);
      } catch (err) {
        if (live) setError(apiErrorMessage(err));
      }
    };
    setTimeout(poll, 3000);
    return () => { live = false; };
  }, [waitToken, enterRoom]);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (!name.trim() || !email.trim()) {
      setError('Enter your name and email to join.');
      return;
    }
    setSubmitting(true);
    try {
      const data = await meetingPublicApi.join(code, { name: name.trim(), email: email.trim(), inviteToken });
      if (data.state === 'ADMITTED') {
        enterRoom(data);
      } else if (data.state === 'WAITING') {
        setWaitToken(data.waitToken);
        setWaitState('WAITING');
      }
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const shell = (content) => (
    <div className="grid min-h-screen place-items-center bg-[#050505] px-4 py-10 text-white">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#141414] p-6 sm:p-8">{content}</div>
    </div>
  );

  if (loading) return shell(<div className="flex items-center justify-center gap-2 text-sm text-white/60"><Spinner /> Loading meeting…</div>);

  if (loadError) {
    return shell(
      <div className="text-center">
        <h1 className="text-xl font-black">Meeting unavailable</h1>
        <p className="mt-2 text-sm text-white/55">{loadError}</p>
        <Link to="/" className="mt-6 inline-block rounded-lg bg-white/10 px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-white/20">Go home</Link>
      </div>,
    );
  }

  if (waitToken) {
    return shell(
      <div className="text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-white/5 text-[#e10613]"><FiVideo size={24} /></div>
        <h1 className="mt-4 text-xl font-black">{room?.title || 'Meeting'}</h1>
        {waitState === 'REJECTED' ? (
          <>
            <p className="mt-2 text-sm text-red-300">The host declined your request to join.</p>
            <Link to="/" className="mt-6 inline-block rounded-lg bg-white/10 px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-white/20">Close</Link>
          </>
        ) : waitState === 'ENDED' ? (
          <p className="mt-2 text-sm text-white/55">This meeting has ended.</p>
        ) : (
          <>
            <div className="mt-3 flex items-center justify-center gap-2 text-sm text-white/60"><Spinner /> Waiting for the host to admit you…</div>
            <p className="mt-3 text-xs text-white/35">Keep this page open. You will enter automatically once admitted.</p>
          </>
        )}
      </div>,
    );
  }

  if (room?.requiresAuth) {
    return shell(
      <div className="text-center">
        <h1 className="text-xl font-black">{room.title}</h1>
        <p className="mt-2 text-sm text-white/55">This meeting requires an account. Sign in with the account the host invited.</p>
        <Link to="/login" className="mt-6 inline-block rounded-lg bg-[#e10613] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#c40510]">Sign in</Link>
      </div>,
    );
  }

  return shell(
    <>
      <div className="text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-white/5 text-[#e10613]"><FiVideo size={24} /></div>
        <h1 className="mt-4 text-xl font-black">{room?.title || 'Meeting'}</h1>
        <p className="mt-1 text-xs uppercase tracking-wider text-white/40">{room?.waitingRoomEnabled ? 'The host will admit you' : 'You can join right away'}</p>
        {room?.description && <p className="mt-2 text-sm text-white/55">{room.description}</p>}
      </div>
      <form onSubmit={submit} className="mt-6 space-y-3">
        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-white/45" htmlFor="meet-name">Your name</label>
          <input id="meet-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Doe" autoComplete="name" />
        </div>
        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-white/45" htmlFor="meet-email">Email</label>
          <input id="meet-email" type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jane@example.com" autoComplete="email" />
        </div>
        {inviteToken && <p className="text-[11px] text-emerald-300/80">You are using an email invitation for this meeting.</p>}
        {error && <p className="text-sm text-red-300">{error}</p>}
        <button type="submit" disabled={submitting} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#e10613] px-4 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#c40510] disabled:opacity-50">
          {submitting ? <><Spinner /> Joining…</> : 'Join meeting'}
        </button>
      </form>
    </>,
  );
}
