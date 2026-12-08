import { Link } from 'react-router-dom';
import { FiAward, FiBookOpen, FiCalendar, FiPlayCircle, FiPlus } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { academyApi } from '../../api/academy';
import { container, ErrorBox, EmptyState, Spinner } from '../talent/publicKit';
import { asArray, levelLabel, timeLeft, when, StatusPill } from './academyBits';

function ProgressBar({ value }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
      <div className="h-full rounded-full bg-[#e10613] transition-all" style={{ width: `${Math.max(0, Math.min(100, value || 0))}%` }} />
    </div>
  );
}

export default function LearnerDashboard({ embedded = false }) {
  const q = useLoad(() => academyApi.learner.myCourses(), []);
  const liveQ = useLoad(() => academyApi.learner.liveClasses(), []);
  const courses = asArray(q.data);
  const live = asArray(liveQ.data);
  const upcoming = live.filter((item) => item.status !== 'CANCELLED' && item.status !== 'ENDED' && new Date(item.endsAt).getTime() > Date.now());

  return (
    <div className={embedded ? '' : `${container} py-10`}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e10613]">My learning</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Your courses</h1>
          <p className="mt-2 text-sm text-white/50">Pick up where you left off. Your access does not expire.</p>
        </div>
        <Link to="/academy" className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2.5 text-xs font-bold uppercase tracking-wider hover:bg-white/20"><FiPlus /> Browse courses</Link>
      </div>

      {q.loading && <div className="mt-8 flex items-center gap-2 text-sm text-white/50"><Spinner /> Loading your courses...</div>}
      {q.error && <div className="mt-8"><ErrorBox>{q.error}</ErrorBox></div>}
      {!q.loading && !q.error && courses.length === 0 && (
        <div className="mt-8">
          <EmptyState icon={FiBookOpen} eyebrow="My learning" title="You have not enrolled in a course yet" description="Browse the catalogue to find your first course.">
            <Link to="/academy" className="inline-flex items-center justify-center rounded-lg bg-[#e10613] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#c40510]">Browse courses</Link>
          </EmptyState>
        </div>
      )}

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {courses.map((enrollment) => {
          const course = enrollment.course || {};
          const done = enrollment.status === 'COMPLETED';
          return (
            <article key={enrollment.id} className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#141414]">
              <div className="relative aspect-[16/9] bg-[#1c1c1c]">
                {course.thumbnailUrl ? <img src={course.thumbnailUrl} alt="" className="h-full w-full object-cover" loading="lazy" /> : <div className="grid h-full place-items-center text-white/15"><FiPlayCircle size={38} /></div>}
                <div className="absolute right-3 top-3"><StatusPill status={enrollment.status} /></div>
              </div>
              <div className="flex flex-1 flex-col p-5">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-white/35">{levelLabel(course.level)}</p>
                <h3 className="mt-1 line-clamp-2 text-base font-black leading-snug">{course.title}</h3>
                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] text-white/50">
                    <span>{enrollment.completedLessons ?? 0} / {enrollment.totalLessons ?? 0} lessons</span>
                    <span className="font-bold text-white">{enrollment.progressPct ?? 0}%</span>
                  </div>
                  <ProgressBar value={enrollment.progressPct} />
                </div>
                <div className="mt-auto flex gap-2 pt-5">
                  <Link to={`/academy/learn/${course.id}`} className="flex-1 rounded-lg bg-[#e10613] px-3 py-2.5 text-center text-xs font-bold uppercase tracking-wider text-white hover:bg-[#c40510]">
                    {done ? 'Review' : enrollment.progressPct > 0 ? 'Resume' : 'Start'}
                  </Link>
                  {enrollment.certificateId && (
                    <Link to="/publishing/dashboard?tab=certificates" title="Certificate" className="grid w-11 place-items-center rounded-lg border border-[#D9A006]/50 text-[#D9A006] hover:bg-[#D9A006]/10"><FiAward /></Link>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <section className="mt-14">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black">Your live classes</h2>
          <Link to="/publishing/dashboard?tab=live" className="text-[11px] font-bold uppercase tracking-wider text-white/50 hover:text-white">View schedule</Link>
        </div>
        {liveQ.loading && <div className="mt-4 flex items-center gap-2 text-sm text-white/50"><Spinner /> Loading...</div>}
        {!liveQ.loading && upcoming.length === 0 && <p className="mt-4 rounded-xl border border-dashed border-white/10 p-6 text-sm text-white/45">No upcoming live classes on your courses.</p>}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {upcoming.map((item) => (
            <div key={item.id} className="rounded-xl border border-white/10 bg-[#141414] p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#e10613]"><FiCalendar size={12} /> {when(item.startsAt)}</span>
                <span className="text-[10px] text-white/45">{timeLeft(item.startsAt)}</span>
              </div>
              <p className="mt-2 font-black">{item.title}</p>
              <p className="mt-0.5 text-xs text-white/45">{item.courseTitle}</p>
              <div className="mt-3 flex items-center justify-between">
                <StatusPill status={item.myBookingStatus || 'NOT BOOKED'} />
                <Link to="/publishing/dashboard?tab=live" className="text-[11px] font-bold uppercase tracking-wider text-white/60 hover:text-white">Manage booking</Link>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
