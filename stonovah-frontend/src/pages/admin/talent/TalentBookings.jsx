// /admin/talent/bookings-invoices — two tabs. API: hire-requests/bookings + hire-requests/invoices
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { Select } from '../ui2';
import { useLoad } from '../adminBits';
import { adminTalentApi as A } from '../../../api/adminTalent';
import { formatKobo, koboToInput, nairaToKobo, suggestedBookingKobo } from '../../../utils/talentMoney';
import { toIso } from '../../../utils/talentForms';
import { repairSettlementAvailable, repairSettlementNeeds, repairSettlementMessage } from '../../../utils/talentInvoiceRepair';
import {
  Panel, Button, Badge, Pager, Empty, FilterPills, Dialog, Info, AField, SplitView, TalentPicker, inputCls, mono,
  useDebounced, useAction, fmtDate, statusTone, pretty,
} from './talentKit';
import { confirmDialog } from '../../../components/ConfirmDialog';

const BOOKING_STATUSES = ['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'];

// ───────── bookings ─────────
function Bookings() {
  const [status, setStatus] = useState('');
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(term);
  const list = useLoad(() => A.bookings.list({ page, limit: 15, status }), [page, status]);
  const { isBusy, run } = useAction();
  const [dlg, setDlg] = useState(false);
  const [talent, setTalent] = useState(null);
  const [autoAmount, setAutoAmount] = useState(true);
  const [f, setF] = useState({ startsAt: '', endsAt: '', amount: '', hireRequestId: '' });
  const withSuggestedAmount = (next, picked = talent, force = false) => {
    if ((!autoAmount && !force) || !picked) return next;
    const suggested = suggestedBookingKobo(picked, next.startsAt, next.endsAt);
    return suggested === null ? next : { ...next, amount: koboToInput(suggested) };
  };
  const set = (k) => (e) => setF((p) => withSuggestedAmount({ ...p, [k]: e.target.value }));
  const setAmount = (e) => { setAutoAmount(false); setF((p) => ({ ...p, amount: e.target.value })); };
  const pickTalent = (t) => { setTalent(t); setAutoAmount(true); setF((p) => withSuggestedAmount(p, t, true)); };
  const resetForm = () => {
    setDlg(false); setTalent(null); setAutoAmount(true);
    setF({ startsAt: '', endsAt: '', amount: '', hireRequestId: '' });
  };
  const allRows = list.data?.data || [];
  const needle = q.trim().toLowerCase();
  const rows = needle ? allRows.filter((b) => [b.reference, b.id, b.hireRequestId, b.talentId].some((v) => String(v ?? '').toLowerCase().includes(needle))) : allRows;

  const create = () => {
    const startsAt = toIso(f.startsAt); const endsAt = toIso(f.endsAt);
    const amountKobo = f.amount ? nairaToKobo(f.amount) : undefined;
    const hasHireRequest = Boolean(f.hireRequestId.trim());
    if (!talent || !startsAt || !endsAt || new Date(endsAt) <= new Date(startsAt)) { toast.error('Choose a talent and a valid start and end.'); return; }
    if (f.amount && amountKobo === null) { toast.error('Enter the amount as a number.'); return; }
    if (amountKobo !== undefined && amountKobo !== null && amountKobo <= 0) { toast.error('Enter an amount greater than zero.'); return; }
    if (!hasHireRequest && amountKobo == null) { toast.error('Enter a booking amount.'); return; }
    run('create-booking', () => A.bookings.create({
      talentId: talent.id, startsAt, endsAt, status: 'CONFIRMED',
      ...(amountKobo != null ? { amountKobo } : {}),
      ...(hasHireRequest ? { hireRequestId: f.hireRequestId.trim() } : {}),
    }), 'Booking created', () => { resetForm(); list.reload(); });
  };

  const changeStatus = (b, next) => {
    const prev = list.data;
    list.setData((d) => ({ ...d, data: d.data.map((x) => (x.id === b.id ? { ...x, status: next } : x)) }));
    run(`status-${b.id}`, () => A.bookings.update(b.id, { status: next }), 'Booking updated').then((r) => { if (r === undefined) list.setData(() => prev); });
  };

  return (
    <Panel title="Bookings" aside={<Button onClick={() => setDlg(true)}>New booking</Button>}>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input className={`${inputCls} max-w-xs`} placeholder="Search reference…" value={term} onChange={(e) => { setTerm(e.target.value); setPage(1); }} aria-label="Search bookings" />
        <FilterPills options={[['', 'All'], ...BOOKING_STATUSES.map((s) => [s, pretty(s)])]} value={status} onChange={(v) => { setStatus(v); setPage(1); }} />
      </div>
      {list.error && <p className="mb-3 text-sm text-red-300">{list.error}</p>}
      {rows.length === 0 && !list.loading ? <Empty>{needle ? 'No bookings match this search.' : 'No bookings yet.'}</Empty> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className={`${mono} text-white/35`}><tr><th className="pb-2">Reference</th><th className="pb-2">Talent / client</th><th className="pb-2">Invoice / payment</th><th className="pb-2">Dates</th><th className="pb-2">Amount</th><th className="pb-2">Commission</th><th className="pb-2">Status</th></tr></thead>
            <tbody className="divide-y divide-white/[0.06]">
              {rows.map((b) => (
                <tr key={b.id}>
                  <td className="py-2 pr-3 font-mono text-xs text-white">
                    {b.reference}
                    {b.hireRequest?.ref ? <span className="mt-0.5 block font-sans text-[10px] text-white/35">{b.hireRequest.ref}</span> : null}
                  </td>
                  <td className="py-2 pr-3 text-white/65">
                    <span className="block text-white/80">{b.talent?.name || b.talentId}</span>
                    <span className="block text-[10px] text-white/35">{b.customer?.name || b.customer?.email || 'No customer linked'}</span>
                  </td>
                  <td className="py-2 pr-3 text-xs text-white/65">
                    {b.invoice ? (
                      <>
                        <span className="block font-mono text-white/80">{b.invoice.number}</span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-1">
                          <Badge tone={statusTone(b.invoice.status)}>{pretty(b.invoice.status)}</Badge>
                          {b.invoice.paymentMethod ? <span>{pretty(b.invoice.paymentMethod)}</span> : null}
                        </span>
                      </>
                    ) : 'No invoice linked'}
                  </td>
                  <td className="py-2 pr-3 text-white/65">{fmtDate(b.startsAt)} �?" {fmtDate(b.endsAt)}</td>
                  <td className="py-2 pr-3">{formatKobo(b.amountKobo, { currency: b.currency })}</td>
                  <td className="py-2 pr-3 text-white/65">{formatKobo(b.commissionKobo, { currency: b.currency })}</td>
                  <td className="py-2">
                    <Select className="max-w-[10rem]" value={b.status} disabled={isBusy(`status-${b.id}`)} ariaLabel={`Status for ${b.reference}`}
                      onChange={(v) => changeStatus(b, v)}
                      options={[...new Set([b.status, ...BOOKING_STATUSES])].map((s) => ({ value: s, label: pretty(s) }))} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager meta={list.data?.meta} onPage={setPage} />

      {dlg && (
        <Dialog title="New booking" onClose={resetForm}>
          <div className="space-y-3">
            <AField label="Talent">
              {talent ? <p className="flex items-center justify-between rounded-lg bg-black/30 px-3 py-2 text-sm text-white">{talent.name}<button type="button" className="text-xs text-white/50 hover:text-white" onClick={() => pickTalent(null)}>Change</button></p> : <TalentPicker onPick={pickTalent} />}
            </AField>
            <AField label="Starts"><input type="datetime-local" className={inputCls} value={f.startsAt} onChange={set('startsAt')} /></AField>
            <AField label="Ends"><input type="datetime-local" className={inputCls} value={f.endsAt} onChange={set('endsAt')} /></AField>
            <AField label="Amount (�,�)">
              <input inputMode="numeric" className={inputCls} value={f.amount} onChange={setAmount} placeholder="850,000" />
              {talent?.rates?.dayKobo ? (
                <span className="mt-1 block text-[10px] text-white/35">
                  Day rate {formatKobo(talent.rates.dayKobo, { currency: talent.rateCurrency || 'NGN' })}. Auto-filled from the selected dates; edit if needed.
                </span>
              ) : null}
            </AField>
            <AField label="Hire request ID (optional)"><input className={inputCls} value={f.hireRequestId} onChange={set('hireRequestId')} /></AField>
            <Button busy={isBusy('create-booking')} onClick={create}>Create booking</Button>
          </div>
        </Dialog>
      )}
    </Panel>
  );
}

// ───────── invoices ─────────
function InvoiceDetail({ id, onChanged }) {
  const q = useLoad(() => A.invoices.get(id), [id]);
  const { isBusy, run } = useAction();
  const [payLink, setPayLink] = useState('');
  const [repairOpen, setRepairOpen] = useState(false);
  const v = q.data?.id === id ? q.data : null;

  if (q.error) return <Panel><p className="text-sm text-red-300">{q.error}</p></Panel>;
  if (!v) return <Panel><p className="text-sm text-white/40">Loading�?</p></Panel>;
  const refresh = async () => { await q.reload(); onChanged(); };
  const c = v.currency || 'NGN';
  const paid = v.status === 'PAID';
  const repairable = repairSettlementAvailable(v);
  const repairNeeds = repairSettlementNeeds(v);
  const repair = () => run('repair-settlement', () => A.invoices.repairSettlement(id), 'Settlement repaired', refresh)
    .then((r) => { if (r !== undefined) setRepairOpen(false); });

  return (
    <div className="space-y-4">
      <Panel title={v.number} aside={<Badge tone={statusTone(v.status)}>{pretty(v.status)}</Badge>}>
        <dl className="grid gap-4 sm:grid-cols-3">
          <Info label="Client">{v.clientEmail}</Info>
          <Info label="Due">{fmtDate(v.dueAt)}</Info>
          <Info label="Paid">{fmtDate(v.paidAt)}</Info>
          <Info label="Payment method">{v.paymentMethod ? pretty(v.paymentMethod) : 'Not paid'}</Info>
          <Info label="Payment reference">{v.paymentReference || '-'}</Info>
          <Info label="Booking">{v.bookingId || 'Not linked'}</Info>
        </dl>
        <ul className="mt-4 divide-y divide-white/[0.06] text-sm">
          {(v.lineItems || []).map((l, i) => <li key={i} className="flex justify-between py-2"><span className="text-white/75">{l.description}</span><span>{formatKobo(l.amountKobo, { currency: c })}</span></li>)}
        </ul>
        <dl className="mt-3 grid gap-3 border-t border-white/[0.06] pt-3 sm:grid-cols-4">
          <Info label="Subtotal">{formatKobo(v.subtotalKobo, { currency: c })}</Info>
          <Info label="Commission">{formatKobo(v.commissionKobo, { currency: c })}</Info>
          <Info label="Fees">{formatKobo(v.feesKobo, { currency: c })}</Info>
          <Info label="Total">{formatKobo(v.totalKobo, { currency: c })}</Info>
        </dl>
      </Panel>
      <Panel title="Actions">
        <div className="flex flex-wrap gap-2">
          <Button busy={isBusy('send')} disabled={paid} onClick={() => run('send', () => A.invoices.send(id), 'Invoice emailed', refresh)}>{v.status === 'DRAFT' ? 'Send invoice' : 'Resend invoice'}</Button>
          <Button variant="ghost" busy={isBusy('remind')} disabled={paid || v.status === 'DRAFT'} onClick={() => run('remind', () => A.invoices.remind(id), 'Reminder sent', refresh)}>Send reminder</Button>
          <Button variant="ghost" busy={isBusy('pay-link')} disabled={paid} onClick={() => run('pay-link', () => A.invoices.pay(id), null, (r) => setPayLink(r.authorizationUrl))}>Get payment link</Button>
          <Button variant="danger" busy={isBusy('mark-paid')} disabled={paid}
            onClick={async () => { if (!(await confirmDialog({ title: `Mark ${v.number} as paid manually?`, message: 'Contact support if the reconciliation is wrong.', confirmLabel: 'Mark paid' }))) return; run(() => A.invoices.markPaid(id), 'Marked as paid', refresh); }}>Mark paid</Button>
          {repairable && (
            <Button variant="ghost" busy={isBusy('repair-settlement')} onClick={() => setRepairOpen(true)}>Repair settlement</Button>
          )}
        </div>
        {repairable && (
          <p className="mt-3 text-xs text-amber-200/80">
            This paid invoice is missing {repairNeeds.join(' and ')}. Repair the settlement to restore the missing records without charging the customer again.
          </p>
        )}
        {payLink && (
          <p className="mt-3 break-all rounded-lg bg-black/30 p-3 text-xs text-white/70">
            {payLink}{' '}
            <button type="button" className="ml-2 text-[#e10613] hover:underline" onClick={() => navigator.clipboard?.writeText(payLink).then(() => toast.success('Link copied'))}>Copy</button>
          </p>
        )}
      </Panel>
      {repairOpen && (
        <Dialog title="Repair settlement" onClose={() => setRepairOpen(false)}>
          <div className="space-y-4">
            <p className="text-sm text-white/70">{repairSettlementMessage(v)}</p>
            <p className="rounded-lg bg-amber-500/10 p-3 text-xs text-amber-200/80">
              The invoice stays marked paid. Existing payment details and booking confirmations are preserved.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" disabled={isBusy('repair-settlement')} onClick={() => setRepairOpen(false)}>Cancel</Button>
              <Button busy={isBusy('repair-settlement')} onClick={repair}>Repair settlement</Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function Invoices() {
  const [sp, setSp] = useSearchParams();
  const id = sp.get('invoice') || '';
  const [status, setStatus] = useState('');
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(term);
  const list = useLoad(() => A.invoices.list({ page, limit: 15, status, q }), [page, status, q]);
  const { isBusy, run } = useAction();
  const [dlg, setDlg] = useState(false);
  const [f, setF] = useState({ clientEmail: '', dueAt: '', hireRequestId: '' });
  const [lines, setLines] = useState([{ description: '', amount: '' }]);
  const rows = list.data?.data || [];
  const open = (v) => setSp({ tab: 'invoices', ...(v ? { invoice: v } : {}) }, { replace: true });

  const create = () => {
    const lineItems = lines.filter((l) => l.description.trim() || l.amount).map((l) => ({ description: l.description.trim(), amountKobo: nairaToKobo(l.amount) }));
    if (!f.clientEmail.trim() || lineItems.length === 0) { toast.error('Add a client email and at least one invoice line.'); return; }
    if (lineItems.some((l) => l.description.length < 2 || l.description.length > 300)) { toast.error('Each line description must be 2-300 characters.'); return; }
    if (lineItems.some((l) => l.amountKobo === null || l.amountKobo <= 0)) { toast.error('Each line needs an amount greater than zero.'); return; }
    run('create-invoice', () => A.invoices.create({
      clientEmail: f.clientEmail.trim(), lineItems,
      ...(toIso(f.dueAt) ? { dueAt: toIso(f.dueAt) } : {}),
      ...(f.hireRequestId.trim() ? { hireRequestId: f.hireRequestId.trim() } : {}),
    }), 'Invoice created', (r) => { setDlg(false); setLines([{ description: '', amount: '' }]); list.reload(); open(r.id); });
  };

  return (
    <SplitView
      list={(
        <Panel title="Invoices" aside={<Button onClick={() => setDlg(true)}>New invoice</Button>}>
          <input className={`${inputCls} mb-3`} placeholder="Search number or client…" value={term} onChange={(e) => { setTerm(e.target.value); setPage(1); }} aria-label="Search invoices" />
          <FilterPills options={[['', 'All'], ['DRAFT', 'Draft'], ['SENT', 'Sent'], ['PAID', 'Paid']]} value={status} onChange={(v) => { setStatus(v); setPage(1); }} />
          {list.error && <p className="mt-3 text-sm text-red-300">{list.error}</p>}
          <ul className="mt-4 divide-y divide-white/[0.06]">
            {rows.map((v) => (
              <li key={v.id}>
                <button type="button" onClick={() => open(v.id)} className={`w-full rounded-lg px-2 py-3 text-left hover:bg-white/5 ${id === v.id ? 'bg-white/[0.07]' : ''}`}>
                  <span className="flex items-center justify-between gap-2"><span className="font-mono text-xs text-white">{v.number}</span><Badge tone={statusTone(v.status)}>{pretty(v.status)}</Badge></span>
                  <span className="mt-0.5 block truncate text-xs text-white/45">{v.clientEmail} • {formatKobo(v.totalKobo, { currency: v.currency })}</span>
                </button>
              </li>
            ))}
          </ul>
          {!list.loading && rows.length === 0 && <Empty>No invoices yet.</Empty>}
          <Pager meta={list.data?.meta} onPage={setPage} />

          {dlg && (
            <Dialog title="New invoice" onClose={() => setDlg(false)}>
              <div className="space-y-3">
                <AField label="Client email"><input type="email" className={inputCls} value={f.clientEmail} onChange={(e) => setF((p) => ({ ...p, clientEmail: e.target.value }))} /></AField>
                {lines.map((l, i) => (
                  <div key={i} className="grid grid-cols-[1fr_9rem_auto] items-end gap-2">
                    <AField label={i === 0 ? 'Description' : ''}><input className={inputCls} minLength={2} maxLength={300} value={l.description} onChange={(e) => setLines((p) => p.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} /></AField>
                    <AField label={i === 0 ? 'Amount (₦)' : ''}><input inputMode="numeric" className={inputCls} value={l.amount} onChange={(e) => setLines((p) => p.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)))} /></AField>
                    {lines.length > 1 ? <button type="button" className="pb-2 text-xs text-red-400" onClick={() => setLines((p) => p.filter((_, j) => j !== i))}>Remove</button> : <span />}
                  </div>
                ))}
                {lines.length < 50 && <Button variant="ghost" onClick={() => setLines((p) => [...p, { description: '', amount: '' }])}>Add line</Button>}
                <AField label="Due date"><input type="datetime-local" className={inputCls} value={f.dueAt} onChange={(e) => setF((p) => ({ ...p, dueAt: e.target.value }))} /></AField>
                <AField label="Hire request ID (optional)"><input className={inputCls} value={f.hireRequestId} onChange={(e) => setF((p) => ({ ...p, hireRequestId: e.target.value }))} /></AField>
                <Button busy={isBusy('create-invoice')} onClick={create}>Create invoice</Button>
              </div>
            </Dialog>
          )}
        </Panel>
      )}
      detail={id ? <InvoiceDetail key={id} id={id} onChanged={list.reload} /> : <Panel><Empty>Select an invoice to inspect it.</Empty></Panel>}
    />
  );
}

export default function TalentBookings() {
  const [sp, setSp] = useSearchParams();
  const tab = sp.get('tab') === 'invoices' ? 'invoices' : 'bookings';
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Talent management" title="Bookings and invoices" desc="Confirmed engagements, what’s been invoiced and what’s been paid." />
      <FilterPills options={[['bookings', 'Bookings'], ['invoices', 'Invoices']]} value={tab} onChange={(v) => setSp({ tab: v }, { replace: true })} />
      {tab === 'bookings' ? <Bookings /> : <Invoices />}
    </div>
  );
}