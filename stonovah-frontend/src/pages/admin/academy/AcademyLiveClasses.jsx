import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FiCalendar, FiPlus } from 'react-icons/fi';
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { academyApi } from '../../../api/academy';
import { confirmDialog } from '../../../components/ConfirmDialog';
import { Panel, Button, Badge, Empty, Pager, Dialog, AField, inputCls, useAction, fmtDate } from '../talent/talentKit';
import { Select } from '../ui2';
import { statusTone, pretty, toLocal, toIso } from './academyAdminBits';

const STATUSES = ['', 'SCHEDULED', 'LIVE', 'ENDED', 'CANCELLED'];

const blank = () => {
  const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const end = new Date(start.getTime() + 90 * 60 * 1000);
  return {
    courseId: '',
    title: '',
    description: '',
    startsAt: toLocal(start.toISOString()),
    endsAt: toLocal(end.toISOString()),
    maxParticipants: '',
    reminderMinutesBefore: '',
    recordingRetentionDays: '',
    status: 'SCHEDULED',
  };
};

export default function AcademyLiveClasses() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState(null);
  const { isBusy, run } = useAction();
  const q = useLoad(() => academyApi.admin.liveClasses.list({ page, limit: 50, status }), [page, status]);
  const coursesQ = useLoad(() => academyApi.admin.courses.list({ limit: 200 }), []);
  const rows = q.data?.data || [];
  const courses = coursesQ.data?.data || [];
  const statusFilterOptions = STATUSES.map((value) => ({ value, label: value || 'All statuses' }));
  const courseOptions = courses.map((course) => ({ value: course.id, label: course.title }));
  const classStatusOptions = ['SCHEDULED', 'LIVE', 'ENDED', 'CANCELLED'].map((value) => ({ value, label: pretty(value) }));

  useEffect(() => {
    if (dialog && !dialog.courseId && courses.length) setDialog((prev) => (prev ? { ...prev, courseId: courses[0].id } : prev));
  }, [courses.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = () => {
    if (!dialog.courseId) return toast.error('Choose a course.');
    if (!dialog.title.trim()) return toast.error('Enter a title.');
    if (!dialog.startsAt || !dialog.endsAt) return toast.error('Start and end times are required.');
    if (new Date(dialog.endsAt) <= new Date(dialog.startsAt)) return toast.error('End time must be after the start.');
    const body = {
      title: dialog.title.trim(),
      description: dialog.description.trim() || null,
      startsAt: toIso(dialog.startsAt),
      endsAt: toIso(dialog.endsAt),
      maxParticipants: dialog.maxParticipants === '' ? null : Number(dialog.maxParticipants),
      reminderMinutesBefore: dialog.reminderMinutesBefore === '' ? null : Number(dialog.reminderMinutesBefore),
      recordingRetentionDays: dialog.recordingRetentionDays === '' ? null : Number(dialog.recordingRetentionDays),
    };
    if (!dialog.id) body.courseId = dialog.courseId;
    else if (dialog.status) body.status = dialog.status;
    const action = dialog.id ? () => academyApi.admin.liveClasses.update(dialog.id, body) : () => academyApi.admin.liveClasses.create(body);
    run('save', action, 'Live class saved', () => { setDialog(null); q.reload(); });
  };

  const cancel = async (row) => {
    const ok = await confirmDialog({
      title: 'Cancel live class',
      message: 'Cancel this live class?',
      confirmLabel: 'Cancel class',
      cancelLabel: 'Keep class',
    });
    if (!ok) return;
    run(`cancel-${row.id}`, () => academyApi.admin.liveClasses.cancel(row.id), 'Live class cancelled', q.reload);
  };

  const set = (key) => (event) => setDialog((prev) => ({ ...prev, [key]: event.target.value }));

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Academy" title="Live classes" desc="Schedule sessions, set seat limits and reminder lead time.">
        <Button onClick={() => setDialog(blank())}><FiPlus /> New live class</Button>
      </PageHeader>

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Select
            value={status}
            onChange={(value) => { setStatus(value); setPage(1); }}
            options={statusFilterOptions}
            className="w-auto"
          />
          <p className="text-[11px] text-white/35">Reminder lead time is optional. When blank, the scheduled reminder job skips the class.</p>
        </div>

        {q.error && <p className="mt-3 text-sm text-red-300">{q.error}</p>}
        {!q.loading && rows.length === 0 && <div className="mt-4"><Empty>No live classes yet.</Empty></div>}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-white/10 text-[10px] uppercase tracking-wider text-white/40">
              <tr>
                <th className="py-2 pr-3">Session</th>
                <th className="px-3 py-2">Course</th>
                <th className="px-3 py-2">Starts</th>
                <th className="px-3 py-2">Booked</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 pr-3">
                    <p className="font-bold text-white">{row.title}</p>
                    <p className="text-[11px] text-white/35">{fmtDate(row.startsAt)} — {fmtDate(row.endsAt)}</p>
                  </td>
                  <td className="px-3 py-3 text-xs text-white/60">{row.courseTitle || '-'}</td>
                  <td className="px-3 py-3 text-xs text-white/60">{fmtDate(row.startsAt)}</td>
                  <td className="px-3 py-3 text-xs text-white/60">{row.bookingCount ?? 0}{row.maxParticipants ? ` / ${row.maxParticipants}` : ''}</td>
                  <td className="px-3 py-3"><Badge tone={statusTone(row.status)}>{pretty(row.status)}</Badge></td>
                  <td className="px-3 py-3">
                    <div className="flex justify-end gap-1.5">
                      <button type="button" onClick={() => setDialog({ ...row, startsAt: toLocal(row.startsAt), endsAt: toLocal(row.endsAt), maxParticipants: row.maxParticipants ?? '', reminderMinutesBefore: row.reminderMinutesBefore ?? '', recordingRetentionDays: row.recordingRetentionDays ?? '' })} className="rounded-lg border border-white/15 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white/70 hover:bg-white/10"><FiCalendar /> Edit</button>
                      {row.status !== 'CANCELLED' && row.status !== 'ENDED' && <button type="button" disabled={isBusy(`cancel-${row.id}`)} onClick={() => cancel(row)} className="rounded-lg border border-red-500/30 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-red-300 hover:bg-red-500/10">Cancel</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Pager meta={q.data?.meta} onPage={setPage} />
      </Panel>

      {dialog && (
        <Dialog title={dialog.id ? 'Edit live class' : 'New live class'} onClose={() => setDialog(null)}>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <AField label="Course">
                <Select
                  value={dialog.courseId || ''}
                  disabled={Boolean(dialog.id)}
                  onChange={(value) => setDialog((prev) => (prev ? { ...prev, courseId: value } : prev))}
                  options={courseOptions}
                />
              </AField>
              {dialog.id ? (
                <AField label="Status">
                  <Select
                    value={dialog.status}
                    onChange={(value) => setDialog((prev) => (prev ? { ...prev, status: value } : prev))}
                    options={classStatusOptions}
                  />
                </AField>
              ) : <div />}
            </div>
            <AField label="Title"><input className={inputCls} value={dialog.title} onChange={set('title')} /></AField>
            <AField label="Description"><textarea rows={2} className={inputCls} value={dialog.description || ''} onChange={set('description')} /></AField>
            <div className="grid gap-3 sm:grid-cols-2">
              <AField label="Starts"><input type="datetime-local" className={inputCls} value={dialog.startsAt} onChange={set('startsAt')} /></AField>
              <AField label="Ends"><input type="datetime-local" className={inputCls} value={dialog.endsAt} onChange={set('endsAt')} /></AField>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <AField label="Seat limit (blank = unset)"><input inputMode="numeric" className={inputCls} value={dialog.maxParticipants} onChange={set('maxParticipants')} /></AField>
              <AField label="Reminder (min before)"><input inputMode="numeric" className={inputCls} value={dialog.reminderMinutesBefore} onChange={set('reminderMinutesBefore')} placeholder="Unset" /></AField>
              <AField label="Recording retention (days)"><input inputMode="numeric" className={inputCls} value={dialog.recordingRetentionDays} onChange={set('recordingRetentionDays')} placeholder="Unset" /></AField>
            </div>
            <p className="text-[11px] leading-relaxed text-white/35">Leaving seat limit, reminders or retention blank keeps that policy unset until a business decision is made. The reminder job only runs for classes with a configured lead time.</p>
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setDialog(null)}>Cancel</Button><Button busy={isBusy('save')} onClick={save}>Save</Button></div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
