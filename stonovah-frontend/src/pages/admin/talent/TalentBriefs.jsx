// /admin/talent/custom-shortlist — API: custom-briefs list/get/status/suggestions/send/convert/revoke-token/pdf
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { adminTalentApi as A } from '../../../api/adminTalent';
import { formatKobo, displayDayRate } from '../../../utils/talentMoney';
import { downloadFile } from '../../talent/publicKit';
import {
  Panel, Button, Badge, Pager, Empty, FilterPills, Dialog, Info, AField, SplitView, inputCls, mono,
  useDebounced, useAction, fmtDate, statusTone, pretty,
} from './talentKit';
import { confirmDialog } from '../../../components/ConfirmDialog';

const STATUSES = [['', 'All'], ['DRAFT', 'New'], ['SENT', 'Sent'], ['CONVERTED', 'Converted'], ['DECLINED', 'Declined']];
const BASE = '/api/admin/talent-management/custom-briefs';

function Detail({ id, onChanged }) {
  const navigate = useNavigate();
  const q = useLoad(() => A.briefs.get(id), [id]);
  const { isBusy, run } = useAction();
  const [picked, setPicked] = useState([]);       // talentIds chosen for conversion (max 8)
  const [days, setDays] = useState(1);
  const [dlg, setDlg] = useState('');
  const [note, setNote] = useState('');
  const b = q.data?.id === id ? q.data : null;

  if (q.error) return <Panel><p className="text-sm text-red-300">{q.error}</p></Panel>;
  if (!b) return <Panel><p className="text-sm text-white/40">Loading…</p></Panel>;

  const refresh = async () => { await q.reload(); onChanged(); setDlg(''); };
  const suggestions = (b.suggestions || []).filter((s) => s?.talent);
  const closed = b.status === 'CONVERTED' || b.status === 'DECLINED';
  const toggle = (tid) => setPicked((p) => (p.includes(tid) ? p.filter((x) => x !== tid) : p.length < 8 ? [...p, tid] : (toast.error('Pick at most 8 talent.'), p)));
  const notes = Array.isArray(b.notes) ? b.notes : [];

  return (
    <div className="space-y-4">
      <Panel title={b.title} aside={<span className="flex items-center gap-2"><Badge tone={statusTone(b.status)}>{pretty(b.status)}</Badge><span className={`${mono} text-white/30`}>{b.ref}</span></span>}>
        <p className="whitespace-pre-line text-sm leading-relaxed text-white/70">{b.description}</p>
        <dl className="mt-5 grid gap-4 sm:grid-cols-3">
          <Info label="Client">{b.clientName}</Info>
          <Info label="Email">{b.clientEmail}</Info>
          <Info label="Discipline">{b.category}</Info>
          <Info label="Budget">{b.budgetMinKobo || b.budgetMaxKobo ? `${formatKobo(b.budgetMinKobo)} – ${formatKobo(b.budgetMaxKobo)}` : '—'}</Info>
          <Info label="Location">{b.scope?.location}</Info>
          <Info label="Received">{fmtDate(b.createdAt)}</Info>
        </dl>
        {(b.references || []).length > 0 && (
          <ul className="mt-4 space-y-1 text-sm">
            {b.references.map((r, i) => <li key={i}><a className="text-[#e10613] hover:underline" href={r.url} target="_blank" rel="noopener noreferrer">{r.label || r.url}</a></li>)}
          </ul>
        )}
        {b.convertedHireRequestId && (
          <p className="mt-4 text-sm"><button type="button" className="text-[#e10613] underline" onClick={() => navigate(`/admin/talent/hire-requests?id=${b.convertedHireRequestId}`)}>Open the hire request created from this brief</button></p>
        )}
      </Panel>

      <Panel title={`Suggested talent (${suggestions.length})`}
        aside={<Button variant="ghost" busy={isBusy('revoke')} disabled={closed} onClick={() => run(() => A.briefs.suggest(id), 'Suggestions generated', refresh)}>{suggestions.length ? 'Regenerate' : 'Generate suggestions'}</Button>}>
        {suggestions.length === 0 ? <Empty>No suggestions yet. Generate matches from the active roster.</Empty> : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {suggestions.map((s) => (
              <li key={s.talentId} className={`rounded-lg border p-3 ${picked.includes(s.talentId) ? 'border-[#e10613] bg-[#e10613]/5' : 'border-white/10 bg-black/30'}`}>
                <label className="flex cursor-pointer items-start gap-3">
                  <input type="checkbox" className="mt-1 h-4 w-4 accent-[#e10613]" disabled={closed} checked={picked.includes(s.talentId)} onChange={() => toggle(s.talentId)} />
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-white">{s.talent.stageName || s.talent.name}</span>
                    <span className="block text-xs text-white/45">{[s.talent.category, s.talent.location].filter(Boolean).join(' • ')}</span>
                    <span className="mt-1 block text-xs text-white/60">Match {s.score}% • {displayDayRate(s.talent, 'Rate on request')}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
        {suggestions.length > 0 && !closed && (
          <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-white/[0.06] pt-4">
            <AField label="Days each"><input type="number" min="1" max="60" className={`${inputCls} w-24`} value={days} onChange={(e) => setDays(e.target.value)} /></AField>
            <Button busy={isBusy('assign')} disabled={picked.length === 0}
              onClick={async () => {
                if (!(await confirmDialog({ title: `Convert this brief into a hire request for ${picked.length} talent?`, message: 'A new hire request is created from this shortlist.', confirmLabel: 'Convert' }))) return;
                run(() => A.briefs.convert(id, { items: picked.map((talentId) => ({ talentId, days: Math.max(1, Number(days) || 1), sessions: 1 })) }), 'Converted to a hire request', (r) => navigate(`/admin/talent/hire-requests?id=${r.hireRequestId}`));
              }}>
              Convert {picked.length || ''} to hire request
            </Button>
          </div>
        )}
      </Panel>

      {notes.length > 0 && (
        <Panel title="History">
          <ul className="space-y-2 text-sm">
            {notes.slice().reverse().map((n, i) => (
              <li key={i} className="rounded-lg bg-black/30 p-3">
                <span className="text-white/80">{pretty(n.type || 'Note')}{n.to ? ` → ${pretty(n.to)}` : ''}</span>
                <span className={`${mono} ml-2 text-white/30`}>{fmtDate(n.at)}</span>
                {n.note && <p className="mt-1 text-white/55">{n.note}</p>}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title="Actions">
        <div className="flex flex-wrap gap-2">
          <Button busy={isBusy('status-REVIEWING')} disabled={closed}
            onClick={async () => { if (!(await confirmDialog({ title: `Email the private brief link to ${b.clientEmail}?`, message: 'The client receives a private link to review the shortlist.', confirmLabel: b.status === 'SENT' ? 'Resend' : 'Send' }))) return; run(() => A.briefs.send(id), 'Sent to client', refresh); }}>
            {b.status === 'SENT' ? 'Resend to client' : 'Send to client'}
          </Button>
          <Button variant="ghost" busy={isBusy('pdf')} onClick={() => run('pdf', () => downloadFile(`${BASE}/${id}/pdf`, `brief-${b.ref}.pdf`))}>Download PDF</Button>
          <Button variant="danger" disabled={closed} onClick={() => setDlg('decline')}>Decline</Button>
          <Button variant="ghost" busy={isBusy('action')}
            onClick={async () => { if (!(await confirmDialog({ title: 'Revoke the client’s private link?', message: 'They will no longer be able to view the shortlist.', confirmLabel: 'Revoke' }))) return; run('revoke', () => A.briefs.revokeToken(id), 'Link revoked', refresh); }}>Revoke client link</Button>
        </div>
      </Panel>

      {dlg === 'decline' && (
        <Dialog title="Decline this brief" onClose={() => setDlg('')}>
          <div className="space-y-3">
            <AField label="Internal note (optional)"><textarea rows={3} className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} /></AField>
            <Button variant="danger" busy={isBusy('decline')} onClick={() => run('decline', () => A.briefs.setStatus(id, { status: 'DECLINED', note: note.trim() || undefined }), 'Brief declined', refresh)}>Decline brief</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

export default function TalentBriefs() {
  const [sp, setSp] = useSearchParams();
  const id = sp.get('id') || '';
  const [status, setStatus] = useState('');
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(term);
  const list = useLoad(() => A.briefs.list({ page, limit: 15, status, q }), [page, status, q]);
  const rows = list.data?.data || [];

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Talent management" title="Custom shortlists" desc="“Can’t find who you need” briefs. Match talent, send a shortlist and convert it into a booking." />
      <SplitView
        list={(
          <Panel>
            <input className={`${inputCls} mb-3`} placeholder="Search title, client or reference…" value={term}
              onChange={(e) => { setTerm(e.target.value); setPage(1); }} aria-label="Search briefs" />
            <FilterPills options={STATUSES} value={status} onChange={(v) => { setStatus(v); setPage(1); }} />
            {list.error && <p className="mt-3 text-sm text-red-300">{list.error}</p>}
            <ul className="mt-4 divide-y divide-white/[0.06]">
              {rows.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => setSp({ id: r.id }, { replace: true })}
                    className={`w-full rounded-lg px-2 py-3 text-left hover:bg-white/5 ${id === r.id ? 'bg-white/[0.07]' : ''}`}>
                    <span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-bold text-white">{r.title}</span><Badge tone={statusTone(r.status)}>{pretty(r.status)}</Badge></span>
                    <span className="mt-0.5 block truncate text-xs text-white/45">{r.clientName || r.clientEmail} • {r.category || 'Any discipline'}</span>
                  </button>
                </li>
              ))}
            </ul>
            {!list.loading && rows.length === 0 && <Empty>No briefs match.</Empty>}
            <Pager meta={list.data?.meta} onPage={setPage} />
          </Panel>
        )}
        detail={id ? <Detail key={id} id={id} onChanged={list.reload} /> : <Panel><Empty>Select a brief to work on it.</Empty></Panel>}
      />
    </div>
  );
}