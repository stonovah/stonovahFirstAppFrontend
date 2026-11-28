import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiDownload, FiSearch } from 'react-icons/fi';
import { Card, Btn, PageHeader } from '../ui';
import { Pagination, inputCls, Select } from '../ui2';
import { useLoad, ErrorLine } from '../adminBits';
import { fmtDate, useDebounced } from '../adminLive';
import { apiErrorMessage } from '../../../api/apiClient';
import { downloadBlob } from '../../../api/pubHttp';
import { adminPublishingApi as A } from '../../../api/adminPublishing';
import { usePubAccess } from './usePubAccess';
import { mono, ngn, pct, ORDER_STATUS, LINK_STATE } from './pubAdmin';
import { Tag, Stat } from './pubAdminBits';

export const LINKS = { ...LINK_STATE, ACTIVE: { label: 'Active', tone: 'green' } };
const LINK_FILTER = [['', 'Any link state'], ['active', 'Active'], ['unopened', 'Sent, not opened'], ['partial', 'Partly downloaded'], ['claimed', 'All downloads used'], ['failed', 'Email not sent'], ['expired', 'Expired'], ['revoked', 'Revoked']].map(([value, label]) => ({ value, label }));

export default function PubOrders() {
  const navigate = useNavigate();
  const { can } = usePubAccess();
  const [tab, setTab] = useState('');
  const [q, setQ] = useState('');
  const [link, setLink] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState('');
  const search = useDebounced(q.trim());
  const filters = { search, status: tab, link, from, to: to ? `${to}T23:59:59` : '', sort };
  const list = useLoad(() => A.orders.list({ ...filters, page, limit: 15 }), [search, tab, link, from, to, sort, page]);
  const rows = list.data?.data ?? [];
  const meta = list.data?.meta ?? { total: 0, pages: 1 };
  const counts = list.data?.counts ?? {};
  const s = list.data?.stats;
  const reset = () => setPage(1);

  const exportCsv = async () => { setBusy('csv'); try { await downloadBlob(A.orders.exportCsv(filters), 'publishing-orders.csv'); } catch (e) { toast.error(apiErrorMessage(e)); } setBusy(''); };
  const reissue = async () => {
    setBusy('reissue');
    try { const r = await A.orders.reissueFailed(); toast.success(r.attempted ? `Tried ${r.attempted}: ${r.sent} sent, ${r.failed} failed` : 'No undelivered links to retry'); list.reload(); }
    catch (e) { toast.error(apiErrorMessage(e)); }
    setBusy('');
  };

  return (
    <>
      <PageHeader eyebrow="EBOOK STORE" title="Orders & downloads" desc="Every ebook sale, who paid, how the money splits and whether the buyer got their book.">
        <Btn variant="soft" disabled={!!busy} onClick={exportCsv}><FiDownload /> {busy === 'csv' ? 'Preparing…' : 'Export CSV'}</Btn>
        {can.write && <Btn variant="soft" disabled={!!busy || !(s?.emailNotSent > 0)} onClick={reissue}>{busy === 'reissue' ? 'Retrying…' : `Resend undelivered links${s?.emailNotSent ? ` (${s.emailNotSent})` : ''}`}</Btn>}
      </PageHeader>

      {s && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Paid orders" value={s.paidOrders} sub={`${ngn(s.grossKobo, true)} sales value`} />
          <Stat label="Stonovah’s share" value={ngn(s.stonovahKobo, true)} sub={`Sellers’ share ${ngn(s.sellersKobo, true)}`} />
          <Stat label="Active download links" value={s.activeLinks} />
          <Stat label="Refunds" value={s.refunds?.count ?? 0} sub={`${ngn(s.refunds?.amountKobo ?? 0, true)} · ${s.refunds?.ratePct ?? 0}% of paid orders`} />
        </div>
      )}
      {s?.emailNotSent > 0 && <button type="button" onClick={() => { setLink('failed'); reset(); }} className="cursor-pointer text-left text-xs font-bold text-amber-300 hover:underline">{s.emailNotSent} paid order{s.emailNotSent === 1 ? ' has' : 's have'} no delivery email recorded. Show them →</button>}

      <div className="flex flex-wrap gap-2">
        {[['', 'All', counts.total ?? 0], ...Object.entries(ORDER_STATUS).map(([k, v]) => [k, v.label, counts[k] ?? 0])].map(([k, l, n]) => (
          <button key={k || 'all'} type="button" onClick={() => { setTab(k); reset(); }} className={`cursor-pointer rounded-md px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider ${tab === k ? 'bg-red-600 text-white' : 'bg-white/[0.05] text-white/60 hover:text-white'}`}>{l} ({n})</button>
        ))}
      </div>

      <Card className="flex flex-col gap-3 p-3 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="relative min-w-52 flex-1"><FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" /><input value={q} onChange={(e) => { setQ(e.target.value); reset(); }} placeholder="Search reference, buyer, email, book, Paystack ref…" className={`${inputCls} pl-9`} /></div>
        <Select className="lg:w-48" value={link} onChange={(v) => { setLink(v); reset(); }} options={LINK_FILTER} />
        <input type="date" aria-label="From" value={from} onChange={(e) => { setFrom(e.target.value); reset(); }} className={`${inputCls} lg:w-40`} />
        <input type="date" aria-label="To" value={to} onChange={(e) => { setTo(e.target.value); reset(); }} className={`${inputCls} lg:w-40`} />
        <Select className="lg:w-40" value={sort} onChange={(v) => { setSort(v); reset(); }} options={[{ value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' }, { value: 'value', label: 'Highest value' }]} />
      </Card>
      <ErrorLine>{list.error}</ErrorLine>

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[960px] text-left text-xs">
          <thead><tr className={`${mono} border-b border-white/10 text-[9px] text-white/40`}>{['Order', 'Buyer', 'Book', 'Price', 'Split', 'Status', 'Link'].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} onClick={() => navigate(`/admin/publishing/orders/${r.id}`)} className="cursor-pointer border-b border-white/5 align-top hover:bg-white/[0.04]">
                <td className="p-3"><b className="font-mono">{r.reference}</b><span className="mt-1 block text-[10px] text-white/40">{fmtDate(r.paidAt ?? r.createdAt)}</span></td>
                <td className="p-3"><b className="block">{r.buyerName}</b><span className="text-white/50">{r.buyerEmail}</span></td>
                <td className="p-3"><b className="block max-w-56 truncate">{r.titleSnapshot}</b><span className="text-white/45">{r.seller?.name ?? 'Stonovah imprint'}</span></td>
                <td className="p-3 font-bold">{ngn(r.priceKobo, true)}</td>
                <td className="p-3 text-[11px] text-white/60">Stonovah {ngn(r.commissionKobo, true)} ({pct(r.commissionRate)})<span className="block">Seller {ngn(r.sellerShareKobo, true)}</span></td>
                <td className="p-3"><Tag map={ORDER_STATUS} value={r.status} /></td>
                <td className="p-3">{r.status === 'PAID' || r.link === 'REVOKED' ? <><Tag map={LINKS} value={r.link} /><span className="mt-1 block text-[10px] text-white/40">{r.downloadCount} download{r.downloadCount === 1 ? '' : 's'}</span></> : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.loading && !list.data && <p className="p-6 font-mono text-xs font-bold">LOADING…</p>}
        {list.data && !rows.length && <p className="p-10 text-center text-sm text-white/40">No orders match these filters.</p>}
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-white/50"><span>Showing {rows.length} of {meta.total}</span>{meta.pages > 1 && <Pagination page={page} pages={meta.pages} onPage={setPage} />}</div>
    </>
  );
}