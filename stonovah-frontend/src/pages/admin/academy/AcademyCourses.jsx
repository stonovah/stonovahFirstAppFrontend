import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiEdit3, FiPlus, FiSearch } from 'react-icons/fi';
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { academyApi } from '../../../api/academy';
import { Panel, Button, Badge, Empty, Pager, Dialog, AField, inputCls, useAction, useDebounced } from '../talent/talentKit';
import { Select } from '../ui2';
import { statusTone, pretty, naira, decimalInput } from './academyAdminBits';

const STATUSES = ['', 'DRAFT', 'PUBLISHED', 'ARCHIVED'];
const LEVELS = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];

const empty = { title: '', subtitle: '', level: 'BEGINNER', instructorName: '', price: '', isFree: false, certificateEnabled: true };

export default function AcademyCourses() {
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  const search = useDebounced(term);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const { isBusy, run } = useAction();
  const q = useLoad(() => academyApi.admin.courses.list({ page, limit: 25, q: search, status }), [page, search, status]);
  const rows = q.data?.data || [];
  const statusOptions = STATUSES.map((value) => ({ value, label: value || 'All statuses' }));
  const levelOptions = LEVELS.map((value) => ({ value, label: pretty(value) }));

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.type === 'checkbox' ? event.target.checked : event.target.value }));

  const create = () => {
    if (form.title.trim().length < 2) return toast.error('Enter a course title.');
    const body = {
      title: form.title.trim(),
      subtitle: form.subtitle.trim() || null,
      level: form.level,
      instructorName: form.instructorName.trim() || null,
      isFree: form.isFree,
      priceNaira: form.isFree ? 0 : Number(form.price || 0),
      certificateEnabled: form.certificateEnabled,
    };
    run('create', () => academyApi.admin.courses.create(body), 'Course created', (created) => {
      setOpen(false);
      setForm(empty);
      q.reload();
      if (created?.id) navigate(`/admin/academy/courses/${created.id}`);
    });
  };

  const act = (key, fn, message) => run(key, fn, message, q.reload);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Academy" title="Courses" desc="Create courses, build the curriculum and publish when ready.">
        <Button onClick={() => setOpen(true)}><FiPlus /> New course</Button>
      </PageHeader>

      <Panel>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
            <input value={term} onChange={(e) => { setTerm(e.target.value); setPage(1); }} placeholder="Search title, slug, instructor" className={`${inputCls} pl-9`} />
          </div>
          <Select
            value={status}
            onChange={(value) => { setStatus(value); setPage(1); }}
            options={statusOptions}
            className="w-auto"
          />
        </div>

        {q.error && <p className="mt-3 text-sm text-red-300">{q.error}</p>}
        {!q.loading && rows.length === 0 && <div className="mt-4"><Empty>No courses found.</Empty></div>}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-white/10 text-[10px] uppercase tracking-wider text-white/40">
              <tr>
                <th className="py-2 pr-3">Course</th>
                <th className="px-3 py-2">Level</th>
                <th className="px-3 py-2">Lessons</th>
                <th className="px-3 py-2">Enrolled</th>
                <th className="px-3 py-2">Price</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {rows.map((course) => (
                <tr key={course.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-3">
                      {course.thumbnailUrl ? <img src={course.thumbnailUrl} alt="" className="h-10 w-16 rounded object-cover" /> : <div className="h-10 w-16 rounded bg-white/5" />}
                      <div className="min-w-0">
                        <p className="truncate font-bold text-white">{course.title}</p>
                        <p className="font-mono text-[11px] text-white/35">/{course.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-xs text-white/60">{pretty(course.level)}</td>
                  <td className="px-3 py-3 text-xs text-white/60">{course.lessonCount ?? 0}</td>
                  <td className="px-3 py-3 text-xs text-white/60">{course.enrollmentCount ?? 0}</td>
                  <td className="px-3 py-3 text-xs text-white/60">{course.isFree ? 'Free' : naira(course.priceKobo)}</td>
                  <td className="px-3 py-3"><Badge tone={statusTone(course.status)}>{pretty(course.status)}</Badge></td>
                  <td className="px-3 py-3">
                    <div className="flex justify-end gap-1.5">
                      <Link to={`/admin/academy/courses/${course.id}`} className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white/70 hover:bg-white/10"><FiEdit3 /> Edit</Link>
                      {course.status !== 'PUBLISHED' ? (
                        <button type="button" disabled={isBusy(`pub-${course.id}`)} onClick={() => act(`pub-${course.id}`, () => academyApi.admin.courses.publish(course.id), 'Course published')} className="rounded-lg border border-emerald-500/40 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300 hover:bg-emerald-500/10">Publish</button>
                      ) : (
                        <button type="button" disabled={isBusy(`unpub-${course.id}`)} onClick={() => act(`unpub-${course.id}`, () => academyApi.admin.courses.unpublish(course.id), 'Course unpublished')} className="rounded-lg border border-white/15 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white/60 hover:bg-white/10">Unpublish</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Pager meta={q.data?.meta} onPage={setPage} />
      </Panel>

      {open && (
        <Dialog title="New course" onClose={() => setOpen(false)}>
          <div className="space-y-3">
            <p className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] text-white/45">After creating, you will land on the course page where you can upload the course banner and either a single full video or chapter-by-chapter lesson videos.</p>
            <AField label="Title"><input className={inputCls} value={form.title} onChange={set('title')} placeholder="e.g. Music Production Foundations" /></AField>
            <AField label="Subtitle"><input className={inputCls} value={form.subtitle} onChange={set('subtitle')} placeholder="One-line summary" /></AField>
            <div className="grid gap-3 sm:grid-cols-2">
              <AField label="Level">
                <Select
                  value={form.level}
                  onChange={(value) => setForm((prev) => ({ ...prev, level: value }))}
                  options={levelOptions}
                />
              </AField>
              <AField label="Instructor"><input className={inputCls} value={form.instructorName} onChange={set('instructorName')} placeholder="Instructor name" /></AField>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <AField label={`Price (NGN)${form.isFree ? ' — free' : ''}`}><input inputMode="decimal" className={inputCls} disabled={form.isFree} value={decimalInput(form.price)} onChange={set('price')} placeholder="0" /></AField>
              <div className="space-y-2 pt-5 text-xs text-white/60">
                <label className="flex items-center gap-2"><input type="checkbox" checked={form.isFree} onChange={set('isFree')} /> Free course</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={form.certificateEnabled} onChange={set('certificateEnabled')} /> Certificate on completion</label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
              <Button busy={isBusy('create')} onClick={create}>Create course</Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
