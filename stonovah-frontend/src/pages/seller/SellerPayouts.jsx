import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { FiDownload } from 'react-icons/fi';
import { publishingSellerApi } from '../../api/publishingSeller';
import { apiErrorMessage } from '../../api/apiClient';
import { downloadBlob } from '../../api/pubHttp';
import { usePubLoad, fmtKobo, fmtDate } from '../admin/publishing/pubLive';
import { Btn, Card, Modal, Pagination, Select, Loading, ErrorLine, mono } from '../admin/publishing/pubUi';
import { EmptyState } from '../publishing/pubBits';
import { PageTitle, Stat, StatusPill, PAYOUT } from './sellerBits';

const STATUSES = [{ value: '', label: 'All statements' }, ...Object.entries(PAYOUT).map(([value, v]) => ({ value, label: v.label }))];

function Detail({ id, onClose }) {
  const { data: p, error, loading } = usePubLoad(() => (id ? publishingSellerApi.payout(id) : Promise.resolve(null)), [id]);
  const [busy, setBusy] = useState(false);
  const pdf = async () => {
    setBusy(true);
    try { await downloadBlob(publishingSellerApi.payoutReceipt(id), `publishing-statement-${p.reference}.pdf`); }
    catch (e) { toast.error(apiErrorMessage(e)); }
    setBusy(false);
  };
  return (
    <Modal open={!!id} onClose={onClose} width="max-w-2xl">
      <div className="space-y-5 p-6">
        {loading && !p && <Loading />}
        <ErrorLine>{error}</ErrorLine>
        {p && (
          <>
            <div className="pr-10"><p className={`${mono} text-red-400`}>Statement</p><h2 className="text-xl font-black">{p.reference}</h2><p className="text-xs text-white/45">{p.period}</p></div>
            <div className="flex flex-wrap items-center gap-3"><StatusPill map={PAYOUT} value={p.status} />
              {p.status === 'PAID' && <span className="text-xs text-white/55">Paid {fmtDate(p.paidAt)} · bank reference <b className="font-mono text-white/80">{p.bankReference}</b>{p.bankName && ` · ${p.bankName} ····${p.bankLast4}`}</span>}
              {p.status === 'ON_HOLD' && p.holdNote && <span className="text-xs text-red-300">On hold: {p.holdNote}</span>}</div>
            <dl className="space-y-2 rounded-lg bg-white/4 p-4 text-sm">
              {[['Your share of sales', p.grossKobo], ['Refund deductions', -p.clawbackKobo]].map(([k, v]) => <div key={k} className="flex justify-between"><dt className="text-white/55">{k}</dt><dd>{v < 0 ? `− ${fmtKobo(-v)}` : fmtKobo(v)}</dd></div>)}
              <div className="flex justify-between border-t border-white/10 pt-2 font-black"><dt>Net payout</dt><dd className="text-[#e10613]">{fmtKobo(p.netKobo)}</dd></div>
            </dl>
            <div className="max-h-56 overflow-y-auto">
              <p className={`${mono} mb-2 text-white/40`}>Sales included ({p.orders.length})</p>
              {p.orders.map((o) => <div key={o.id} className="flex justify-between gap-3 border-b border-white/5 py-2 text-xs"><span className="min-w-0 truncate">{o.titleSnapshot} <span className="text-white/35">{o.reference}</span></span><span className="shrink-0 font-bold">{fmtKobo(o.sellerShareKobo)}</span></div>)}
              {p.clawbacks.length > 0 && <p className={`${mono} mb-2 mt-4 text-white/40`}>Refunds deducted</p>}
              {p.clawbacks.map((o) => <div key={o.id} className="flex justify-between gap-3 border-b border-white/5 py-2 text-xs"><span className="min-w-0 truncate">{o.titleSnapshot} <span className="text-white/35">{o.reference}</span></span><span className="shrink-0 font-bold text-red-300">− {fmtKobo(o.sellerShareKobo)}</span></div>)}
            </div>
            <Btn variant="soft" onClick={pdf} disabled={busy}><FiDownload /> {busy ? 'Preparing…' : 'Download statement (PDF)'}</Btn>
          </>
        )}
      </div>
    </Modal>
  );
}

export default function SellerPayouts() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(null);
  const sum = usePubLoad(() => publishingSellerApi.payoutsSummary(), []);
  const list = usePubLoad(() => publishingSellerApi.payouts({ status, page, limit: 10 }), [status, page]);
  const s = sum.data;
  const rows = list.data?.data ?? [];
  const meta = list.data?.meta;

  return (
    <>
      <PageTitle eyebrow="Payouts" title="Payouts" desc="Statements are created and settled by the Publishing team in batches. Stonovah records the bank reference after each transfer." />
      <ErrorLine>{sum.error}</ErrorLine>
      {s && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Owed to you" value={fmtKobo(s.netKobo)} sub={`${s.orderCount} sale${s.orderCount === 1 ? '' : 's'} not yet in a statement`} />
            <Stat label="Waiting to be paid" value={fmtKobo(s.pendingKobo)} sub={`${s.pendingCount} statement${s.pendingCount === 1 ? '' : 's'}`} />
            <Stat label="Paid to you" value={fmtKobo(s.paidKobo)} sub={`${s.paidCount} statement${s.paidCount === 1 ? '' : 's'}`} />
            <Stat label="Minimum payout" value={fmtKobo(s.minPayoutKobo)} sub="A statement is created once you reach this" />
          </div>
          {s.clawbackKobo > 0 && <p className="text-xs text-amber-300">{fmtKobo(s.clawbackKobo)} from refunded sales will be taken off your next statement.</p>}
        </>
      )}
      <div className="w-56"><Select value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={STATUSES} /></div>
      <ErrorLine>{list.error}</ErrorLine>
      {!list.data && list.loading && <Loading />}
      {list.data && (rows.length ? (
        <Card className="overflow-x-auto p-2">
          <table className="w-full min-w-160 text-left text-sm">
            <thead><tr className={`${mono} text-[9px] text-white/35`}>{['Statement', 'Period', 'Sales', 'Net payout', 'Status', ''].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr></thead>
            <tbody>{rows.map((p) => (
              <tr key={p.id} className="border-t border-white/5">
                <td className="px-4 py-3 font-mono text-xs">{p.reference}</td>
                <td className="px-4 py-3 text-xs text-white/60">{fmtDate(p.periodStart)} – {fmtDate(p.periodEnd)}</td>
                <td className="px-4 py-3">{p.orderCount}</td>
                <td className="px-4 py-3 font-bold">{fmtKobo(p.netKobo)}</td>
                <td className="px-4 py-3"><StatusPill map={PAYOUT} value={p.status} /></td>
                <td className="px-4 py-3 text-right"><button type="button" onClick={() => setOpen(p.id)} className="cursor-pointer text-[11px] font-bold uppercase tracking-wider text-red-400 hover:text-red-300">View</button></td>
              </tr>
            ))}</tbody>
          </table>
        </Card>
      ) : <EmptyState title="No statements yet" message="When your balance reaches the minimum, the Publishing team creates a statement and you are notified." />)}
      {meta && meta.pages > 1 && <div className="flex justify-center"><Pagination page={page} pages={meta.pages} onPage={setPage} /></div>}
      <Detail id={open} onClose={() => setOpen(null)} />
    </>
  );
}