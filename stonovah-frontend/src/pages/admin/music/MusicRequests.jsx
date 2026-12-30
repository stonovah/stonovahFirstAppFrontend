import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { Toggle, Select } from '../ui2';
import { useLoad } from '../adminBits';
import { adminMusicApi as A } from '../../../api/adminMusic';
import { downloadBlob } from '../../../api/pubHttp';
import { Panel, Button, Badge, Pager, Empty, Dialog, inputCls, useDebounced, useAction, fmtDate, statusTone, pretty, openSigned, Info } from '../talent/talentKit';
import { REQUEST_STATUSES } from './musicAdminBits';
import { confirmDialog } from '../../../components/ConfirmDialog';

function RequestDetail({ id, onClose, onChanged }) {
  const q = useLoad(() => A.requests.get(id), [id]);
  const { isBusy, run } = useAction();
  const [status, setStatus] = useState(null);
  const [note, setNote] = useState('');
  const [assignee, setAssignee] = useState(null);
  const r = q.data;

  if (q.error) return <Dialog title="Request" onClose={onClose}><p className="text-sm text-red-300">{q.error}</p></Dialog>;
  if (!r) return <Dialog title="Request" onClose={onClose}><p className="text-sm text-white/40">Loading…</p></Dialog>;

  const currentStatus = status ?? r.status;
  const currentAssignee = assignee ?? r.assignedToId ?? '';
  const refresh = async () => { await q.reload(); onChanged(); };

  const saveStatus = () => run('status', () => A.requests.update(id, { status: currentStatus }), 'Status updated', refresh);
  const toggleRead = (on) => {
    const prev = q.data;
    q.setData((r) => ({ ...r, readAt: on ? (r.readAt || new Date().toISOString()) : null }));
    run('read', () => A.requests.update(id, { read: on }), on ? 'Marked read' : 'Marked unread', refresh).then((x) => { if (x === undefined) q.setData(prev); });
  };
  const saveAssignee = () => run('assign', () => A.requests.update(id, { assignedToId: currentAssignee.trim() || null }), 'Assignment saved', refresh);
  const addNote = () => {
    if (!note.trim()) return toast.error('Write a note first.');
    run('note', () => A.requests.note(id, note.trim()), 'Note added', async () => { setNote(''); await refresh(); });
  };

  return (
    <Dialog title={`${r.reference} · ${r.name}`} onClose={onClose}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={statusTone(r.status)}>{pretty(r.status)}</Badge>
          {!r.readAt && <Badge tone="amber">Unread</Badge>}
          <span className="text-xs text-white/45">Submitted {fmtDate(r.submittedAt)}</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Info label="Email"><a className="text-[#e10613]" href={`mailto:${r.email}`}>{r.email}</a></Info>
          <Info label="Phone">{r.phone || '—'}</Info>
          <Info label="Project type">{r.projectType || '—'}</Info>
          <Info label="Current stage">{r.currentStage?.name || '—'}</Info>
          <Info label="Genre">{r.genre?.name || '—'}</Info>
          <Info label="Budget">{r.budgetText || '—'}</Info>
          <Info label="Timeline">{r.timeline || '—'}</Info>
          <Info label="Assigned to">{r.assignedTo?.name || r.assignedTo?.email || 'Unassigned'}</Info>
        </div>

        {r.description && <div><p className="font-mono text-[10px] uppercase tracking-wider text-white/35">Brief</p><p className="mt-1 whitespace-pre-line text-sm text-white/65">{r.description}</p></div>}

        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-white/35">Services</p>
          <ul className="mt-1 space-y-1">
            {(r.services || []).map((s) => (
              <li key={s.id} className="text-sm text-white/65">
                <span className="font-bold text-white">{s.serviceName}</span>
                {s.options?.length > 0 && <span className="text-white/45"> — {s.options.map((o) => o.optionName).join(', ')}</span>}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-white/35">Attachments</p>
          {(r.attachments || []).length === 0 ? <p className="mt-1 text-sm text-white/40">None.</p> : (
            <ul className="mt-1 space-y-1">
              {r.attachments.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate text-white/65">{a.name} <span className="font-mono text-[10px] text-white/30">{a.kind}</span></span>
                  <Button variant="ghost" onClick={() => openSigned(() => A.requests.attachment(id, a.id))}>Open</Button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg bg-black/30 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <Select value={currentStatus} onChange={setStatus} options={REQUEST_STATUSES.map((s) => ({ value: s, label: pretty(s) }))} className="w-full max-w-[180px]" />
            <Button busy={isBusy('status')} onClick={saveStatus}>Save status</Button>
            <span className="text-xs text-white/50">Read</span><Toggle label="Read" on={!!r.readAt} onChange={toggleRead} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input className={`${inputCls} max-w-xs`} placeholder="Assign admin user ID" value={currentAssignee} onChange={(e) => setAssignee(e.target.value)} />
            <Button variant="ghost" busy={isBusy('assign')} onClick={saveAssignee}>Save assignment</Button>
          </div>
        </div>

        <div>
          <p className="font-mono text-[10px] uppercase tracking-wider text-white/35">Notes</p>
          {(r.notes || []).length > 0 && (
            <ul className="mt-1 space-y-2">
              {r.notes.map((n) => <li key={n.id} className="rounded border border-white/10 bg-black/30 p-2 text-sm text-white/65"><span className="block text-[10px] text-white/35">{fmtDate(n.createdAt)}</span>{n.body}</li>)}
            </ul>
          )}
          <div className="mt-2 flex gap-2">
            <input className={inputCls} placeholder="Add an internal note…" value={note} onChange={(e) => setNote(e.target.value)} />
            <Button busy={isBusy('note')} onClick={addNote}>Add</Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-white/10 pt-4">
          <Button variant="ghost" busy={isBusy('resend')} onClick={() => run('resend', () => A.requests.resend(id), 'Confirmation email resent')}>Resend email</Button>
          <Button variant="danger" busy={isBusy('delete')} onClick={async () => { if (!(await confirmDialog({ title: 'Delete this request and its private attachments?', message: 'The request and its uploaded files are permanently removed.', confirmLabel: 'Delete' }))) return; run('delete', () => A.requests.remove(id), 'Request deleted', () => { onClose(); onChanged(); }); }}>Delete</Button>
        </div>
      </div>
    </Dialog>
  );
}

export default function MusicRequests() {
  const [sp, setSp] = useSearchParams();
  const id = sp.get('id') || '';
  const [term, setTerm] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const qterm = useDebounced(term);
  const filters = { page, limit: 20, q: qterm, status: status || undefined, from: from || undefined, to: to || undefined };
  const q = useLoad(() => A.requests.list(filters), [page, qterm, status, from, to]);
  const rows = q.data?.data || [];

  const exportCsv = async () => {
    try {
      await downloadBlob(A.requests.exportCsv({ q: qterm, status: status || undefined, from: from || undefined, to: to || undefined }), 'music-requests.csv');
      toast.success('Export downloaded');
    } catch {
      toast.error('Could not export requests');
    }
  };

  const close = () => setSp({}, { replace: true });

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Music" title="Requests" desc="Project requests submitted through the public builder. Private attachments open through short-lived links.">
        <Button variant="ghost" onClick={exportCsv}>Export CSV</Button>
      </PageHeader>

      <Panel>
        <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <input className={inputCls} placeholder="Search name, email, reference…" value={term} onChange={(e) => { setTerm(e.target.value); setPage(1); }} />
          <Select value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: '', label: 'All statuses' }, ...REQUEST_STATUSES.map((s) => ({ value: s, label: pretty(s) }))]} className="w-full" />
          <input type="date" className={inputCls} value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} aria-label="From date" />
          <input type="date" className={inputCls} value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} aria-label="To date" />
        </div>
        {q.error && <p className="mb-2 text-sm text-red-300">{q.error}</p>}
        {!q.loading && rows.length === 0 && <Empty>No requests match these filters.</Empty>}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="font-mono text-[10px] uppercase tracking-wider text-white/35">
              <tr><th className="py-2 pr-3">Reference</th><th className="py-2 pr-3">Client</th><th className="py-2 pr-3">Services</th><th className="py-2 pr-3">Status</th><th className="py-2 pr-3">Files</th><th className="py-2 text-right">Submitted</th></tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {rows.map((r) => (
                <tr key={r.id} className="cursor-pointer text-white/70 hover:bg-white/5" onClick={() => setSp({ id: r.id }, { replace: true })}>
                  <td className="py-2.5 pr-3 font-mono text-xs text-[#e10613]">{r.reference}{!r.readAt && <span className="ml-2 inline-block h-1.5 w-1.5 rounded-full bg-[#e10613]" />}</td>
                  <td className="py-2.5 pr-3"><span className="font-bold text-white">{r.name}</span><span className="block text-xs text-white/40">{r.email}</span></td>
                  <td className="py-2.5 pr-3 text-xs">{(r.services || []).map((s) => s.serviceName).join(', ') || '—'}</td>
                  <td className="py-2.5 pr-3"><Badge tone={statusTone(r.status)}>{pretty(r.status)}</Badge></td>
                  <td className="py-2.5 pr-3 text-xs text-white/45">{r._count?.attachments ?? 0}</td>
                  <td className="py-2.5 text-right text-xs text-white/45">{fmtDate(r.submittedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager meta={q.data?.meta} onPage={setPage} />
      </Panel>

      {id && <RequestDetail key={id} id={id} onClose={close} onChanged={q.reload} />}
    </div>
  );
}
