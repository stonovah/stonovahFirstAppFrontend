import { useState } from 'react';
import { FiArrowRight, FiCalendar, FiCheckCircle, FiClock, FiSearch, FiVideo } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { academyApi } from '../../api/academy';
import { container, ErrorBox, EmptyState, Spinner } from '../talent/publicKit';
import { CourseCard, asArray, levelLabel, timeLeft, whenDay } from './academyBits';

const LEVELS = ['ALL', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED'];

export default function AcademyHome() {
  const [level, setLevel] = useState('ALL');
  const [term, setTerm] = useState('');
  const [search, setSearch] = useState('');

  const coursesQ = useLoad(() => academyApi.public.courses({ level: level === 'ALL' ? undefined : level, q: search || undefined, limit: 24 }), [level, search]);
  const liveQ = useLoad(() => academyApi.public.liveClasses(), []);
  const infoQ = useLoad(() => academyApi.public.info(), []);

  const courses = asArray(coursesQ.data?.data);
  const live = asArray(liveQ.data);
  const info = infoQ.data;

  const submitSearch = (e) => {
    e.preventDefault();
    setSearch(term.trim());
  };

  return (
    <>
      <section className="relative overflow-hidden border-b border-white/10 bg-gradient-to-b from-[#1a0204] to-black">
        <div className={`${container} grid gap-10 py-16 sm:py-24 lg:grid-cols-[1.2fr_0.8fr] lg:items-center`}>
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-[#e10613]">Stonovah Academy</p>
            <h1 className="mt-4 max-w-3xl text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl">
              Learn the craft. Build the career.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/60">
              Practical courses and live classes across production, music, publishing, talent and distribution — taught by
              the people who do the work.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#courses" className="inline-flex items-center gap-2 rounded-lg bg-[#e10613] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#c40510]">
                Browse courses <FiArrowRight />
              </a>
              <a href="#live-classes" className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-white/20">
                Upcoming live classes
              </a>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-white/50">
              <span className="inline-flex items-center gap-2"><FiCheckCircle className="text-[#e10613]" /> {info?.certificatesEnabled ? 'Certificates on completion' : 'Practical, project-based learning'}</span>
              <span className="inline-flex items-center gap-2"><FiVideo className="text-[#e10613]" /> Protected course video</span>
              <span className="inline-flex items-center gap-2"><FiCalendar className="text-[#e10613]" /> Live sessions</span>
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#141414] p-6">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">How it works</p>
            <ol className="mt-4 space-y-4">
              {[
                ['Choose a course', 'Browse the catalogue and preview selected lessons for free.'],
                ['Enrol securely', 'Pay in Naira with Paystack. Your course access does not expire.'],
                ['Learn and track', 'Work through lessons at your pace and pick up where you left off.'],
                ['Finish and certify', 'Complete the course to unlock a downloadable certificate.'],
              ].map(([title, text], i) => (
                <li key={title} className="flex gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-[#e10613]/40 bg-[#e10613]/10 font-mono text-[11px] font-bold text-[#e10613]">{i + 1}</span>
                  <div><p className="text-sm font-bold">{title}</p><p className="mt-0.5 text-xs leading-relaxed text-white/50">{text}</p></div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <div className={`${container} space-y-16 py-14`}>
        <section id="courses">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e10613]">Catalogue</p>
              <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">Courses</h2>
            </div>
            <form onSubmit={submitSearch} className="flex w-full max-w-sm items-center gap-2">
              <div className="relative flex-1">
                <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
                <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search courses" className="w-full rounded-lg border border-white/15 bg-black/50 py-2.5 pl-9 pr-3 text-sm text-white placeholder-white/35 outline-none focus:border-[#e10613]" />
              </div>
              <button type="submit" className="rounded-lg bg-white/10 px-3 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/20">Go</button>
            </form>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {LEVELS.map((option) => (
              <button key={option} type="button" onClick={() => setLevel(option)} className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider transition-colors ${level === option ? 'bg-[#e10613] text-white' : 'bg-white/[0.06] text-white/60 hover:bg-white/10'}`}>
                {option === 'ALL' ? 'All levels' : levelLabel(option)}
              </button>
            ))}
          </div>

          {coursesQ.loading && <div className="mt-6 flex items-center gap-2 text-sm text-white/50"><Spinner /> Loading courses...</div>}
          {coursesQ.error && <div className="mt-6"><ErrorBox>{coursesQ.error}</ErrorBox></div>}
          {!coursesQ.loading && courses.length === 0 && (
            <div className="mt-6">
              <EmptyState title="No courses published yet" description="New courses are added regularly. Check back soon." eyebrow="Catalogue" />
            </div>
          )}
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => <CourseCard key={course.id} course={course} />)}
          </div>
        </section>

        <section id="live-classes">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e10613]">Live</p>
              <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">Upcoming live classes</h2>
            </div>
          </div>
          {liveQ.loading && <div className="mt-4 flex items-center gap-2 text-sm text-white/50"><Spinner /> Loading schedule...</div>}
          {!liveQ.loading && live.length === 0 && <p className="mt-4 rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-white/45">No live classes are scheduled right now.</p>}
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {live.map((item) => (
              <article key={item.id} className="rounded-xl border border-white/10 bg-[#141414] p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#e10613]"><FiCalendar size={12} /> {whenDay(item.startsAt)}</span>
                  <span className="inline-flex items-center gap-1 text-[10px] text-white/45"><FiClock size={11} /> {timeLeft(item.startsAt)}</span>
                </div>
                <h3 className="mt-3 text-base font-black">{item.title}</h3>
                {item.courseSlug && <p className="mt-1 text-xs text-white/45">{item.courseTitle}</p>}
                {item.description && <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-white/55">{item.description}</p>}
                <a href="#courses" className="mt-4 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-white/60 hover:text-white">
                  Open the course to book <FiArrowRight />
                </a>
              </article>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#141414] p-6 sm:p-8">
          <h2 className="text-xl font-black">Good to know</h2>
          <ul className="mt-4 grid gap-3 text-sm text-white/60 sm:grid-cols-2">
            <li className="flex gap-2"><FiCheckCircle className="mt-0.5 shrink-0 text-[#e10613]" /> Prices are in Nigerian Naira and paid securely through Paystack.</li>
            <li className="flex gap-2"><FiCheckCircle className="mt-0.5 shrink-0 text-[#e10613]" /> Once enrolled, you keep access to the course. Courses do not expire.</li>
            <li className="flex gap-2"><FiCheckCircle className="mt-0.5 shrink-0 text-[#e10613]" /> Course videos stream in a protected player and cannot be downloaded.</li>
            <li className="flex gap-2"><FiCheckCircle className="mt-0.5 shrink-0 text-[#e10613]" /> Certificates are issued automatically when you complete a course.</li>
          </ul>
          {info?.policies && (
            <p className="mt-4 text-[11px] leading-relaxed text-white/35">
              Some policies (rescheduling, refunds, live-class recording retention and resource downloads) are still being
              finalised. Where a policy is not set, the platform applies a safe default and does not claim otherwise.
            </p>
          )}
        </section>
      </div>
    </>
  );
}
