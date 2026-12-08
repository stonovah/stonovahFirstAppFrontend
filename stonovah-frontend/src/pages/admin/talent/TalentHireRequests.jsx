// /admin/talent/hire-requests — API: hire-requests list/get/status/availability-confirm/schedule/invoice/revoke-token/pdf
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PageHeader } from '../ui';
import { Select } from '../ui2';
import { useLoad } from '../adminBits';
import { adminTalentApi as A } from '../../../api/adminTalent';
import { formatKobo } from '../../../utils/talentMoney';
import { toIso } from '../../../utils/talentForms';
import { downloadFile } from '../../talent/publicKit';
import {
  Panel, Button, Badge, Pager, Empty, FilterPills, Dialog, Info, AField, SplitView, inputCls, mono,
  useDebounced, useAction, fmtDate, statusTone, pretty,
} from './talentKit';
import { confirmDialog } from '../../../components/ConfirmDialog';

const FALLBACK_STATUSES = ['REQUESTED', 'AVAILABILITY_CONFIRMED', 'SCHEDULED'];
const BASE = '/api/admin/talent-management/hire-requests';

function Detail({ id, statuses, onChanged }) {
  const q = useLoad(() => A.hire.get(id), [id]);
  const { isBusy, run } = useAction();
  const [dlg, setDlg] = useState('');
  const [f, setF] = useState({ dateIdx: 0, note: '', url: '', startsAt: '', provider: '', status: '' });
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const h = q.data?.id === id ? q.data : null;

  if (q.error) return <Panel><p className="text-sm text-red-300">{q.error}</p></Panel>;
  if (!h) return <Panel><p className="text-sm text-white/40">Loading…</p></Panel>;

  const refresh = async () => { await q.reload(); onChanged(); setDlg(''); };
  const c = h.totals?.currency || h.currency || 'NGN';
  const history = Array.isArray(h.history) ? h.history : [];

  return (
    <div className="space-y-4">
      <Panel title={h.title || h.ref}
        aside={<span className="flex items-center gap-2"><Badge tone={statusTone(h.status)}>{pretty(h.status)}</Badge><span className={`${mono} text-white/30`}>{h.ref}</span></span>}>
        <dl className="grid gap-4 sm:grid-cols-3">
          <Info label="Client">{h.clientName}</Info>
          <Info label="Email">{h.clientEmail}</Info>
          <Info label="Received">{fmtDate(h.createdAt)}</Info>
          <Info label="Respond by">{fmtDate(h.slaDueAt)}</Info>
          <Info label="Client link">{h.tokenStatus ? pretty(h.tokenStatus) : '—'}</Info>
          <Info label="Total estimate">{formatKobo(h.totals?.totalKobo, { currency: c })}</Info>
        </dl>
      </Panel>

      <Panel title="Dates">
        <ul className="space-y-1 text-sm text-white/75">
          {(h.dates || []).map((d, i) => <li key={i}>{d.label ? `${d.label}: ` : ''}{fmtDate(d.startsAt)} – {fmtDate(d.endsAt)}</li>)}
        </ul>
        {h.details && Object.keys(h.details).length > 0 && (
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            {Object.entries(h.details).map(([k, v]) => <Info key={k} label={pretty(k)}>{String(v)}</Info>)}
          </dl>
        )}
      </Panel>

      <Panel title="Talent and costs">
        {(h.items || []).length === 0 ? <Empty>No line items recorded.</Empty> : (
          <ul className="divide-y divide-white/[0.06] text-sm">
            {h.items.map((i, n) => (
              <li key={`${i.talentId}-${n}`} className="flex justify-between gap-3 py-2">
                <span className="text-white/75">{i.role || i.talentId} <span className="text-white/35">• {i.days ?? 1} day(s), {i.sessions ?? 1} session(s)</span></span>
                <span>{formatKobo(i.totalKobo, { currency: c })}</span>
              </li>
            ))}
          </ul>
        )}
        <dl className="mt-3 grid gap-3 border-t border-white/[0.06] pt-3 sm:grid-cols-4">
          <Info label="Subtotal">{formatKobo(h.totals?.subtotalKobo, { currency: c })}</Info>
          <Info label="Commission">{formatKobo(h.totals?.commissionKobo, { currency: c })}</Info>
          <Info label="Fees">{formatKobo(h.totals?.feesKobo, { currency: c })}</Info>
          <Info label="Total">{formatKobo(h.totals?.totalKobo, { currency: c })}</Info>
        </dl>
      </Panel>

      {((h.bookings || []).length > 0 || (h.invoices || []).length > 0) && (
        <Panel title="Linked records">
          <ul className="space-y-1 text-sm text-white/75">
            {(h.bookings || []).map((b) => <li key={b.id}>Booking {b.reference} <Badge tone={statusTone(b.status)}>{pretty(b.status)}</Badge></li>)}
            {(h.invoices || []).map((v) => <li key={v.id}>Invoice {v.number} <Badge tone={statusTone(v.status)}>{pretty(v.status)}</Badge> • {formatKobo(v.totalKobo, { currency: c })}</li>)}
          </ul>
          <Link to="/admin/talent/bookings-invoices" className="mt-3 inline-block text-xs font-bold uppercase tracking-wider text-[#e10613]">Open bookings and invoices</Link>
        </Panel>
      )}

      {history.length > 0 && (
        <Panel title="History">
          <ul className="space-y-2 text-sm">
            {history.slice().reverse().map((x, i) => (
              <li key={i} className="rounded-lg bg-black/30 p-3">
                <span className="text-white/80">{pretty(x.action || 'Update')}{x.status ? ` → ${pretty(x.status)}` : ''}</span>
                <span className={`${mono} ml-2 text-white/30`}>{fmtDate(x.at)}</span>
                {x.note && <p className="mt-1 text-white/55">{x.note}</p>}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title="Actions">
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setDlg('availability')}>Confirm availability</Button>
          <Button variant="ghost" onClick={() => setDlg('schedule')}>Schedule call</Button>
          <Button variant="ghost" onClick={() => { setF((p) => ({ ...p, status: h.status })); setDlg('status'); }}>Change status</Button>
          <Button variant="ghost" busy={isBusy('invoice')} onClick={() => run('invoice', () => A.hire.invoiceFrom(id), 'Invoice created', refresh)}>Create invoice</Button>
          <Button variant="ghost" busy={isBusy('pdf')} onClick={() => run('pdf', () => downloadFile(`${BASE}/${id}/pdf`, `hire-${h.ref}.pdf`))}>Download PDF</Button>
          <Button variant="danger" busy={isBusy('revoke')}
            onClick={async () => { if (!(await confirmDialog({ title: 'Revoke the client’s private link?', message: 'They will no longer be able to view the hire request.', confirmLabel: 'Revoke' }))) return; run('revoke', () => A.hire.revokeToken(id), 'Link revoked', refresh); }}>Revoke client link</Button>
        </div>
      </Panel>

      {dlg === 'availability' && (
        <Dialog title="Confirm availability" onClose={() => setDlg('')}>
          <div className="space-y-3">
            <AField label="Which date block is confirmed?">
              <Select value={String(f.dateIdx)} onChange={(v) => setF((p) => ({ ...p, dateIdx: Number(v) }))}
                options={(h.dates || []).map((d, i) => ({ value: String(i), label: `${d.label ? `${d.label}: ` : ''}${fmtDate(d.startsAt)} – ${fmtDate(d.endsAt)}` }))} />
            </AField>
            <AField label="Note"><input className={inputCls} value={f.note} onChange={set('note')} placeholder="Confirmed with talent manager" /></AField>
            <Button busy={isBusy('schedule')} onClick={() => {
              const d = (h.dates || [])[Number(f.dateIdx)];
              if (!d) return;
              run('availability', () => A.hire.confirmAvailability(id, { startsAt: d.startsAt, endsAt: d.endsAt, note: f.note.trim() || undefined }), 'Availability confirmed', refresh);
            }}>Confirm</Button>
          </div>
        </Dialog>
      )}
      {dlg === 'schedule' && (
        <Dialog title="Schedule a call" onClose={() => setDlg('')}>
          <div className="space-y-3">
            <AField label="Call link"><input type="url" className={inputCls} value={f.url} onChange={set('url')} placeholder="https://calendly.com/…" /></AField>
            <AField label="Starts"><input type="datetime-local" className={inputCls} value={f.startsAt} onChange={set('startsAt')} /></AField>
            <AField label="Provider"><input className={inputCls} value={f.provider} onChange={set('provider')} /></AField>
            <AField label="Note"><input className={inputCls} value={f.note} onChange={set('note')} /></AField>
            <Button busy={isBusy('schedule')} onClick={() => {
              const startsAt = toIso(f.startsAt);
              if (!f.url.trim() || !startsAt) return;
              run('schedule', () => A.hire.schedule(id, { url: f.url.trim(), startsAt, provider: f.provider.trim() || undefined, note: f.note.trim() || undefined }), 'Call scheduled', refresh);
            }}>Schedule</Button>
          </div>
        </Dialog>
      )}
      {dlg === 'status' && (
        <Dialog title="Change status" onClose={() => setDlg('')}>
          <div className="space-y-3">
            <AField label="Status">
              <Select value={f.status} onChange={(v) => setF((p) => ({ ...p, status: v }))}
                options={statuses.map((s) => ({ value: s, label: pretty(s) }))} />
            </AField>
            <AField label="Note"><input className={inputCls} value={f.note} onChange={set('note')} /></AField>
            <Button busy={isBusy('status')} onClick={() => run('status', () => A.hire.setStatus(id, { status: f.status, note: f.note.trim() || undefined }), 'Status updated', refresh)}>Save status</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

export default function TalentHireRequests() {
  const [sp, setSp] = useSearchParams();
  const id = sp.get('id') || '';
  const [status, setStatus] = useState('');
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(term);
  const wf = useLoad(() => A.settings.section('workflow'), []);
  const statuses = wf.data?.settings?.statuses?.length ? wf.data.settings.statuses : FALLBACK_STATUSES;
  const list = useLoad(() => A.hire.list({ page, limit: 15, status, q }), [page, status, q]);
  const rows = list.data?.data || [];

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Talent management" title="Hire requests" desc="Check availability, schedule calls and turn requests into invoices." />
      <SplitView
        list={(
          <Panel>
            <input className={`${inputCls} mb-3`} placeholder="Search client, title or reference…" value={term}
              onChange={(e) => { setTerm(e.target.value); setPage(1); }} aria-label="Search hire requests" />
            <FilterPills options={[['', 'All'], ...statuses.map((s) => [s, pretty(s)])]} value={status} onChange={(v) => { setStatus(v); setPage(1); }} />
            {list.error && <p className="mt-3 text-sm text-red-300">{list.error}</p>}
            <ul className="mt-4 divide-y divide-white/[0.06]">
              {rows.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => setSp({ id: r.id }, { replace: true })}
                    className={`w-full rounded-lg px-2 py-3 text-left transition-colors hover:bg-white/5 ${id === r.id ? 'bg-white/[0.07]' : ''}`}>
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-white">{r.title || r.ref}</span>
                      <Badge tone={statusTone(r.status)}>{pretty(r.status)}</Badge>
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-white/45">{r.clientName || r.clientEmail} • {formatKobo(r.totals?.totalKobo)}</span>
                  </button>
                </li>
              ))}
            </ul>
            {!list.loading && rows.length === 0 && <Empty>No hire requests match.</Empty>}
            <Pager meta={list.data?.meta} onPage={setPage} />
          </Panel>
        )}
        detail={id ? <Detail key={id} id={id} statuses={statuses} onChanged={list.reload} /> : <Panel><Empty>Select a request to see its details.</Empty></Panel>}
      />
    </div>
  );
}