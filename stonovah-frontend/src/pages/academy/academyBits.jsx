import { Link } from 'react-router-dom';
import { FiAward, FiCalendar, FiClock, FiPlayCircle, FiUser } from 'react-icons/fi';
import { FiFileText, FiVideo } from 'react-icons/fi';

export const asArray = (value) => (Array.isArray(value) ? value : []);

export const when = (iso) =>
  iso ? new Date(iso).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' }) : '-';

export const whenDay = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' }) : '-';

export const timeLeft = (iso) => {
  if (!iso) return '';
  const diff = new Date(iso).getTime() - Date.now();
  if (diff <= 0) return 'starting now';
  const mins = Math.round(diff / 60000);
  if (mins < 60) return `in ${mins} min`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `in ${hours} h`;
  return `in ${Math.round(hours / 24)} d`;
};

export const humanDuration = (seconds) => {
  if (!seconds) return '';
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
};

export const levelLabel = (level) =>
  ({ BEGINNER: 'Beginner', INTERMEDIATE: 'Intermediate', ADVANCED: 'Advanced' }[level] ?? level ?? '');

export const lessonIcon = (kind) => (kind === 'TEXT' ? FiFileText : kind === 'VIDEO' ? FiVideo : FiPlayCircle);

export function Price({ course, className = '' }) {
  if (course?.isFree || !course?.priceKobo) return <span className={`font-black ${className}`}>Free</span>;
  return <span className={`font-black ${className}`}>{course.priceDisplay || `₦${(course.priceKobo / 100).toLocaleString('en-NG')}`}</span>;
}

export function CourseCard({ course }) {
  return (
    <Link
      to={`/academy/courses/${course.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#141414] transition-colors hover:border-[#e10613]/60"
    >
      <div className="relative aspect-[16/9] overflow-hidden bg-[#1c1c1c]">
        {course.thumbnailUrl ? (
          <img
            src={course.thumbnailUrl}
            alt=""
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            loading="lazy"
          />
        ) : (
          <div className="grid h-full place-items-center text-white/15">
            <FiPlayCircle size={42} />
          </div>
        )}
        <div className="absolute left-3 top-3 flex gap-2">
          <span className="rounded bg-black/70 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#e10613]">
            {levelLabel(course.level)}
          </span>
          {course.isFree && <span className="rounded bg-[#e10613] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white">Free</span>}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="line-clamp-2 text-base font-black leading-snug">{course.title}</h3>
        {course.subtitle && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-white/55">{course.subtitle}</p>}
        <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 pt-4 text-[11px] text-white/45">
          {course.instructorName && (
            <span className="inline-flex items-center gap-1"><FiUser size={12} /> {course.instructorName}</span>
          )}
          {course.lessonCount ? (
            <span className="inline-flex items-center gap-1"><FiPlayCircle size={12} /> {course.lessonCount} lessons</span>
          ) : null}
          {course.durationMinutes ? (
            <span className="inline-flex items-center gap-1"><FiClock size={12} /> {Math.round(course.durationMinutes / 60)}h</span>
          ) : null}
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4">
          <Price course={course} className="text-lg text-[#e10613]" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-white/50 group-hover:text-white">View course</span>
        </div>
      </div>
    </Link>
  );
}

export function StatusPill({ status }) {
  const tone =
    status === 'PUBLISHED' || status === 'ACTIVE' || status === 'PAID' || status === 'COMPLETED'
      ? 'border-emerald-400/40 text-emerald-300'
      : status === 'LIVE'
        ? 'border-[#e10613] text-[#e10613]'
        : status === 'CANCELLED' || status === 'REMOVED' || status === 'FAILED'
          ? 'border-red-500/40 text-red-300'
          : 'border-white/20 text-white/60';
  return <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${tone}`}>{String(status || '').replaceAll('_', ' ')}</span>;
}

export const LiveBadge = () => (
  <span className="inline-flex items-center gap-1 rounded bg-[#e10613] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> Live
  </span>
);

export const CertificateIcon = FiAward;
export const CalendarIcon = FiCalendar;
