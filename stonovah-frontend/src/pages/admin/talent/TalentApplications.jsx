// /admin/talent/applications — review queue. API: applications list/get/review/status/materials-request/meeting/accept/decline/revoke-token/documents
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { adminTalentApi as A } from '../../../api/adminTalent';
import { ageFrom, toIso } from '../../../utils/talentForms';
import {
  Panel, Button, Badge, Pager, Empty, FilterPills, Dialog, Info, AField, SplitView, inputCls, mono,
  useDebounced, useAction, fmtDate, statusTone, pretty, openSigned, scalarEntries,
} from './talentKit';
import { confirmDialog, alertDialog } from '../../../components/ConfirmDialog';

const STATUSES = [['', 'All'], ['SUBMITTED', 'Submitted'], ['REVIEWING', 'Reviewing'], ['ACCEPTED', 'Accepted'], ['DECLINED', 'Declined'], ['DRAFT', 'Drafts']];

function Detail({ id, onChanged }) {
  const q = useLoad(() => A.applications.get(id), [id]);
  const { isBusy, run } = useAction();
  const [dlg, setDlg] = useState('');
  const [f, setF] = useState({ items: '', note: '', url: '', startsAt: '', provider: '' });
  const [accepted, setAccepted] = useState(null);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const a = q.data?.id === id ? q.data : null;

  if (q.error) return <Panel><p className="text-sm text-red-300">{q.error}</p></Panel>;
  if (!a) return <Panel><p className="text-sm text-white/40">Loading…</p></Panel>;

  const refresh = async () => { await q.reload(); onChanged(); setDlg(''); };
  const closed = a.status === 'ACCEPTED' || a.status === 'DECLINED';
  const age = ageFrom(String(a.dateOfBirth || '').slice(0, 10));
  const history = Array.isArray(a.data?.history) ? a.data.history : [];

  return (
    <div className="space-y-4">
      <Panel
        title={a.fullName}
        aside={<span className="flex items-center gap-2"><Badge tone={statusTone(a.status)}>{pretty(a.status)}</Badge><span className={`${mono} text-white/30`}>{a.ref}</span></span>}>
        <dl className="grid gap-4 sm:grid-cols-3">
          <Info label="Category">{a.category}</Info>
          <Info label="Email">{a.email}</Info>
          <Info label="Phone">{a.phone}</Info>
          <Info label="Base">{a.state}</Info>
          <Info label="Age">{age === null ? '—' : `${age}${age < 18 ? ' (minor)' : ''}`}</Info>
          <Info label="Submitted">{fmtDate(a.submittedAt)}</Info>
        </dl>
        {a.compliance && (
          <ul className="mt-5 grid gap-2 sm:grid-cols-2">
            {a.compliance.checks.filter((c) => c.required).map((c) => (
              <li key={c.key} className="flex items-center justify-between rounded-lg bg-black/30 px-3 py-2 text-sm">
                <span className="text-white/70">{c.label}</span><Badge tone={c.ok ? 'green' : 'red'}>{c.ok ? 'OK' : 'Missing'}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {a.guardian && (
        <Panel title="Guardian">
          <dl className="grid gap-4 sm:grid-cols-3">
            {scalarEntries(a.guardian).map(([k, v]) => <Info key={k} label={pretty(k)}>{String(v)}</Info>)}
          </dl>
        </Panel>
      )}

      <Panel title="Application">
        <dl className="grid gap-4 sm:grid-cols-2">
          {scalarEntries(a.data, ['notes']).map(([k, v]) => <Info key={k} label={pretty(k.replace(/([A-Z])/g, ' $1'))}>{String(v)}</Info>)}
          {Array.isArray(a.data?.languages) && <Info label="Languages">{a.data.languages.join(', ')}</Info>}
        </dl>
        {a.materials?.length > 0 && (
          <ul className="mt-4 space-y-1 text-sm">
            {a.materials.map((m) => <li key={m}>{/^https?:/.test(m) ? <a className="text-[#e10613] hover:underline" href={m} target="_blank" rel="noopener noreferrer">{m}</a> : m}</li>)}
          </ul>
        )}
      </Panel>

      <Panel title={`Documents (${a.documents?.length || 0})`}>
        {a.documents?.length ? (
          <ul className="divide-y divide-white/[0.06]">
            {a.documents.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="text-white/75">{pretty(d.kind)} <span className="text-white/35">• {d.mimeType} • {Math.max(1, Math.round(d.sizeBytes / 1024))} KB</span></span>
                <Button variant="ghost" onClick={() => openSigned(() => A.applications.documentUrl(id, d.id))}>Open</Button>
              </li>
            ))}
          </ul>
        ) : <Empty>No documents uploaded.</Empty>}
      </Panel>

      {history.length > 0 && (
        <Panel title="History">
          <ul className="space-y-2 text-sm">
            {history.slice().reverse().map((h, i) => (
              <li key={i} className="rounded-lg bg-black/30 p-3">
                <span className="text-white/80">{pretty(h.action || h.status || 'Update')}{h.status && h.action ? ` → ${pretty(h.status)}` : ''}</span>
                <span className={`${mono} ml-2 text-white/30`}>{fmtDate(h.at)}</span>
                {h.note && <p className="mt-1 text-white/55">{h.note}</p>}
              </li>
            ))}
          </ul>
        </Panel>
      )}

        {accepted && (
          <p className="rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-300">
            Accepted and published. <Link className="underline" to={`/admin/talent/roster?id=${accepted.id}`}>Open the talent profile</Link>.
          </p>
        )}

      <Panel title="Actions">
        <div className="flex flex-wrap gap-2">
          <Button busy={isBusy('review')} disabled={closed || a.status === 'DRAFT' || a.status === 'REVIEWING'}
            onClick={() => run('review', () => A.applications.review(id), 'Marked as reviewing', refresh)}>Start review</Button>
          <Button variant="ghost" disabled={closed} onClick={() => setDlg('materials')}>Request materials</Button>
          <Button variant="ghost" disabled={closed} onClick={() => setDlg('meeting')}>Schedule meeting</Button>
          <Button busy={isBusy('accept')} disabled={closed}
            onClick={async () => {
              if (!(await confirmDialog({ title: `Accept ${a.fullName}?`, message: 'This creates a talent profile and publishes it to the public roster.', confirmLabel: 'Accept' }))) return;
              run('accept', () => A.applications.accept(id), 'Application accepted and published', async (r) => {
                setAccepted(r.talent);
                await refresh();
              });
            }}>Accept</Button>
          <Button variant="danger" disabled={closed} onClick={() => setDlg('decline')}>Decline</Button>
          <Button variant="ghost" busy={isBusy('revoke')}
            onClick={async () => {
              if (!(await confirmDialog({ title: 'Revoke the applicant’s private link?', message: 'They will no longer be able to view or add documents.', confirmLabel: 'Revoke' }))) return;
              run('revoke', () => A.applications.revokeToken(id), 'Link revoked', refresh);
            }}>Revoke applicant link</Button>
        </div>
      </Panel>

      {dlg === 'materials' && (
        <Dialog title="Request more materials" onClose={() => setDlg('')}>
          <div className="space-y-3">
            <AField label="What do you need? One item per line"><textarea rows={4} className={inputCls} value={f.items} onChange={set('items')} /></AField>
            <AField label="Note to applicant"><textarea rows={2} className={inputCls} value={f.note} onChange={set('note')} /></AField>
            <Button busy={isBusy('materials')} onClick={() => {
              const items = f.items.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 30);
              if (!items.length) return;
              run('materials', () => A.applications.requestMaterials(id, items, f.note.trim() || undefined), 'Request sent', refresh);
            }}>Send request</Button>
          </div>
        </Dialog>
      )}
      {dlg === 'meeting' && (
        <Dialog title="Schedule a meeting" onClose={() => setDlg('')}>
          <div className="space-y-3">
            <AField label="Meeting link"><input type="url" className={inputCls} value={f.url} onChange={set('url')} placeholder="https://…" /></AField>
            <AField label="Starts"><input type="datetime-local" className={inputCls} value={f.startsAt} onChange={set('startsAt')} /></AField>
            <AField label="Provider"><input className={inputCls} value={f.provider} onChange={set('provider')} placeholder="Google Meet" /></AField>
            <AField label="Note"><input className={inputCls} value={f.note} onChange={set('note')} /></AField>
            <Button busy={isBusy('materials')} onClick={() => {
              const startsAt = toIso(f.startsAt);
              if (!f.url.trim() || !startsAt) return;
              run('meeting', () => A.applications.scheduleMeeting(id, { url: f.url.trim(), startsAt, provider: f.provider.trim() || undefined, note: f.note.trim() || undefined }), 'Meeting scheduled', refresh);
            }}>Send invite</Button>
          </div>
        </Dialog>
      )}
      {dlg === 'decline' && (
        <Dialog title={`Decline ${a.fullName}`} onClose={() => setDlg('')}>
          <div className="space-y-3">
            <AField label="Note shown in the decline email (optional)"><textarea rows={3} className={inputCls} value={f.note} onChange={set('note')} /></AField>
            <Button variant="danger" busy={isBusy('decline')} onClick={() => run('decline', () => A.applications.decline(id, f.note.trim() || undefined), 'Application declined', refresh)}>Decline application</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

export default function TalentApplications() {
  const [sp, setSp] = useSearchParams();
  const id = sp.get('id') || '';
  const [status, setStatus] = useState('');
  const [term, setTerm] = useState(() => sp.get('q') || '');
  const [page, setPage] = useState(1);
  const q = useDebounced(term);
  const list = useLoad(() => A.applications.list({ page, limit: 15, status, q }), [page, status, q]);
  const { isBusy, run } = useAction();
  const rows = list.data?.data || [];

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Talent management" title="Applications" desc="Review, screen and onboard people applying to join the roster.">
        <Button variant="ghost" busy={isBusy('revoke')}
          onClick={() => run(() => A.applications.dispatchPending(), null, (r) => alertDialog({ title: 'Dispatch complete', message: `Dispatched ${r.sent} of ${r.pending} pending applications.` }))}>
          Dispatch pending
        </Button>
      </PageHeader>

      <SplitView
        list={(
          <Panel>
            <input className={`${inputCls} mb-3`} placeholder="Search name, email or reference…" value={term}
              onChange={(e) => { setTerm(e.target.value); setPage(1); }} aria-label="Search applications" />
            <FilterPills options={STATUSES} value={status} onChange={(v) => { setStatus(v); setPage(1); }} />
            {list.error && <p className="mt-3 text-sm text-red-300">{list.error}</p>}
            <ul className="mt-4 divide-y divide-white/[0.06]">
              {rows.map((a) => (
                <li key={a.id}>
                  <button type="button" onClick={() => setSp({ id: a.id }, { replace: true })}
                    className={`w-full rounded-lg px-2 py-3 text-left transition-colors hover:bg-white/5 ${id === a.id ? 'bg-white/[0.07]' : ''}`}>
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-white">{a.fullName}</span>
                      <Badge tone={statusTone(a.status)}>{pretty(a.status)}</Badge>
                    </span>
                    <span className="mt-0.5 block text-xs text-white/45">{a.category} • {fmtDate(a.submittedAt || a.createdAt)}</span>
                  </button>
                </li>
              ))}
            </ul>
            {!list.loading && rows.length === 0 && <Empty>No applications match.</Empty>}
            <Pager meta={list.data?.meta} onPage={setPage} />
          </Panel>
        )}
        detail={id ? <Detail key={id} id={id} onChanged={list.reload} /> : <Panel><Empty>Select an application to review it.</Empty></Panel>}
      />
    </div>
  );
}