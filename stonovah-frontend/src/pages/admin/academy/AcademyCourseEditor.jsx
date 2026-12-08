import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiArrowLeft, FiChevronDown, FiImage, FiPlus, FiTrash2, FiUpload, FiVideo } from 'react-icons/fi';
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { academyApi } from '../../../api/academy';
import { apiErrorMessage } from '../../../api/apiClient';
import { confirmDialog } from '../../../components/ConfirmDialog';
import { Panel, Button, Badge, Empty, Dialog, AField, inputCls, useAction, fmtDate } from '../talent/talentKit';
import { Select } from '../ui2';
import { statusTone, pretty, decimalInput } from './academyAdminBits';

function Upload({ label, kind, accept, onDone }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const pick = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const result = await academyApi.admin.upload(file, kind);
      onDone(result);
      toast.success('Uploaded.');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = '';
    }
  };
  return (
    <div>
      <input ref={ref} type="file" accept={accept} onChange={pick} className="hidden" />
      <Button variant="ghost" busy={busy} onClick={() => ref.current?.click()}><FiUpload /> {label}</Button>
    </div>
  );
}

const emptyModule = { title: '', description: '' };
const emptyLesson = { title: '', description: '', kind: 'VIDEO', textContent: '', videoUrl: '', videoPublicId: '', durationSeconds: '', sortOrder: '', isPreview: false };

export default function AcademyCourseEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const q = useLoad(() => academyApi.admin.courses.get(id), [id]);
  const { isBusy, run } = useAction();
  const [form, setForm] = useState(null);
  const [open, setOpen] = useState(() => ({}));
  const [moduleDialog, setModuleDialog] = useState(null);
  const [lessonDialog, setLessonDialog] = useState(null);
  const [resourceDialog, setResourceDialog] = useState(null);
  const [resource, setResource] = useState({ name: '', url: '', publicId: '', mimeType: '', sizeBytes: '', isDownloadable: null });

  useEffect(() => {
    if (!q.data) return;
    const course = q.data;
    setForm({
      title: course.title || '',
      subtitle: course.subtitle || '',
      description: course.description || '',
      level: course.level || 'BEGINNER',
      instructorName: course.instructorName || '',
      instructorBio: course.instructorBio || '',
      price: course.priceKobo ? String(course.priceKobo / 100) : '',
      isFree: Boolean(course.isFree),
      certificateEnabled: Boolean(course.certificateEnabled),
      resourcesViewOnly: course.resourcesViewOnly ?? false,
      durationMinutes: course.durationMinutes ?? '',
      thumbnailUrl: course.thumbnailUrl || '',
      thumbnailPublicId: course.thumbnailPublicId || '',
      videoMode: course.videoMode || 'CHAPTERS',
      fullVideoUrl: course.fullVideoUrl || '',
      fullVideoPublicId: course.fullVideoPublicId || '',
    });
  }, [q.data?.id, q.data?.updatedAt]);

  if (q.error) return <div className="space-y-6"><PageHeader eyebrow="Academy" title="Course editor" /><p className="text-sm text-red-300">{q.error}</p></div>;
  if (!form || !q.data) return <div className="space-y-6"><PageHeader eyebrow="Academy" title="Course editor" /><p className="text-sm text-white/40">Loading course...</p></div>;

  const course = q.data;
  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.type === 'checkbox' ? event.target.checked : event.target.value }));

  const saveCourse = () => {
    if (form.title.trim().length < 2) return toast.error('Enter a course title.');
    const body = {
      title: form.title.trim(),
      subtitle: form.subtitle.trim() || null,
      description: form.description.trim() || null,
      level: form.level,
      instructorName: form.instructorName.trim() || null,
      instructorBio: form.instructorBio.trim() || null,
      isFree: form.isFree,
      priceNaira: form.isFree ? 0 : Number(form.price || 0),
      certificateEnabled: form.certificateEnabled,
      resourcesViewOnly: form.resourcesViewOnly,
      durationMinutes: form.durationMinutes === '' ? null : Number(form.durationMinutes),
      thumbnailUrl: form.thumbnailUrl || null,
      thumbnailPublicId: form.thumbnailPublicId || null,
      videoMode: form.videoMode,
      fullVideoUrl: form.fullVideoUrl || null,
      fullVideoPublicId: form.fullVideoPublicId || null,
    };
    run('save', () => academyApi.admin.courses.update(id, body), 'Course saved', q.reload);
  };

  const status = (fn, key, message) => run(key, fn, message, q.reload);

  const saveModule = () => {
    if (!moduleDialog.title.trim()) return toast.error('Module title is required.');
    const body = { title: moduleDialog.title.trim(), description: moduleDialog.description.trim() || null, ...(moduleDialog.sortOrder !== '' && moduleDialog.sortOrder !== undefined ? { sortOrder: Number(moduleDialog.sortOrder) } : {}) };
    const action = moduleDialog.id ? () => academyApi.admin.modules.update(moduleDialog.id, body) : () => academyApi.admin.modules.create(id, body);
    run('module', action, 'Module saved', () => { setModuleDialog(null); q.reload(); });
  };

  const saveLesson = () => {
    if (!lessonDialog.title.trim()) return toast.error('Lesson title is required.');
    const body = {
      title: lessonDialog.title.trim(),
      description: lessonDialog.description.trim() || null,
      kind: lessonDialog.kind,
      textContent: lessonDialog.kind === 'TEXT' ? (lessonDialog.textContent || null) : null,
      videoUrl: lessonDialog.kind === 'VIDEO' ? (lessonDialog.videoUrl || null) : null,
      videoPublicId: lessonDialog.kind === 'VIDEO' ? (lessonDialog.videoPublicId || null) : null,
      durationSeconds: lessonDialog.durationSeconds === '' ? null : Number(lessonDialog.durationSeconds),
      isPreview: lessonDialog.isPreview,
      ...(lessonDialog.sortOrder !== '' && lessonDialog.sortOrder !== undefined ? { sortOrder: Number(lessonDialog.sortOrder) } : {}),
    };
    const action = lessonDialog.id ? () => academyApi.admin.lessons.update(lessonDialog.id, body) : () => academyApi.admin.lessons.create(lessonDialog.moduleId, body);
    run('lesson', action, 'Lesson saved', () => { setLessonDialog(null); q.reload(); });
  };

  const saveResource = () => {
    if (!resourceDialog?.lessonId) return;
    if (!resource.name.trim() || !resource.url) return toast.error('Upload a file or provide a URL.');
    const body = {
      name: resource.name.trim(),
      url: resource.url,
      publicId: resource.publicId || null,
      mimeType: resource.mimeType || null,
      sizeBytes: resource.sizeBytes === '' ? null : Number(resource.sizeBytes),
      isDownloadable: resource.isDownloadable,
    };
    run('resource', () => academyApi.admin.resources.create(resourceDialog.lessonId, body), 'Resource added', () => {
      setResourceDialog(null);
      setResource({ name: '', url: '', publicId: '', mimeType: '', sizeBytes: '', isDownloadable: null });
      q.reload();
    });
  };

  const remove = async (key, fn, message) => {
    const ok = await confirmDialog({
      title: 'Delete item',
      message: 'Delete this item? This cannot be undone.',
      confirmLabel: 'Delete',
    });
    if (!ok) return;
    run(key, fn, message, q.reload);
  };

  const deleteCourse = async () => {
    const ok = await confirmDialog({
      title: 'Delete course',
      message: 'Delete this course and all of its curriculum? This cannot be undone.',
      confirmLabel: 'Delete course',
    });
    if (!ok) return;
    run('delete', () => academyApi.admin.courses.remove(id), 'Course deleted', () => navigate('/admin/academy/courses'));
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Academy / Courses" title={course.title} desc={`/${course.slug} · ${course.lessonCount ?? 0} lessons · ${course.enrollmentCount ?? 0} enrolled`}>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/academy/courses" className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.06] px-3 py-2 text-[11px] font-bold uppercase tracking-[0.1em] text-white/80 hover:bg-white/[0.12]"><FiArrowLeft /> All courses</Link>
          <Badge tone={statusTone(course.status)}>{pretty(course.status)}</Badge>
        </div>
      </PageHeader>

      <div className="flex flex-wrap gap-2">
        {course.status !== 'PUBLISHED' && <Button busy={isBusy('publish')} onClick={() => status(() => academyApi.admin.courses.publish(id), 'publish', 'Course published')}>Publish</Button>}
        {course.status === 'PUBLISHED' && <Button variant="ghost" busy={isBusy('unpublish')} onClick={() => status(() => academyApi.admin.courses.unpublish(id), 'unpublish', 'Course unpublished')}>Unpublish</Button>}
        {course.status !== 'ARCHIVED' && <Button variant="ghost" busy={isBusy('archive')} onClick={() => status(() => academyApi.admin.courses.archive(id), 'archive', 'Course archived')}>Archive</Button>}
        <Link to={`/academy/courses/${course.slug}`} className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-[11px] font-bold uppercase tracking-[0.1em] text-white/70 hover:bg-white/10">View public page</Link>
        <Button variant="danger" busy={isBusy('delete')} onClick={deleteCourse}>Delete</Button>
      </div>

      <Panel title="Course details" aside={<Button busy={isBusy('save')} onClick={saveCourse}>Save changes</Button>}>
        <div className="grid gap-3 lg:grid-cols-2">
          <AField label="Title"><input className={inputCls} value={form.title} onChange={set('title')} /></AField>
          <AField label="Subtitle"><input className={inputCls} value={form.subtitle} onChange={set('subtitle')} /></AField>
        </div>
        <div className="mt-3"><AField label="Description"><textarea rows={5} className={inputCls} value={form.description} onChange={set('description')} /></AField></div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <AField label="Level">
            <Select
              value={form.level}
              onChange={(value) => setForm((prev) => ({ ...prev, level: value }))}
              options={['BEGINNER', 'INTERMEDIATE', 'ADVANCED'].map((value) => ({ value, label: pretty(value) }))}
            />
          </AField>
          <AField label={`Price (NGN)${form.isFree ? ' — free' : ''}`}><input inputMode="decimal" disabled={form.isFree} className={inputCls} value={decimalInput(form.price)} onChange={set('price')} /></AField>
          <AField label="Duration (minutes)"><input inputMode="numeric" className={inputCls} value={form.durationMinutes} onChange={set('durationMinutes')} placeholder="e.g. 240" /></AField>
          <div className="space-y-2 pt-5 text-xs text-white/60">
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.isFree} onChange={set('isFree')} /> Free course</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.certificateEnabled} onChange={set('certificateEnabled')} /> Certificate</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.resourcesViewOnly} onChange={set('resourcesViewOnly')} /> Resources view-only</label>
          </div>
        </div>
        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <AField label="Instructor"><input className={inputCls} value={form.instructorName} onChange={set('instructorName')} /></AField>
          <AField label="Instructor bio"><textarea rows={3} className={inputCls} value={form.instructorBio} onChange={set('instructorBio')} /></AField>
        </div>
        <div className="mt-4 grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-[200px_1fr]">
          <div className="relative aspect-video overflow-hidden rounded-xl border border-white/10 bg-black/40">
            {form.thumbnailUrl ? (
              <img src={form.thumbnailUrl} alt="Course banner preview" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-1 text-white/30"><FiImage size={22} /><span className="text-[10px] font-bold uppercase tracking-wider">No banner</span></div>
            )}
          </div>
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-white/60">Course banner</p>
            <p className="text-[11px] text-white/40">Shown on the course card, Academy catalog and course page. Recommended 16:9 (e.g. 1280×720).</p>
            <div className="flex flex-wrap items-center gap-3">
              <Upload label={form.thumbnailUrl ? 'Replace banner' : 'Upload banner'} kind="image" accept="image/*" onDone={(result) => setForm((prev) => ({ ...prev, thumbnailUrl: result.url, thumbnailPublicId: result.publicId }))} />
              {form.thumbnailUrl && <button type="button" onClick={() => setForm((prev) => ({ ...prev, thumbnailUrl: '', thumbnailPublicId: '' }))} className="text-[10px] font-bold uppercase tracking-wider text-red-300">Remove banner</button>}
            </div>
            <p className="text-[11px] text-white/35">Save changes after uploading to apply the new banner.</p>
          </div>
        </div>
      </Panel>

      <Panel title="Course video" aside={<Button busy={isBusy('save')} onClick={saveCourse}>Save changes</Button>}>
        <div className="flex flex-wrap gap-2">
          {[
            { value: 'CHAPTERS', title: 'Chapter by chapter', desc: 'Upload a video for each lesson in the curriculum below.' },
            { value: 'FULL', title: 'Single full video', desc: 'Upload one video that covers the whole course.' },
          ].map((option) => (
            <button key={option.value} type="button" onClick={() => setForm((prev) => ({ ...prev, videoMode: option.value }))} className={`min-w-[220px] flex-1 rounded-xl border px-3 py-3 text-left transition-colors ${form.videoMode === option.value ? 'border-[#e10613] bg-[#e10613]/10' : 'border-white/10 bg-white/[0.02] hover:border-white/25'}`}>
              <span className="block text-sm font-black">{option.title}</span>
              <span className="mt-0.5 block text-[11px] text-white/45">{option.desc}</span>
            </button>
          ))}
        </div>

        {form.videoMode === 'FULL' ? (
          <div className="mt-4 rounded-xl border border-white/10 bg-black/20 p-4">
            {form.fullVideoPublicId ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="inline-flex items-center gap-2 text-sm font-bold text-emerald-300"><FiVideo /> Full course video attached</p>
                  <p className="mt-0.5 truncate font-mono text-[10px] text-white/35">{form.fullVideoPublicId}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Upload label="Replace video" kind="video" accept="video/*" onDone={(result) => setForm((prev) => ({ ...prev, fullVideoUrl: result.url, fullVideoPublicId: result.publicId }))} />
                  <button type="button" onClick={() => setForm((prev) => ({ ...prev, fullVideoUrl: '', fullVideoPublicId: '' }))} className="text-[10px] font-bold uppercase tracking-wider text-red-300">Remove video</button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white/70">Upload the full course video</p>
                  <p className="mt-0.5 text-[11px] text-white/40">MP4 or WebM, up to 100 MB. Stored privately and streamed to enrolled learners only.</p>
                </div>
                <Upload label="Upload full video" kind="video" accept="video/*" onDone={(result) => setForm((prev) => ({ ...prev, fullVideoUrl: result.url, fullVideoPublicId: result.publicId }))} />
              </div>
            )}
            <p className="mt-3 text-[11px] text-white/35">Save changes after uploading to apply.</p>
          </div>
        ) : (
          <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-[11px] text-white/45">Chapter videos are uploaded per lesson in the Curriculum section below. Add a module, then add a video lesson and upload its video.</p>
        )}
      </Panel>

      <Panel title="Curriculum" aside={<Button variant="ghost" onClick={() => setModuleDialog({ ...emptyModule })}><FiPlus /> Add module</Button>}>
        {(course.modules || []).length === 0 && <Empty>No modules yet. Add the first module to start building the course.</Empty>}
        <div className="space-y-3">
          {(course.modules || []).map((module) => {
            const isOpen = open[module.id] !== false;
            return (
              <div key={module.id} className="overflow-hidden rounded-xl border border-white/10">
                <div className="flex flex-wrap items-center gap-2 bg-white/[0.03] px-3 py-2.5">
                  <button type="button" onClick={() => setOpen((prev) => ({ ...prev, [module.id]: !isOpen }))} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                    <FiChevronDown className={`shrink-0 text-white/40 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                    <span className="min-w-0"><span className="block truncate text-sm font-black">{module.title}</span>{module.description && <span className="block truncate text-[11px] text-white/40">{module.description}</span>}</span>
                  </button>
                  <button type="button" onClick={() => setModuleDialog({ id: module.id, title: module.title, description: module.description || '', sortOrder: module.sortOrder })} className="rounded border border-white/15 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white/60 hover:bg-white/10">Edit</button>
                  <button type="button" disabled={isBusy(`del-module-${module.id}`)} onClick={() => remove(`del-module-${module.id}`, () => academyApi.admin.modules.remove(module.id), 'Module deleted')} className="rounded border border-red-500/30 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-red-300 hover:bg-red-500/10"><FiTrash2 /></button>
                </div>
                {isOpen && (
                  <div className="border-t border-white/5 p-3">
                    <ul className="space-y-2">
                      {(module.lessons || []).length === 0 && <li className="text-xs text-white/35">No lessons in this module yet.</li>}
                      {(module.lessons || []).map((lesson) => (
                        <li key={lesson.id} className="rounded-lg border border-white/[0.07] bg-black/20 p-3">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold">{lesson.title} {lesson.isPreview && <span className="ml-1 rounded bg-[#e10613]/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#e10613]">Preview</span>}</p>
                              <p className="text-[11px] text-white/35">{pretty(lesson.kind)}{lesson.durationSeconds ? ` · ${Math.round(lesson.durationSeconds / 60)} min` : ''}{lesson.videoPublicId || lesson.videoUrl ? ' · video ready' : lesson.kind === 'VIDEO' ? ' · no video' : ''}</p>
                            </div>
                            <div className="flex gap-1.5">
                              <button type="button" onClick={() => setLessonDialog({ moduleId: module.id, ...lesson, videoUrl: lesson.videoUrl || '', videoPublicId: lesson.videoPublicId || '', textContent: lesson.textContent || '', durationSeconds: lesson.durationSeconds ?? '', isPreview: Boolean(lesson.isPreview) })} className="rounded border border-white/15 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white/60 hover:bg-white/10">Edit</button>
                              <button type="button" onClick={() => setResourceDialog({ lessonId: lesson.id, lessonTitle: lesson.title })} className="rounded border border-white/15 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white/60 hover:bg-white/10">Resource</button>
                              <button type="button" disabled={isBusy(`del-lesson-${lesson.id}`)} onClick={() => remove(`del-lesson-${lesson.id}`, () => academyApi.admin.lessons.remove(lesson.id), 'Lesson deleted')} className="rounded border border-red-500/30 px-2 py-1 text-[10px] text-red-300 hover:bg-red-500/10"><FiTrash2 /></button>
                            </div>
                          </div>
                          {(lesson.resources || []).length > 0 && (
                            <ul className="mt-2 space-y-1 border-t border-white/5 pt-2">
                              {lesson.resources.map((item) => (
                                <li key={item.id} className="flex items-center justify-between gap-2 text-[11px] text-white/50">
                                  <span className="min-w-0 truncate">{item.name} {item.isDownloadable === false ? '(view only)' : item.isDownloadable === true ? '(download)' : ''}</span>
                                  <button type="button" disabled={isBusy(`del-res-${item.id}`)} onClick={() => remove(`del-res-${item.id}`, () => academyApi.admin.resources.remove(item.id), 'Resource removed')} className="text-red-400/70 hover:text-red-300"><FiTrash2 size={12} /></button>
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-2"><Button variant="ghost" onClick={() => setLessonDialog({ ...emptyLesson, moduleId: module.id })}><FiPlus /> Add lesson</Button></div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel title="Live classes on this course">
        {(course.liveClasses || []).length === 0 && <Empty>No live classes scheduled.</Empty>}
        <ul className="divide-y divide-white/[0.06]">
          {(course.liveClasses || []).map((live) => (
            <li key={live.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
              <div><p className="font-bold">{live.title}</p><p className="text-[11px] text-white/40">{fmtDate(live.startsAt)} — {fmtDate(live.endsAt)}</p></div>
              <div className="flex items-center gap-2"><Badge tone={statusTone(live.status)}>{pretty(live.status)}</Badge><span className="text-[11px] text-white/40">{live.bookingCount ?? 0} booked</span></div>
            </li>
          ))}
        </ul>
        <div className="mt-3"><Link to="/admin/academy/live-classes" className="text-[11px] font-bold uppercase tracking-wider text-[#e10613]">Manage live classes</Link></div>
      </Panel>

      {moduleDialog && (
        <Dialog title={moduleDialog.id ? 'Edit module' : 'New module'} onClose={() => setModuleDialog(null)}>
          <div className="space-y-3">
            <AField label="Title"><input className={inputCls} value={moduleDialog.title} onChange={(e) => setModuleDialog((prev) => ({ ...prev, title: e.target.value }))} /></AField>
            <AField label="Description"><textarea rows={3} className={inputCls} value={moduleDialog.description} onChange={(e) => setModuleDialog((prev) => ({ ...prev, description: e.target.value }))} /></AField>
            <AField label="Sort order"><input inputMode="numeric" className={inputCls} value={moduleDialog.sortOrder ?? ''} onChange={(e) => setModuleDialog((prev) => ({ ...prev, sortOrder: e.target.value }))} /></AField>
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setModuleDialog(null)}>Cancel</Button><Button busy={isBusy('module')} onClick={saveModule}>Save</Button></div>
          </div>
        </Dialog>
      )}

      {lessonDialog && (
        <Dialog title={lessonDialog.id ? 'Edit lesson' : 'New lesson'} onClose={() => setLessonDialog(null)}>
          <div className="space-y-3">
            <AField label="Title"><input className={inputCls} value={lessonDialog.title} onChange={(e) => setLessonDialog((prev) => ({ ...prev, title: e.target.value }))} /></AField>
            <div className="grid gap-3 sm:grid-cols-3">
              <AField label="Kind">
                <Select
                  value={lessonDialog.kind}
                  onChange={(value) => setLessonDialog((prev) => ({ ...prev, kind: value }))}
                  options={['VIDEO', 'TEXT'].map((value) => ({ value, label: pretty(value) }))}
                />
              </AField>
              <AField label="Duration (seconds)"><input inputMode="numeric" className={inputCls} value={lessonDialog.durationSeconds} onChange={(e) => setLessonDialog((prev) => ({ ...prev, durationSeconds: e.target.value }))} /></AField>
              <AField label="Sort order"><input inputMode="numeric" className={inputCls} value={lessonDialog.sortOrder ?? ''} onChange={(e) => setLessonDialog((prev) => ({ ...prev, sortOrder: e.target.value }))} /></AField>
            </div>
            <AField label="Description"><textarea rows={2} className={inputCls} value={lessonDialog.description || ''} onChange={(e) => setLessonDialog((prev) => ({ ...prev, description: e.target.value }))} /></AField>
            {lessonDialog.kind === 'TEXT' ? (
              <AField label="Text content"><textarea rows={8} className={inputCls} value={lessonDialog.textContent} onChange={(e) => setLessonDialog((prev) => ({ ...prev, textContent: e.target.value }))} /></AField>
            ) : (
              <div className="space-y-2">
                <AField label="Video URL"><input className={inputCls} value={lessonDialog.videoUrl} onChange={(e) => setLessonDialog((prev) => ({ ...prev, videoUrl: e.target.value }))} placeholder="Upload below or paste a URL" /></AField>
                <div className="flex flex-wrap items-center gap-3">
                  <Upload label="Upload chapter video" kind="video" accept="video/*" onDone={(result) => setLessonDialog((prev) => ({ ...prev, videoUrl: result.url, videoPublicId: result.publicId }))} />
                  {lessonDialog.videoPublicId && <span className="font-mono text-[10px] text-emerald-300">Protected video attached</span>}
                  {lessonDialog.videoPublicId && <button type="button" onClick={() => setLessonDialog((prev) => ({ ...prev, videoUrl: '', videoPublicId: '' }))} className="text-[10px] font-bold uppercase tracking-wider text-red-300">Remove video</button>}
                </div>
              </div>
            )}
            <label className="flex items-center gap-2 text-xs text-white/60"><input type="checkbox" checked={lessonDialog.isPreview} onChange={(e) => setLessonDialog((prev) => ({ ...prev, isPreview: e.target.checked }))} /> Allow free preview</label>
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setLessonDialog(null)}>Cancel</Button><Button busy={isBusy('lesson')} onClick={saveLesson}>Save lesson</Button></div>
          </div>
        </Dialog>
      )}

      {resourceDialog && (
        <Dialog title={`Add resource — ${resourceDialog.lessonTitle}`} onClose={() => setResourceDialog(null)}>
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <Upload label="Upload file" kind="resource" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip,.txt,image/*" onDone={(result) => setResource((prev) => ({ ...prev, name: prev.name || result.url.split('/').pop(), url: result.url, publicId: result.publicId, mimeType: result.mimeType || '', sizeBytes: result.sizeBytes ?? '' }))} />
              <span className="text-[11px] text-white/35">Or paste a link below.</span>
            </div>
            <AField label="Name"><input className={inputCls} value={resource.name} onChange={(e) => setResource((prev) => ({ ...prev, name: e.target.value }))} /></AField>
            <AField label="URL"><input className={inputCls} value={resource.url} onChange={(e) => setResource((prev) => ({ ...prev, url: e.target.value }))} /></AField>
            <AField label="Delivery policy">
              <Select
                value={resource.isDownloadable === null ? '' : String(resource.isDownloadable)}
                onChange={(value) => setResource((prev) => ({ ...prev, isDownloadable: value === '' ? null : value === 'true' }))}
                options={[
                  { value: '', label: 'Unset (business decision pending)' },
                  { value: 'false', label: 'View only' },
                  { value: 'true', label: 'Downloadable' },
                ]}
              />
            </AField>
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setResourceDialog(null)}>Cancel</Button><Button busy={isBusy('resource')} onClick={saveResource}>Add resource</Button></div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
