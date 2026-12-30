import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { Select } from '../ui2';
import { useLoad } from '../adminBits';
import { adminDistributionApi as A } from '../../../api/adminDistribution';
import { Panel, Button, Badge, Pager, Empty, Dialog, AField, inputCls, useDebounced, useAction, pretty } from '../talent/talentKit';
import { confirmDialog } from '../../../components/ConfirmDialog';
import { MEETING_STATUSES, dateInput, fmtDateTime, isoFromInput, meetingStatusOptions, statusTone } from './distributionAdminBits';

function MeetingDetail({ meeting, onClose, onChanged }) {
  const { isBusy, run } = useAction();
  const [row, setRow] = useState(meeting);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState('SCHEDULED');

  useEffect(() => {
    if (!row) return;
    setStart(dateInput(row.slotStart));
    setEnd(dateInput(row.slotEnd));
    setNotes(row.notes || '');
    setStatus(row.status);
  }, [row?.id, row?.updatedAt]);

  if (!row) return null;

  const after = (updated) => { if (updated) setRow(updated); onChanged(); };

  const reschedule = () => {
    if (!start || !end) return toast.error('Choose both a start and end time.');
    run('reschedule', () => A.meetings.update(row.id, { slotStart: isoFromInput(start), slotEnd: isoFromInput(end), ...(notes !== (row.notes || '') ? { notes: notes || null } : {}) }), 'Meeting rescheduled', after);
  };

  const saveNotes = () => run('notes', () => A.meetings.update(row.id, { notes: notes || null }), 'Notes saved', after);
  const saveStatus = () => run('status', () => A.meetings.update(row.id, { status }), 'Meeting updated', after);

  return (
    <Dialog title={`Meeting - ${row.submission?.reference || row.creatorName}`} onClose={onClose}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={statusTone(row.status)}>{pretty(row.status)}</Badge>
          <span className="text-xs text-white/45">{fmtDateTime(row.slotStart)}</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Info label="Creator">{row.creatorName}</Info>
          <Info label="Email"><a className="text-[#e10613]" href={`mailto:${row.creatorEmail}`}>{row.creatorEmail}</a></Info>
          {row.submission && <Info label="Submission">{row.submission.reference} - {row.submission.title}</Info>}
          <Info label="Submission status">{row.submission ? pretty(row.submission.status) : '-'}</Info>
          <Info label="Starts">{fmtDateTime(row.slotStart)}</Info>
          <Info label="Ends">{fmtDateTime(row.slotEnd)}</Info>
        </div>

        <div className="rounded-lg bg-black/30 p-3">
          <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-white/35">Reschedule</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <AField label="New start"><input type="datetime-local" className={inputCls} value={start} onChange={(e) => setStart(e.target.value)} /></AField>
            <AField label="New end"><input type="datetime-local" className={inputCls} value={end} onChange={(e) => setEnd(e.target.value)} /></AField>
          </div>
          <div className="mt-2"><AField label="Meeting notes"><textarea rows={2} className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} /></AField></div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button busy={isBusy('reschedule')} onClick={reschedule}>Reschedule</Button>
            <Button variant="ghost" busy={isBusy('notes')} onClick={saveNotes}>Save notes only</Button>
          </div>
        </div>

        <div className="rounded-lg bg-black/30 p-3">
          <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-white/35">Status</p>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={status} onChange={setStatus} options={MEETING_STATUSES.map((value) => ({ value, label: pretty(value) }))} className="w-full max-w-[180px]" />
            <Button busy={isBusy('status')} onClick={saveStatus}>Save status</Button>
            <Button variant="ghost" busy={isBusy('status')} disabled={row.status === 'COMPLETED'} onClick={() => run('status', () => A.meetings.update(row.id, { status: 'COMPLETED' }), 'Meeting marked completed', after)}>Mark completed</Button>
            <Button variant="danger" busy={isBusy('status')} disabled={row.status === 'CANCELLED'} onClick={async () => { if (!(await confirmDialog({ title: 'Cancel this meeting?', message: 'The creator will be emailed and the submission returns to review.', confirmLabel: 'Cancel meeting' }))) return; run('status', () => A.meetings.update(row.id, { status: 'CANCELLED' }), 'Meeting cancelled', after); }}>Cancel meeting</Button>
          </div>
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

export default function DistributionMeetings() {
  const [sp, setSp] = useSearchParams();
  const id = sp.get('id') || '';
  const [term, setTerm] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const qterm = useDebounced(term);
  const q = useLoad(() => A.meetings.list({ page, limit: 20, q: qterm, meetingStatus: status || undefined, from: from || undefined, to: to || undefined }), [page, qterm, status, from, to]);
  const rows = q.data?.data || [];

  const open = (row) => setSp({ id: row.id }, { replace: true });
  const close = () => setSp({}, { replace: true });

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Distribution" title="Meetings" desc="Scheduled conversations with creators. Rescheduling or completing here updates the submission status." />

      <Panel>
        <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <input className={inputCls} placeholder="Search creator, email, reference..." value={term} onChange={(e) => { setTerm(e.target.value); setPage(1); }} />
          <Select value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={meetingStatusOptions} className="w-full" />
          <input type="date" className={inputCls} value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} aria-label="From date" />
          <input type="date" className={inputCls} value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} aria-label="To date" />
        </div>
        {q.error && <p className="mb-2 text-sm text-red-300">{q.error}</p>}
        {!q.loading && rows.length === 0 && <Empty>No meetings match these filters.</Empty>}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="font-mono text-[10px] uppercase tracking-wider text-white/35">
              <tr><th className="py-2 pr-3">When</th><th className="py-2 pr-3">Creator</th><th className="py-2 pr-3">Submission</th><th className="py-2 pr-3">Status</th><th className="py-2 text-right">Notes</th></tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {rows.map((row) => (
                <tr key={row.id} className="cursor-pointer text-white/70 hover:bg-white/5" onClick={() => open(row)}>
                  <td className="py-2.5 pr-3"><span className="font-bold text-white">{fmtDateTime(row.slotStart)}</span><span className="block text-xs text-white/40">to {fmtDateTime(row.slotEnd)}</span></td>
                  <td className="py-2.5 pr-3"><span className="font-bold text-white">{row.creatorName}</span><span className="block text-xs text-white/40">{row.creatorEmail}</span></td>
                  <td className="py-2.5 pr-3 text-xs"><span className="font-mono text-[#e10613]">{row.submission?.reference || '-'}</span><span className="block max-w-[16rem] truncate text-white/50">{row.submission?.title || ''}</span></td>
                  <td className="py-2.5 pr-3"><Badge tone={statusTone(row.status)}>{pretty(row.status)}</Badge></td>
                  <td className="max-w-[14rem] truncate py-2.5 text-right text-xs text-white/45">{row.notes || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager meta={q.data?.meta} onPage={setPage} />
      </Panel>

      {id && <MeetingDetail key={id} meeting={rows.find((row) => row.id === id)} onClose={close} onChanged={q.reload} />}
    </div>
  );
}
