import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiDownload, FiSearch } from 'react-icons/fi';
import { Card, Pill, Btn, PageHeader, Modal } from '../ui';
import { Pagination, inputCls, Select, FormField } from '../ui2';
import { useLoad, ErrorLine } from '../adminBits';
import { fmtDate, useDebounced } from '../adminLive';
import { apiErrorMessage } from '../../../api/apiClient';
import { downloadBlob } from '../../../api/pubHttp';
import { adminPublishingApi as A } from '../../../api/adminPublishing';
import { usePubAccess } from './usePubAccess';
import { mono, ngn, pct, PAYOUT_STATUS, SELLER_STATUS, KYC_STATUS } from './pubAdmin';
import { Tag, Stat } from './pubAdminBits';
import { Sec, NoteModal } from './pubAdminKit';

function DisburseModal({ p, onClose, onDone }) {
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { await A.payouts.disburse(p.id, ref.trim()); toast.success('Marked as paid. The seller has been told.'); onDone(); }
    catch (e) { toast.error(apiErrorMessage(e)); setBusy(false); }
  };
  return (
    <Modal open onClose={() => !busy && onClose()} width="max-w-lg">
      <div className="space-y-4 p-6">
        <div className="pr-10"><h2 className="text-xl font-black">Mark {p.reference} as paid</h2>
          <p className="mt-2 text-xs leading-relaxed text-white/60">This <b>records</b> a payment. It does not send any money. Transfer <b className="text-white">{ngn(p.netKobo, true)}</b> from your bank to <b className="text-white">{p.seller?.name}</b>{p.bankName && <> ({p.bankName} ····{p.bankLast4})</>} first, then enter the bank’s reference below.</p></div>
        <FormField label="Bank transfer reference" required hint="At least 6 characters. Each reference can only be used once."><input className={`${inputCls} font-mono`} maxLength={80} value={ref} onChange={(e) => setRef(e.target.value)} /></FormField>
        <div className="flex gap-2"><Btn variant="soft" disabled={busy} onClick={onClose}>Cancel</Btn><Btn disabled={busy || ref.trim().length < 6} onClick={go}>{busy ? 'Saving…' : 'Record payment'}</Btn></div>
      </div>
    </Modal>
  );
}

/* ───────── statements ───────── */
function Statements({ can, names, owed, reloadAll }) {
  const sum = useLoad(() => A.payouts.summary());
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [dlg, setDlg] = useState(null);
  const [busy, setBusy] = useState('');
  const [result, setResult] = useState(null);
  const search = useDebounced(q.trim());
  const list = useLoad(() => A.payouts.list({ status, search, page, limit: 15 }), [status, search, page]);
  const rows = list.data?.data ?? [];
  const meta = list.data?.meta ?? { total: 0, pages: 1 };
  const counts = list.data?.counts ?? {};
  const s = sum.data;
  const done = () => { setDlg(null); list.reload(); sum.reload(); reloadAll(); };
  const pdf = async (p) => { setBusy(p.id); try { await downloadBlob(A.payouts.receipt(p.id), `publishing-statement-${p.reference}.pdf`); } catch (e) { toast.error(apiErrorMessage(e)); } setBusy(''); };
  const exportCsv = async () => { setBusy('csv'); try { await downloadBlob(A.payouts.exportCsv({ status }), 'publishing-payouts.csv'); } catch (e) { toast.error(apiErrorMessage(e)); } setBusy(''); };
  const generate = async () => {
    setBusy('gen');
    try { const r = await A.payouts.generate(); setResult(r); done(); }
    catch (e) { toast.error(apiErrorMessage(e)); }
    setBusy('');
  };

  return (
    <div className="space-y-5">
      {s && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Owed to sellers now" value={ngn(s.owedNowKobo, true)} sub={`${s.counts.unsettledOrders} sale${s.counts.unsettledOrders === 1 ? '' : 's'} not in a statement${s.unrecoveredClawbacksKobo ? ` · ${ngn(s.unrecoveredClawbacksKobo, true)} refund deductions` : ''}`} />
          <Stat label="Statements waiting" value={ngn(s.pendingStatementsKobo, true)} sub={`${s.counts.PENDING} pending · ${s.counts.ON_HOLD} on hold`} />
          <Stat label="Paid to sellers" value={ngn(s.paidStatementsKobo, true)} sub={`${s.counts.PAID} statement${s.counts.PAID === 1 ? '' : 's'}`} />
          <Stat label="Stonovah commission earned" value={ngn(s.commissionOwedKobo, true)} sub={`Minimum payout ${ngn(s.minPayoutKobo, true)}`} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Btn disabled={!can.finance || !!busy} onClick={generate}>{busy === 'gen' ? 'Generating…' : 'Generate statements'}</Btn>
        <Btn variant="soft" disabled={!!busy} onClick={exportCsv}><FiDownload /> Export CSV</Btn>
        {!can.finance && <span className="text-[10px] text-white/35">Generating and paying statements needs finance access.</span>}
      </div>
      <p className="text-[11px] leading-relaxed text-white/40">Generating creates one statement for every eligible seller (active, verified bank account, balance at or above the minimum, no statement already open). It never sends money. Pay by bank transfer, then press “Mark paid” and enter the reference.</p>

      <div className="flex flex-wrap gap-2">
        {[['', 'All', Object.values(PAYOUT_STATUS).length ? Object.keys(PAYOUT_STATUS).reduce((n, k) => n + (counts[k] ?? 0), 0) : 0], ...Object.entries(PAYOUT_STATUS).map(([k, v]) => [k, v.label, counts[k] ?? 0])].map(([k, l, n]) => (
          <button key={k || 'all'} type="button" onClick={() => { setStatus(k); setPage(1); }} className={`cursor-pointer rounded-md px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider ${status === k ? 'bg-red-600 text-white' : 'bg-white/[0.05] text-white/60 hover:text-white'}`}>{l} ({n})</button>
        ))}
      </div>
      <Card className="p-3"><div className="relative"><FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" /><input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search statement, bank reference, seller…" className={`${inputCls} pl-9`} /></div></Card>
      <ErrorLine>{list.error || sum.error}</ErrorLine>

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[920px] text-left text-xs">
          <thead><tr className={`${mono} border-b border-white/10 text-[9px] text-white/40`}>{['Statement', 'Seller', 'Period', 'Sales', 'Net payout', 'Status', ''].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className="border-b border-white/5 align-top">
                <td className="p-3"><b className="font-mono">{p.reference}</b><span className="mt-1 block text-[10px] text-white/40">{fmtDate(p.createdAt, false)}</span></td>
                <td className="p-3"><Link to={`/admin/publishing/sellers/${p.sellerId}`} className="font-bold hover:text-red-400">{p.seller?.name ?? 'Seller'}</Link>{p.bankName && <span className="block text-white/45">{p.bankName} ····{p.bankLast4}</span>}</td>
                <td className="p-3 text-white/60">{fmtDate(p.periodStart, false)} – {fmtDate(p.periodEnd, false)}</td>
                <td className="p-3">{p.orderCount}{p.clawbackKobo > 0 && <span className="block text-[10px] text-amber-300">− {ngn(p.clawbackKobo, true)} refunds</span>}</td>
                <td className="p-3 font-bold">{ngn(p.netKobo, true)}</td>
                <td className="p-3"><Tag map={PAYOUT_STATUS} value={p.status} />{p.status === 'PAID' && <span className="mt-1 block font-mono text-[10px] text-white/45">{p.bankReference} · {fmtDate(p.paidAt, false)}</span>}{p.status === 'ON_HOLD' && p.holdNote && <span className="mt-1 block text-[10px] text-red-300">{p.holdNote}</span>}</td>
                <td className="p-3"><div className="flex flex-wrap justify-end gap-1.5">
                  <Btn variant="soft" className="px-2.5 py-1.5" disabled={busy === p.id} onClick={() => pdf(p)}>PDF</Btn>
                  {p.status === 'PENDING' && <><Btn className="px-2.5 py-1.5" disabled={!can.finance} onClick={() => setDlg({ t: 'pay', p })}>Mark paid</Btn><Btn variant="soft" className="px-2.5 py-1.5" disabled={!can.finance} onClick={() => setDlg({ t: 'hold', p })}>Hold</Btn></>}
                  {p.status === 'ON_HOLD' && <Btn variant="soft" className="px-2.5 py-1.5" disabled={!can.finance} onClick={() => setDlg({ t: 'release', p })}>Release</Btn>}
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.loading && !list.data && <p className="p-6 font-mono text-xs font-bold">LOADING…</p>}
        {list.data && !rows.length && <p className="p-10 text-center text-sm text-white/40">No statements here yet.</p>}
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-white/50"><span>Showing {rows.length} of {meta.total}</span>{meta.pages > 1 && <Pagination page={page} pages={meta.pages} onPage={setPage} />}</div>

      {dlg?.t === 'pay' && <DisburseModal p={dlg.p} onClose={() => setDlg(null)} onDone={done} />}
      {dlg?.t === 'hold' && <NoteModal title={`Put ${dlg.p.reference} on hold?`} label="Reason (the seller sees this)" min={5} max={300} confirmLabel="Put on hold" onClose={() => setDlg(null)} onConfirm={async (n) => { try { await A.payouts.hold(dlg.p.id, n); toast.success('Statement on hold'); done(); } catch (e) { toast.error(apiErrorMessage(e)); } }}><p>The seller is notified. No new statement is created for them while this one is open.</p></NoteModal>}
      {dlg?.t === 'release' && <NoteModal title={`Release ${dlg.p.reference}?`} confirmLabel="Release" onClose={() => setDlg(null)} onConfirm={async () => { try { await A.payouts.release(dlg.p.id); toast.success('Statement released'); done(); } catch (e) { toast.error(apiErrorMessage(e)); } }}><p>It goes back to “Waiting to be paid”, and the seller is notified.</p></NoteModal>}
      {result && (
        <Modal open onClose={() => setResult(null)} width="max-w-lg">
          <div className="space-y-4 p-6">
            <h2 className="pr-10 text-xl font-black">{result.generated ? `${result.generated} statement${result.generated === 1 ? '' : 's'} created` : 'No statements created'}</h2>
            {result.skipped?.length > 0 && <div><p className={`${mono} mb-2 text-white/45`}>Skipped ({result.skipped.length})</p><div className="max-h-64 space-y-1 overflow-y-auto">{result.skipped.map((x) => <p key={x.sellerId} className="rounded bg-neutral-900 p-2 text-xs"><b>{names.get(x.sellerId) ?? 'Seller'}</b><span className="text-white/55"> · {x.reason}</span></p>)}</div></div>}
            <p className="text-[11px] text-white/40">Created statements are now “Waiting to be paid”, and each seller has been notified.</p>
            <Btn variant="soft" onClick={() => setResult(null)}>Close</Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ───────── owed now ───────── */
function Owed({ owed }) {
  const rows = owed.data ?? [];
  return (
    <div className="space-y-4">
      <p className="text-xs text-white/50">What each seller is owed from sales that are not yet in a statement, less any refunds to deduct. Sellers with a blocker, an open statement or a balance under the minimum are skipped when you generate.</p>
      <ErrorLine>{owed.error}</ErrorLine>
      {owed.data && !rows.length && <Card className="p-10 text-center text-sm text-white/40">No seller is owed anything right now.</Card>}
      {rows.length > 0 && (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-xs">
            <thead><tr className={`${mono} border-b border-white/10 text-[9px] text-white/40`}>{['Seller', 'Sales', 'Seller share', 'Refund deductions', 'Net owed', 'Ready?'].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.sellerId} className="border-b border-white/5 align-top">
                <td className="p-3"><Link to={`/admin/publishing/sellers/${r.sellerId}`} className="font-bold hover:text-red-400">{r.seller.name}</Link><span className="mt-1 flex gap-1"><Tag map={SELLER_STATUS} value={r.seller.status} /><Tag map={KYC_STATUS} value={r.seller.kycStatus} /></span></td>
                <td className="p-3">{r.orderCount}</td>
                <td className="p-3">{ngn(r.grossKobo, true)}</td>
                <td className="p-3 text-amber-300">{r.clawbackKobo ? `− ${ngn(r.clawbackKobo, true)} (${r.clawbackCount})` : '—'}</td>
                <td className="p-3 font-bold">{ngn(r.netKobo, true)}</td>
                <td className="p-3">{r.eligible ? <Pill tone="green">Ready</Pill> : <div className="space-y-1"><Pill tone="grey">Not yet</Pill>{r.openStatement && <p className="text-[10px] text-white/50">A statement is already open{r.openStatement.reference ? ` (${r.openStatement.reference})` : ''}.</p>}{r.blockers.map((b) => <p key={b} className="text-[10px] text-amber-300">{b}</p>)}</div>}</td>
              </tr>
            ))}</tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

/* ───────── commission ───────── */
function Commission({ can }) {
  const c = useLoad(() => A.commission.get());
  const [v, setV] = useState(null);
  const [busy, setBusy] = useState(false);
  const d = c.data;
  if (!d) return c.error ? <ErrorLine>{c.error}</ErrorLine> : <p className="font-mono text-xs font-bold">LOADING…</p>;
  const cur = String(Math.round(d.defaultRate * 10000) / 100);
  const val = v ?? cur;
  const ok = val !== '' && Number(val) >= 0 && Number(val) <= 50;
  const save = async () => { setBusy(true); try { await A.commission.update(Number(val) / 100); toast.success('Standard commission updated'); setV(null); c.reload(); } catch (e) { toast.error(apiErrorMessage(e)); } setBusy(false); };
  return (
    <div className="space-y-6">
      <Sec title="Standard commission" sub="Stonovah’s cut of each seller sale. The seller keeps the rest. Imprint books are all Stonovah’s.">
        <div className="flex flex-wrap items-end gap-4">
          <FormField label="Standard rate (%)" hint={`Sellers currently keep ${Math.round((1 - d.defaultRate) * 10000) / 100}%. Range 0 to 50.`}><input type="number" min="0" max="50" step="0.1" disabled={!can.finance} className={`${inputCls} w-40`} value={val} onChange={(e) => setV(e.target.value)} /></FormField>
          <Btn disabled={!can.finance || !ok || val === cur || busy} onClick={save}>{busy ? 'Saving…' : 'Save rate'}</Btn>
        </div>
        {!can.finance && <p className="text-[10px] text-white/35">Changing the rate needs finance access.</p>}
        <p className="rounded-lg bg-neutral-950 p-3 text-[11px] leading-relaxed text-white/55">A new rate applies to <b>new sales only</b>. Every order keeps the rate it was sold at, and a seller with their own rate is not affected.</p>
      </Sec>
      <Sec title={`Sellers with their own rate (${d.overrides.length})`} sub="Set or clear these from each seller’s page.">
        {!d.overrides.length && <p className="text-xs text-white/40">Everyone is on the standard rate.</p>}
        {d.overrides.map((o) => <Link key={o.sellerId} to={`/admin/publishing/sellers/${o.sellerId}`} className="flex items-center justify-between rounded-lg bg-neutral-900 p-3 text-xs hover:bg-neutral-800"><b>{o.name}</b><span className="text-white/60">{pct(o.rate)}</span></Link>)}
      </Sec>
    </div>
  );
}

export default function PubPayouts() {
  const { can } = usePubAccess();
  const [tab, setTab] = useState('statements');
  const owed = useLoad(() => A.payouts.owed());
  const names = new Map((owed.data ?? []).map((r) => [r.sellerId, r.seller.name]));
  return (
    <>
      <PageHeader eyebrow="MONEY" title="Payouts & commission" desc="Pay sellers their share, by statement, and set Stonovah’s commission. Stonovah records bank transfers here. It never moves money itself." />
      <div className="flex flex-wrap gap-2">
        {[['statements', 'Statements'], ['owed', `Owed now${owed.data ? ` (${owed.data.length})` : ''}`], ['commission', 'Commission']].map(([k, l]) => <button key={k} type="button" onClick={() => setTab(k)} className={`cursor-pointer rounded-lg px-4 py-2.5 text-xs font-bold ${tab === k ? 'bg-red-600' : 'bg-neutral-900 text-neutral-300 hover:bg-neutral-800'}`}>{l}</button>)}
      </div>
      {tab === 'statements' && <Statements can={can} names={names} owed={owed} reloadAll={owed.reload} />}
      {tab === 'owed' && <Owed owed={owed} />}
      {tab === 'commission' && <Commission can={can} />}
    </>
  );
}