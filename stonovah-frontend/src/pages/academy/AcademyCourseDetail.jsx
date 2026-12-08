import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiArrowLeft, FiAward, FiCheckCircle, FiChevronDown, FiClock, FiPlayCircle, FiUser, FiX } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { academyApi } from '../../api/academy';
import { useAuth } from '../../context/AuthContext';
import { apiErrorMessage } from '../../api/apiClient';
import { container, ErrorBox, Spinner } from '../talent/publicKit';
import { Price, asArray, humanDuration, lessonIcon, levelLabel, when } from './academyBits';

function PreviewModal({ lesson, onClose }) {
  const q = useLoad(() => academyApi.public.preview(lesson.id), [lesson.id]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4" onClick={onClose}>
      <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-white/10 bg-[#141414]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 border-b border-white/10 p-4">
          <div className="min-w-0"><p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#e10613]">Free preview</p><h3 className="truncate text-sm font-black">{lesson.title}</h3></div>
          <button type="button" onClick={onClose} aria-label="Close" className="text-white/50 hover:text-white"><FiX /></button>
        </div>
        <div className="p-4">
          {q.loading && <div className="flex items-center gap-2 text-sm text-white/50"><Spinner /> Loading preview...</div>}
          {q.error && <ErrorBox>{q.error}</ErrorBox>}
          {q.data?.kind === 'VIDEO' && q.data.url && (
            <video src={q.data.url} controls controlsList="nodownload" disablePictureInPicture className="aspect-video w-full rounded-lg bg-black" />
          )}
          {q.data?.kind === 'TEXT' && <p className="max-h-[60vh] overflow-y-auto whitespace-pre-line text-sm leading-relaxed text-white/70">{q.data.textContent}</p>}
        </div>
      </div>
    </div>
  );
}

export default function AcademyCourseDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const q = useLoad(() => academyApi.public.course(slug), [slug]);
  const [preview, setPreview] = useState(null);
  const [openModules, setOpenModules] = useState({});
  const [enrolling, setEnrolling] = useState(false);
  const course = q.data;

  useEffect(() => { if (course?.id) setOpenModules(Object.fromEntries(asArray(course.modules).map((m) => [m.id, true]))); }, [course?.id]);

  const enroll = async () => {
    if (!user) {
      navigate('/login', { state: { from: `/academy/courses/${slug}` } });
      return;
    }
    setEnrolling(true);
    try {
      const result = await academyApi.learner.enroll(slug);
      if (result?.authorizationUrl) {
        window.location.assign(result.authorizationUrl);
        return;
      }
      toast.success(result?.enrolled ? 'You are enrolled.' : 'Enrolment started.');
      navigate(`/academy/learn/${course.id}`);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setEnrolling(false);
    }
  };

  if (q.loading && !course) return <div className={`${container} py-20 text-sm text-white/50`}><Spinner /> Loading course...</div>;
  if (q.error) return <div className={`${container} py-20`}><ErrorBox>{q.error}</ErrorBox></div>;
  if (!course) return null;

  return (
    <>
      <section className="border-b border-white/10 bg-gradient-to-b from-[#1a0204] to-black">
        <div className={`${container} py-10`}>
          <Link to="/academy" className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-white/50 hover:text-white"><FiArrowLeft /> Back to Academy</Link>
          <div className="mt-6 grid gap-8 lg:grid-cols-[1.3fr_0.7fr]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded border border-white/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white/60">{levelLabel(course.level)}</span>
                {course.isFree && <span className="rounded bg-[#e10613] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white">Free</span>}
                {course.certificateEnabled && <span className="inline-flex items-center gap-1 rounded border border-[#D9A006]/50 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#D9A006]"><FiAward size={11} /> Certificate</span>}
              </div>
              <h1 className="mt-4 max-w-3xl text-3xl font-black leading-tight tracking-tight sm:text-5xl">{course.title}</h1>
              {course.subtitle && <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/60">{course.subtitle}</p>}
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/50">
                {course.instructorName && <span className="inline-flex items-center gap-1.5"><FiUser /> {course.instructorName}</span>}
                {course.lessonCount ? <span className="inline-flex items-center gap-1.5"><FiPlayCircle /> {course.lessonCount} lessons</span> : null}
                {course.durationMinutes ? <span className="inline-flex items-center gap-1.5"><FiClock /> {Math.round(course.durationMinutes / 60)}h total</span> : null}
                {course.enrollmentCount ? <span className="inline-flex items-center gap-1.5"><FiCheckCircle /> {course.enrollmentCount} enrolled</span> : null}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#141414] p-6">
              {course.thumbnailUrl && <img src={course.thumbnailUrl} alt="" className="mb-5 aspect-video w-full rounded-lg object-cover" />}
              <div className="flex items-baseline justify-between">
                <Price course={course} className="text-3xl text-[#e10613]" />
                <span className="text-[11px] text-white/40">One-time · lifetime access</span>
              </div>
              <button type="button" onClick={enroll} disabled={enrolling} className="mt-5 w-full rounded-lg bg-[#e10613] px-4 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#c40510] disabled:opacity-60">
                {enrolling ? 'Starting...' : course.isFree || !course.priceKobo ? 'Enrol for free' : 'Enrol now'}
              </button>
              {course.description && <p className="mt-5 whitespace-pre-line text-xs leading-relaxed text-white/50">{course.description}</p>}
            </div>
          </div>
        </div>
      </section>

      <div className={`${container} grid gap-10 py-12 lg:grid-cols-[1.4fr_0.6fr]`}>
        <section>
          <h2 className="text-xl font-black">Curriculum</h2>
          <div className="mt-4 space-y-3">
            {asArray(course.modules).length === 0 && <p className="rounded-xl border border-dashed border-white/10 p-6 text-sm text-white/45">Curriculum is being prepared.</p>}
            {asArray(course.modules).map((module) => {
              const open = openModules[module.id] !== false;
              return (
                <div key={module.id} className="overflow-hidden rounded-xl border border-white/10 bg-[#141414]">
                  <button type="button" onClick={() => setOpenModules((s) => ({ ...s, [module.id]: !open }))} className="flex w-full items-center justify-between gap-3 p-4 text-left">
                    <div>
                      <p className="text-sm font-black">{module.title}</p>
                      {module.description && <p className="mt-0.5 text-xs text-white/45">{module.description}</p>}
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-white/40">{asArray(module.lessons).length} lessons</span>
                    <FiChevronDown className={`shrink-0 text-white/40 transition-transform ${open ? 'rotate-180' : ''}`} />
                  </button>
                  {open && (
                    <ul className="divide-y divide-white/5 border-t border-white/10">
                      {asArray(module.lessons).map((lesson) => {
                        const Icon = lessonIcon(lesson.kind);
                        return (
                          <li key={lesson.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                            <Icon className="shrink-0 text-white/35" size={15} />
                            <span className="min-w-0 flex-1 truncate text-white/75">{lesson.title}</span>
                            {lesson.durationSeconds ? <span className="text-[11px] text-white/35">{humanDuration(lesson.durationSeconds)}</span> : null}
                            {lesson.isPreview && (
                              <button type="button" onClick={() => setPreview(lesson)} className="rounded border border-[#e10613]/50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#e10613] hover:bg-[#e10613]/10">Preview</button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <aside className="space-y-6">
          {course.instructorName && (
            <div className="rounded-xl border border-white/10 bg-[#141414] p-5">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-white/40">Instructor</p>
              <p className="mt-2 text-base font-black">{course.instructorName}</p>
              {course.instructorBio && <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-white/50">{course.instructorBio}</p>}
            </div>
          )}
          {asArray(course.liveClasses).length > 0 && (
            <div className="rounded-xl border border-white/10 bg-[#141414] p-5">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-white/40">Live classes</p>
              <ul className="mt-3 space-y-3">
                {asArray(course.liveClasses).map((item) => (
                  <li key={item.id}>
                    <p className="text-sm font-bold">{item.title}</p>
                    <p className="text-[11px] text-white/45">{when(item.startsAt)}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      {preview && <PreviewModal lesson={preview} onClose={() => setPreview(null)} />}
    </>
  );
}
