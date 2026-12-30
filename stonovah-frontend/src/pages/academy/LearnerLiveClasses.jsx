import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiCalendar, FiClock, FiUsers, FiVideo } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { academyApi } from '../../api/academy';
import { apiErrorMessage } from '../../api/apiClient';
import { container, ErrorBox, Spinner } from '../talent/publicKit';
import { LiveBadge, StatusPill, asArray, timeLeft, when } from './academyBits';

const isUpcoming = (item) => item.status !== 'ENDED' && item.status !== 'CANCELLED' && new Date(item.endsAt).getTime() > Date.now();
const canJoin = (item) => {
  const now = Date.now();
  return ['LIVE', 'SCHEDULED'].includes(item.status) && now >= new Date(item.startsAt).getTime() - 15 * 60 * 1000 && now <= new Date(item.endsAt).getTime();
};

export default function LearnerLiveClasses({ embedded = false }) {
  const navigate = useNavigate();
  const q = useLoad(() => academyApi.learner.liveClasses(), []);
  const [busy, setBusy] = useState({});
  const items = asArray(q.data);
  const upcoming = items.filter(isUpcoming);
  const past = items.filter((item) => !isUpcoming(item));

  const run = async (key, fn, success) => {
    setBusy((state) => ({ ...state, [key]: true }));
    try {
      await fn();
      if (success) toast.success(success);
      q.reload();
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setBusy((state) => ({ ...state, [key]: false }));
    }
  };

  const join = (item) =>
    run(`join-${item.id}`, async () => {
      const result = await academyApi.learner.join(item.id);
      navigate(`/meetings/${result.roomId}?t=${encodeURIComponent(result.token)}`);
    });

  const Card = ({ item }) => {
    const booked = ['BOOKED', 'ATTENDED'].includes(item.myBookingStatus);
    return (
      <article className="rounded-xl border border-white/10 bg-[#141414] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#e10613]"><FiCalendar size={12} /> {when(item.startsAt)}</span>
          <div className="flex items-center gap-2">
            {item.status === 'LIVE' ? <LiveBadge /> : <StatusPill status={item.status} />}
            {item.myBookingStatus && <StatusPill status={item.myBookingStatus} />}
          </div>
        </div>
        <h3 className="mt-3 text-base font-black">{item.title}</h3>
        <p className="mt-0.5 text-xs text-white/45">{item.courseTitle}</p>
        {item.description && <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-white/55">{item.description}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-white/40">
          <span className="inline-flex items-center gap-1"><FiClock size={11} /> {timeLeft(item.startsAt)}</span>
          {item.bookingCount != null && <span className="inline-flex items-center gap-1"><FiUsers size={11} /> {item.bookingCount} booked</span>}
          {item.maxParticipants != null && <span>{item.maxParticipants} seat limit</span>}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {item.status !== 'ENDED' && item.status !== 'CANCELLED' && (
            <>
              {!booked && (
                <button type="button" disabled={busy[`book-${item.id}`]} onClick={() => run(`book-${item.id}`, () => academyApi.learner.book(item.id), 'Seat requested.')} className="rounded-lg bg-[#e10613] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-white hover:bg-[#c40510] disabled:opacity-50">
                  {busy[`book-${item.id}`] ? 'Booking...' : item.myBookingStatus === 'WAITLISTED' ? 'Join waitlist' : 'Book seat'}
                </button>
              )}
              {booked && (
                <button type="button" disabled={!canJoin(item) || busy[`join-${item.id}`]} onClick={() => join(item)} className="inline-flex items-center gap-1.5 rounded-lg bg-[#e10613] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-white hover:bg-[#c40510] disabled:cursor-not-allowed disabled:opacity-40">
                  <FiVideo /> {busy[`join-${item.id}`] ? 'Opening...' : 'Join room'}
                </button>
              )}
              {booked && item.status !== 'LIVE' && !canJoin(item) && <span className="self-center text-[10px] text-white/35">Room opens 15 minutes before start</span>}
              {booked && item.status !== 'ENDED' && item.status !== 'CANCELLED' && (
                <button type="button" disabled={busy[`cancel-${item.id}`]} onClick={() => run(`cancel-${item.id}`, () => academyApi.learner.cancelBooking(item.id), 'Booking cancelled.')} className="rounded-lg border border-white/15 px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-white/60 hover:bg-white/10 disabled:opacity-50">Cancel</button>
              )}
            </>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className={embedded ? '' : `${container} py-10`}>
      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e10613]">Live classes</p>
      <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Your schedule</h1>
      <p className="mt-2 text-sm text-white/50">Book a seat, then join from here when the room opens.</p>

      {q.loading && <div className="mt-8 flex items-center gap-2 text-sm text-white/50"><Spinner /> Loading live classes...</div>}
      {q.error && <div className="mt-8"><ErrorBox>{q.error}</ErrorBox></div>}
      {!q.loading && items.length === 0 && <p className="mt-8 rounded-xl border border-dashed border-white/10 p-6 text-sm text-white/45">No live classes on your courses yet.</p>}

      {upcoming.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-black uppercase tracking-wider text-white/50">Upcoming</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">{upcoming.map((item) => <Card key={item.id} item={item} />)}</div>
        </section>
      )}

      {past.length > 0 && (
        <section className="mt-10">
          <h2 className="text-sm font-black uppercase tracking-wider text-white/50">Past</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">{past.map((item) => <Card key={item.id} item={item} />)}</div>
        </section>
      )}
    </div>
  );
}
