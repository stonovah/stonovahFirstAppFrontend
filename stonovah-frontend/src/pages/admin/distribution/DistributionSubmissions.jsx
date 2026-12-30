import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { Select, Toggle } from '../ui2';
import { useLoad } from '../adminBits';
import { adminDistributionApi as A } from '../../../api/adminDistribution';
import { apiErrorMessage } from '../../../api/apiClient';
import { downloadBlob } from '../../../api/pubHttp';
import { Panel, Button, Badge, Pager, Empty, Dialog, AField, inputCls, useDebounced, useAction, fmtDate, pretty, openSigned, scalarEntries } from '../talent/talentKit';
import { confirmDialog } from '../../../components/ConfirmDialog';
import { STATUSES, dateInput, fmtDateTime, isoFromInput, statusOptions, statusTone } from './distributionAdminBits';

function SubmissionDetail({ id, onClose, onChanged }) {
  const q = useLoad(() => A.submissions.get(id), [id]);
  const adminsQ = useLoad(() => A.admins(), []);
  const { isBusy, run } = useAction();
  const [status, setStatus] = useState(null);
  const [assignee, setAssignee] = useState(null);
  const [title, setTitle] = useState(null);
  const [phase, setPhase] = useState(null);
  const [region, setRegion] = useState(null);
  const [note, setNote] = useState('');
  const [meetingNotes, setMeetingNotes] = useState(null);
  const [meetingStart, setMeetingStart] = useState(null);
  const [meetingEnd, setMeetingEnd] = useState(null);
  const row = q.data;

  useEffect(() => {
    if (!row) return;
    setStatus(row.status);
    setAssignee(row.assignedToId || '');
    setTitle(row.title || '');
    setPhase(row.phase || '');
    setRegion(row.region || '');
    setMeetingNotes(row.meeting?.notes || '');
    setMeetingStart(dateInput(row.meeting?.slotStart));
    setMeetingEnd(dateInput(row.meeting?.slotEnd));
  }, [row?.id, row?.updatedAt, row?.meeting?.updatedAt]);

  if (q.error) return <Dialog title="Submission" onClose={onClose}><p className="text-sm text-red-300">{q.error}</p></Dialog>;
  if (!row) return <Dialog title="Submission" onClose={onClose}><p className="text-sm text-white/40">Loading...</p></Dialog>;

  const refresh = async () => { await q.reload(); onChanged(); };
  const adminOptions = [{ value: '', label: 'Unassigned' }, ...(adminsQ.data || []).filter((admin) => admin.isActive !== false).map((admin) => ({ value: admin.id, label: admin.email }))];
  const changed = status !== row.status || (assignee || '') !== (row.assignedToId || '') || title !== (row.title || '') || phase !== (row.phase || '') || region !== (row.region || '');

  const save = () => run('save', () => A.submissions.update(id, {
    status,
    assignedToId: assignee || null,
    title: title.trim(),
    phase: phase.trim() || null,
    region: region.trim() || null,
  }), 'Submission updated', refresh);

  const toggleRead = (on) => run('read', () => A.submissions.update(id, { markRead: on }), on ? 'Marked read' : 'Marked unread', refresh);

  const addNote = () => {
    if (!note.trim()) return toast.error('Write a note first.');
    run('note', () => A.submissions.note(id, note.trim()), 'Note added', async () => { setNote(''); await refresh(); });
  };

  const reschedule = () => {
    if (!meetingStart || !meetingEnd) return toast.error('Choose both a start and end time.');
    run('meeting-save', () => A.meetings.update(row.meeting.id, {
      slotStart: isoFromInput(meetingStart),
      slotEnd: isoFromInput(meetingEnd),
      ...(meetingNotes !== row.meeting.notes ? { notes: meetingNotes || null } : {}),
    }), 'Meeting rescheduled', refresh);
  };

  const setMeetingStatus = (next) => run('meeting-status', () => A.meetings.update(row.meeting.id, { status: next }), `Meeting marked ${pretty(next).toLowerCase()}`, refresh);

  const detailEntries = scalarEntries(row.details || {});

  return (
    <Dialog title={`${row.reference} - ${row.name}`} onClose={onClose}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={statusTone(row.status)}>{pretty(row.status)}</Badge>
          {!row.readAt && <Badge tone="amber">Unread</Badge>}
          <span className="text-xs text-white/45">Submitted {fmtDate(row.submittedAt)}</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Info label="Email"><a className="text-[#e10613]" href={`mailto:${row.email}`}>{row.email}</a></Info>
          <Info label="Phone">{row.phone || '-'}</Info>
          <Info label="Work type">{row.workTypeName || '-'}</Info>
          <Info label="Company">{row.company || '-'}</Info>
          <Info label="Phase">{row.phase || '-'}</Info>
          <Info label="Region">{row.region || '-'}</Info>
          <Info label="Assigned to">{row.assignedTo?.name || row.assignedTo?.email || 'Unassigned'}</Info>
          <Info label="Rights confirmed">{row.rightsConfirmedAt ? fmtDateTime(row.rightsConfirmedAt) : row.rightsConfirmed ? 'Yes' : 'No'}</Info>
        </div>

        {row.description && <div><p className="font-mono text-[10px] uppercase tracking-wider text-white/35">Description</p><p className="mt-1 whitespace-pre-line text-sm text-white/65">{row.description}</p></div>}
        {row.goals && <div><p className="font-mono text-[10px] uppercase tracking-wider text-white/35">Goals</p><p className="mt-1 whitespace-pre-line text-sm text-white/65">{row.goals}</p></div>}
        {detailEntries.length > 0 && (
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-white/35">Additional details</p>
            <dl className="mt-1 grid gap-2 sm:grid-cols-2">
              {detailEntries.map(([key, value]) => <Info key={key} label={key}>{String(value)}</Info>)}
            </dl>
          </div>
        )}

        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-white/35">Attachments</p>
          {(row.attachments || []).length === 0 ? <p className="mt-1 text-sm text-white/40">None.</p> : (
            <ul className="mt-1 space-y-1">
              {row.attachments.map((attachment) => (
                <li key={attachment.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate text-white/65">{attachment.name} <span className="font-mono text-[10px] text-white/30">{attachment.kind}</span></span>
                  <Button variant="ghost" onClick={() => openSigned(() => Promise.resolve({ url: attachment.downloadUrl }))}>Open</Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg bg-black/30 p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <AField label="Title"><input className={inputCls} value={title ?? ''} onChange={(e) => setTitle(e.target.value)} /></AField>
            <AField label="Status"><Select value={status ?? ''} onChange={setStatus} options={STATUSES.map((s) => ({ value: s, label: pretty(s) }))} className="w-full" /></AField>
            <AField label="Assigned to"><Select value={assignee ?? ''} onChange={setAssignee} options={adminOptions} className="w-full" /></AField>
            <AField label="Phase"><input className={inputCls} value={phase ?? ''} onChange={(e) => setPhase(e.target.value)} /></AField>
            <AField label="Region"><input className={inputCls} value={region ?? ''} onChange={(e) => setRegion(e.target.value)} /></AField>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button busy={isBusy('save')} disabled={!changed} onClick={save}>Save changes</Button>
            <span className="text-xs text-white/50">Read</span><Toggle label="Read" on={!!row.readAt} onChange={toggleRead} />
          </div>
        </div>

        {row.meeting && (
          <div className="rounded-lg border border-white/10 bg-black/30 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-bold text-white">Meeting: {fmtDateTime(row.meeting.slotStart)}</p>
              <Badge tone={statusTone(row.meeting.status)}>{pretty(row.meeting.status)}</Badge>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <AField label="Starts"><input type="datetime-local" className={inputCls} value={meetingStart ?? ''} onChange={(e) => setMeetingStart(e.target.value)} /></AField>
              <AField label="Ends"><input type="datetime-local" className={inputCls} value={meetingEnd ?? ''} onChange={(e) => setMeetingEnd(e.target.value)} /></AField>
            </div>
            <div className="mt-2">
              <AField label="Meeting notes"><textarea rows={2} className={inputCls} value={meetingNotes ?? ''} onChange={(e) => setMeetingNotes(e.target.value)} /></AField>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button busy={isBusy('meeting-save')} onClick={reschedule}>Reschedule</Button>
              <Button variant="ghost" busy={isBusy('meeting-status')} disabled={row.meeting.status === 'COMPLETED'} onClick={() => setMeetingStatus('COMPLETED')}>Mark completed</Button>
              <Button variant="danger" busy={isBusy('meeting-status')} disabled={row.meeting.status === 'CANCELLED'} onClick={async () => { if (!(await confirmDialog({ title: 'Cancel this meeting?', message: 'The creator will be emailed. The submission returns to review.', confirmLabel: 'Cancel meeting' }))) return; setMeetingStatus('CANCELLED'); }}>Cancel meeting</Button>
            </div>
          </div>
        )}

        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-white/35">Internal notes</p>
          {(row.notes || []).length > 0 && (
            <ul className="mt-1 space-y-2">
              {row.notes.map((entry) => <li key={entry.id} className="rounded border border-white/10 bg-black/30 p-2 text-sm text-white/65"><span className="block text-[10px] text-white/35">{entry.authorName || 'Admin'} - {fmtDate(entry.createdAt)}</span>{entry.body}</li>)}
            </ul>
          )}
          <div className="mt-2 flex gap-2">
            <input className={inputCls} placeholder="Add an internal note..." value={note} onChange={(e) => setNote(e.target.value)} />
            <Button busy={isBusy('note')} onClick={addNote}>Add</Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-white/10 pt-4">
          <Button variant="ghost" busy={isBusy('resend')} onClick={() => run('resend', () => A.submissions.resend(id), 'Confirmation email resent')}>Resend email</Button>
          <Button variant="danger" busy={isBusy('delete')} onClick={async () => { if (!(await confirmDialog({ title: 'Delete this submission?', message: 'The submission, its meeting and private attachments are permanently removed.', confirmLabel: 'Delete' }))) return; run('delete', () => A.submissions.remove(id), 'Submission deleted', () => { onClose(); onChanged(); }); }}>Delete</Button>
        </div>
      </div>
    </Dialog>
  );
}

const Info = ({ label, children }) => (
  <div>
    <dt className="font-mono text-[10px] uppercase tracking-wider text-white/35">{label}</dt>
    <dd className="mt-0.5 break-words text-sm text-white/80">{children ?? '-'}</dd>
  </div>
);

export default function DistributionSubmissions() {
  const [sp, setSp] = useSearchParams();
  const id = sp.get('id') || '';
  const [term, setTerm] = useState('');
  const [status, setStatus] = useState(sp.get('status') || '');
  const [workTypeId, setWorkTypeId] = useState('');
  const [read, setRead] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const qterm = useDebounced(term);
  const typesQ = useLoad(() => A.workTypes.list(), []);
  const filters = { page, limit: 20, q: qterm, status: status || undefined, workTypeId: workTypeId || undefined, read: read || undefined, from: from || undefined, to: to || undefined };
  const q = useLoad(() => A.submissions.list(filters), [page, qterm, status, workTypeId, read, from, to]);
  const rows = q.data?.data || [];

  const exportCsv = async () => {
    try {
      await downloadBlob(A.submissions.exportCsv({ q: qterm, status: status || undefined, workTypeId: workTypeId || undefined, read: read || undefined, from: from || undefined, to: to || undefined }), 'distribution-submissions.csv');
      toast.success('Export downloaded');
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  };

  const openRow = (row) => setSp({ ...Object.fromEntries(sp), id: row.id }, { replace: true });
  const close = () => setSp({}, { replace: true });

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Distribution" title="Submissions" desc="Every submission from the public form. Private attachments open through short-lived links.">
        <Button variant="ghost" onClick={exportCsv}>Export CSV</Button>
      </PageHeader>

      <Panel>
        <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
          <input className={inputCls} placeholder="Search reference, name, title..." value={term} onChange={(e) => { setTerm(e.target.value); setPage(1); }} />
          <Select value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={statusOptions} className="w-full" />
          <Select value={workTypeId} onChange={(v) => { setWorkTypeId(v); setPage(1); }} options={[{ value: '', label: 'All work types' }, ...(typesQ.data || []).map((type) => ({ value: type.id, label: type.name }))]} className="w-full" />
          <Select value={read} onChange={(v) => { setRead(v); setPage(1); }} options={[{ value: '', label: 'Read and unread' }, { value: 'false', label: 'Unread only' }, { value: 'true', label: 'Read only' }]} className="w-full" />
          <input type="date" className={inputCls} value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} aria-label="From date" />
          <input type="date" className={inputCls} value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} aria-label="To date" />
        </div>
        {q.error && <p className="mb-2 text-sm text-red-300">{q.error}</p>}
        {!q.loading && rows.length === 0 && <Empty>No submissions match these filters.</Empty>}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="font-mono text-[10px] uppercase tracking-wider text-white/35">
              <tr><th className="py-2 pr-3">Reference</th><th className="py-2 pr-3">Client</th><th className="py-2 pr-3">Title</th><th className="py-2 pr-3">Work type</th><th className="py-2 pr-3">Status</th><th className="py-2 pr-3">Meeting</th><th className="py-2 text-right">Submitted</th></tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {rows.map((row) => (
                <tr key={row.id} className="cursor-pointer text-white/70 hover:bg-white/5" onClick={() => openRow(row)}>
                  <td className="py-2.5 pr-3 font-mono text-xs text-[#e10613]">{row.reference}{!row.readAt && <span className="ml-2 inline-block h-1.5 w-1.5 rounded-full bg-[#e10613]" />}</td>
                  <td className="py-2.5 pr-3"><span className="font-bold text-white">{row.name}</span><span className="block text-xs text-white/40">{row.email}</span></td>
                  <td className="max-w-[16rem] truncate py-2.5 pr-3">{row.title}</td>
                  <td className="py-2.5 pr-3 text-xs">{row.workTypeName}</td>
                  <td className="py-2.5 pr-3"><Badge tone={statusTone(row.status)}>{pretty(row.status)}</Badge></td>
                  <td className="py-2.5 pr-3 text-xs text-white/50">{row.meeting ? fmtDateTime(row.meeting.slotStart) : '-'}</td>
                  <td className="py-2.5 text-right text-xs text-white/45">{fmtDate(row.submittedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager meta={q.data?.meta} onPage={setPage} />
      </Panel>

      {id && <SubmissionDetail key={id} id={id} onClose={close} onChanged={q.reload} />}
    </div>
  );
}
