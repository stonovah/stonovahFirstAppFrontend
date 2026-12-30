import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiArrowLeft, FiAward, FiCheck, FiChevronLeft, FiChevronRight, FiDownload, FiFileText, FiLock, FiPlayCircle, FiVideo } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { academyApi } from '../../api/academy';
import { apiErrorMessage } from '../../api/apiClient';
import { downloadBlob, openSigned } from '../../api/pubHttp';
import { container, ErrorBox, Spinner } from '../talent/publicKit';
import { asArray, humanDuration, lessonIcon } from './academyBits';

function FullCourseVideo({ data, course }) {
  const [media, setMedia] = useState({ loading: true, url: null, error: '' });
  const certificateId = data?.enrollment?.certificateId;

  useEffect(() => {
    let live = true;
    setMedia({ loading: true, url: null, error: '' });
    academyApi.learner
      .fullVideo(course.id)
      .then((result) => live && setMedia({ loading: false, url: result?.url ?? null, error: '' }))
      .catch((error) => live && setMedia({ loading: false, url: null, error: apiErrorMessage(error) }));
    return () => { live = false; };
  }, [course.id]);

  const downloadCertificate = () => {
    if (!certificateId) return;
    downloadBlob(academyApi.learner.certificatePdf(certificateId), 'stonovah-certificate.pdf').catch((error) => toast.error(apiErrorMessage(error)));
  };

  return (
    <div className={`${container} py-6`}>
      <Link to="/publishing/dashboard?tab=learning" className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-white/50 hover:text-white"><FiArrowLeft /> My learning</Link>
      <h1 className="mt-3 text-2xl font-black tracking-tight">{course.title}</h1>
      {course.subtitle && <p className="mt-1 text-sm text-white/50">{course.subtitle}</p>}

      {certificateId && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D9A006]/40 bg-[#D9A006]/10 p-4">
          <p className="inline-flex items-center gap-2 text-sm font-bold text-[#f0c14b]"><FiAward /> You completed this course. Your certificate is ready.</p>
          <button type="button" onClick={downloadCertificate} className="inline-flex items-center gap-2 rounded-lg bg-[#D9A006] px-3 py-2 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#c28f05]"><FiDownload /> Download certificate</button>
        </div>
      )}

      <div className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-black">
        {media.loading && <div className="flex aspect-video items-center justify-center gap-2 text-sm text-white/50"><Spinner /> Loading course video...</div>}
        {!media.loading && media.error && <div className="aspect-video p-4"><ErrorBox>{media.error}</ErrorBox></div>}
        {!media.loading && !media.error && media.url && (
          <video src={media.url} controls controlsList="nodownload noplaybackrate" disablePictureInPicture className="aspect-video w-full bg-black" />
        )}
        {!media.loading && !media.error && !media.url && (
          <div className="flex aspect-video flex-col items-center justify-center gap-2 text-white/40"><FiLock size={28} /><p className="text-sm">This course video is not available yet.</p></div>
        )}
      </div>

      {course.description && <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-white/60">{course.description}</p>}

      <div className="mt-6 rounded-xl border border-white/10 bg-[#141414] p-4">
        <p className="inline-flex items-center gap-2 text-xs font-bold text-white/60"><FiPlayCircle className="text-[#e10613]" /> Live classes on this course</p>
        <Link to="/publishing/dashboard?tab=live" className="mt-2 block text-[11px] font-bold uppercase tracking-wider text-white/45 hover:text-white">View schedule</Link>
      </div>
    </div>
  );
}

export default function LearningPlayer() {
  const { courseId } = useParams();
  const q = useLoad(() => academyApi.learner.course(courseId), [courseId]);
  const data = q.data;

  const flat = useMemo(
    () => asArray(data?.modules).flatMap((module) => asArray(module.lessons).map((lesson) => ({ ...lesson, moduleTitle: module.title }))),
    [data],
  );

  const [activeId, setActiveId] = useState(null);
  const [media, setMedia] = useState({ loading: false, url: null, text: null, error: '' });
  const videoRef = useRef(null);
  const lastSaved = useRef(0);

  useEffect(() => {
    if (!flat.length) return;
    if (flat.some((lesson) => lesson.id === activeId)) return;
    const next = flat.find((lesson) => !lesson.progress?.completed) || flat[0];
    setActiveId(next.id);
  }, [flat, activeId]);

  const active = flat.find((lesson) => lesson.id === activeId) || null;
  const activeIndex = flat.findIndex((lesson) => lesson.id === activeId);

  useEffect(() => {
    if (!active) return;
    let live = true;
    lastSaved.current = 0;
    if (active.kind === 'TEXT') {
      setMedia({ loading: false, url: null, text: active.textContent || '', error: '' });
      return;
    }
    setMedia({ loading: true, url: null, text: null, error: '' });
    academyApi.learner
      .video(active.id)
      .then((result) => live && setMedia({ loading: false, url: result?.url ?? null, text: result?.textContent ?? null, error: '' }))
      .catch((error) => live && setMedia({ loading: false, url: null, text: null, error: apiErrorMessage(error) }));
    return () => { live = false; };
  }, [active?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveProgress = useCallback(
    (completed = false) => {
      if (!active) return;
      const position = Math.floor(videoRef.current?.currentTime || 0);
      academyApi.learner
        .progress(active.id, { lastPositionSeconds: position, ...(completed ? { completed: true } : {}) })
        .then((result) => {
          if (completed || result?.completed) q.reload();
        })
        .catch(() => {});
    },
    [active?.id, q],
  );

  const onTimeUpdate = () => {
    if (!active || active.progress?.completed) return;
    const now = Date.now();
    if (now - lastSaved.current < 20000) return;
    lastSaved.current = now;
    saveProgress();
  };

  const onLoadedMetadata = () => {
    const video = videoRef.current;
    if (!video) return;
    const resume = active?.progress?.lastPositionSeconds || 0;
    if (resume > 0 && !active?.progress?.completed && resume < video.duration - 5) video.currentTime = resume;
  };

  const markComplete = () => {
    saveProgress(true);
    toast.success('Lesson marked complete.');
  };

  const openResource = async (resource) => {
    try {
      const result = await academyApi.learner.resource(resource.id);
      openSigned(result);
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  };

  const downloadCertificate = () => {
    const id = data?.enrollment?.certificateId;
    if (!id) return;
    downloadBlob(academyApi.learner.certificatePdf(id), 'stonovah-certificate.pdf').catch((error) => toast.error(apiErrorMessage(error)));
  };

  if (q.loading && !data) return <div className={`${container} py-20 text-sm text-white/50`}><Spinner /> Loading course...</div>;
  if (q.error) return <div className={`${container} py-20`}><ErrorBox>{q.error}</ErrorBox></div>;
  if (!data) return null;

  const course = data.course;
  if (course.videoMode === 'FULL') return <FullCourseVideo data={data} course={course} />;
  const progress = data.progress || { pct: 0, completedLessons: 0, totalLessons: 0 };
  const certificateId = data.enrollment?.certificateId;
  const isDone = active?.progress?.completed;

  return (
    <div className={`${container} py-6`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/publishing/dashboard?tab=learning" className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-white/50 hover:text-white"><FiArrowLeft /> My learning</Link>
        <div className="flex items-center gap-3 text-[11px] text-white/50">
          <span>{progress.completedLessons}/{progress.totalLessons} lessons</span>
          <div className="h-1.5 w-32 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-[#e10613]" style={{ width: `${progress.pct}%` }} /></div>
          <span className="font-bold text-white">{progress.pct}%</span>
        </div>
      </div>

      <h1 className="mt-3 text-2xl font-black tracking-tight">{course.title}</h1>

      {certificateId && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D9A006]/40 bg-[#D9A006]/10 p-4">
          <p className="inline-flex items-center gap-2 text-sm font-bold text-[#f0c14b]"><FiAward /> You completed this course. Your certificate is ready.</p>
          <button type="button" onClick={downloadCertificate} className="inline-flex items-center gap-2 rounded-lg bg-[#D9A006] px-3 py-2 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#c28f05]"><FiDownload /> Download certificate</button>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div>
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-black">
            {media.loading && <div className="flex aspect-video items-center justify-center gap-2 text-sm text-white/50"><Spinner /> Loading lesson...</div>}
            {media.error && <div className="aspect-video p-4"><ErrorBox>{media.error}</ErrorBox></div>}
            {!media.loading && !media.error && active?.kind === 'VIDEO' && media.url && (
              <video
                key={active.id}
                ref={videoRef}
                src={media.url}
                controls
                controlsList="nodownload noplaybackrate"
                disablePictureInPicture
                onLoadedMetadata={onLoadedMetadata}
                onTimeUpdate={onTimeUpdate}
                onEnded={() => saveProgress(true)}
                className="aspect-video w-full bg-black"
              />
            )}
            {!media.loading && !media.error && active?.kind === 'VIDEO' && !media.url && (
              <div className="flex aspect-video flex-col items-center justify-center gap-2 text-white/40"><FiLock size={28} /><p className="text-sm">This lesson has no playable video yet.</p></div>
            )}
            {!media.loading && !media.error && active?.kind === 'TEXT' && (
              <div className="max-h-[70vh] overflow-y-auto p-6 sm:p-8">
                <p className="whitespace-pre-line text-sm leading-relaxed text-white/75">{media.text || active.textContent || 'No content yet.'}</p>
              </div>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#e10613]">{active?.moduleTitle}</p>
              <h2 className="mt-1 text-xl font-black">{active?.title}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-white/40">
                <span className="inline-flex items-center gap-1">{active?.kind === 'TEXT' ? <FiFileText /> : <FiVideo />} {active?.kind === 'TEXT' ? 'Reading' : 'Video'}</span>
                {active?.durationSeconds ? <span>{humanDuration(active.durationSeconds)}</span> : null}
                {isDone && <span className="inline-flex items-center gap-1 text-emerald-400"><FiCheck /> Completed</span>}
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setActiveId(flat[activeIndex - 1]?.id)} disabled={activeIndex <= 0} className="grid h-9 w-9 place-items-center rounded-lg border border-white/15 text-white/70 hover:bg-white/10 disabled:opacity-30"><FiChevronLeft /></button>
              {!isDone && <button type="button" onClick={markComplete} className="inline-flex items-center gap-2 rounded-lg bg-[#e10613] px-3 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#c40510]"><FiCheck /> Mark complete</button>}
              <button type="button" onClick={() => setActiveId(flat[activeIndex + 1]?.id)} disabled={activeIndex >= flat.length - 1} className="grid h-9 w-9 place-items-center rounded-lg border border-white/15 text-white/70 hover:bg-white/10 disabled:opacity-30"><FiChevronRight /></button>
            </div>
          </div>

          {active?.description && <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-white/55">{active.description}</p>}

          {asArray(active?.resources).length > 0 && (
            <div className="mt-6">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-white/40">Lesson resources</p>
              <ul className="mt-2 space-y-2">
                {asArray(active.resources).map((resource) => (
                  <li key={resource.id}>
                    <button type="button" onClick={() => openResource(resource)} className="flex w-full items-center gap-3 rounded-lg border border-white/10 bg-[#141414] px-4 py-3 text-left text-sm hover:border-white/25">
                      <FiFileText className="shrink-0 text-[#e10613]" />
                      <span className="min-w-0 flex-1 truncate">{resource.name}</span>
                      <span className="text-[10px] uppercase tracking-wider text-white/35">{resource.isDownloadable === false ? 'View only' : 'Open'}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {course.resourcesViewOnly && <p className="mt-2 text-[11px] text-white/35">Resources for this course are view-only.</p>}
            </div>
          )}
        </div>

        <aside className="lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:self-start lg:overflow-y-auto">
          <div className="rounded-2xl border border-white/10 bg-[#141414]">
            <div className="border-b border-white/10 p-4">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-white/40">Course content</p>
            </div>
            {asArray(data.modules).map((module) => (
              <div key={module.id} className="border-b border-white/5 last:border-0">
                <p className="px-4 py-3 text-xs font-black text-white/80">{module.title}</p>
                <ul>
                  {asArray(module.lessons).map((lesson) => {
                    const Icon = lessonIcon(lesson.kind);
                    const isActive = lesson.id === activeId;
                    return (
                      <li key={lesson.id}>
                        <button
                          type="button"
                          onClick={() => setActiveId(lesson.id)}
                          className={`flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs transition-colors ${isActive ? 'bg-[#e10613]/15 text-white' : 'text-white/55 hover:bg-white/5'}`}
                        >
                          {lesson.progress?.completed ? <FiCheck className="shrink-0 text-emerald-400" size={14} /> : <Icon className="shrink-0" size={14} />}
                          <span className="min-w-0 flex-1 truncate">{lesson.title}</span>
                          {lesson.durationSeconds ? <span className="shrink-0 text-[10px] text-white/30">{humanDuration(lesson.durationSeconds)}</span> : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-xl border border-white/10 bg-[#141414] p-4">
            <p className="inline-flex items-center gap-2 text-xs font-bold text-white/60"><FiPlayCircle className="text-[#e10613]" /> Live classes on this course</p>
            <Link to="/publishing/dashboard?tab=live" className="mt-2 block text-[11px] font-bold uppercase tracking-wider text-white/45 hover:text-white">View schedule</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
