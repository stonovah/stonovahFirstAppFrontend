import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { FiDownload } from 'react-icons/fi';
import { publishingSellerApi } from '../../api/publishingSeller';
import { apiErrorMessage } from '../../api/apiClient';
import { downloadBlob } from '../../api/pubHttp';
import { usePubLoad, fmtKobo } from '../admin/publishing/pubLive';
import { Btn, Card, Select, inputCls, Loading, ErrorLine, mono } from '../admin/publishing/pubUi';
import { EmptyState } from '../publishing/pubBits';
import { PageTitle, Stat, StatusPill, BOOK_STATUS } from './sellerBits';

const STATUSES = [{ value: '', label: 'All orders' }, { value: 'PAID', label: 'Paid' }, { value: 'REFUNDED', label: 'Refunded' }, { value: 'PENDING', label: 'Awaiting payment' }, { value: 'FAILED', label: 'Failed' }];

export default function SellerSales() {
  const [status, setStatus] = useState('PAID');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const filter = { status, from, to: to ? `${to}T23:59:59` : '' };
  const sum = usePubLoad(() => publishingSellerApi.salesSummary(filter), [status, from, to]);
  const books = usePubLoad(() => publishingSellerApi.salesByBook(), []);
  const [busy, setBusy] = useState(false);
  const t = sum.data?.totals;

  const exportCsv = async () => {
    setBusy(true);
    try { await downloadBlob(publishingSellerApi.salesExport(filter), 'publishing-sales.csv'); }
    catch (e) { toast.error(apiErrorMessage(e)); }
    setBusy(false);
  };

  return (
    <>
      <PageTitle eyebrow="Sales" title="Sales" desc="Every order for your books. Amounts show your share after commission."><Btn variant="soft" onClick={exportCsv} disabled={busy}><FiDownload /> {busy ? 'Preparing…' : 'Export CSV'}</Btn></PageTitle>
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-48"><Select value={status} onChange={setStatus} options={STATUSES} /></div>
        <label className={`${mono} text-white/40`}>From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={`${inputCls} mt-1`} /></label>
        <label className={`${mono} text-white/40`}>To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={`${inputCls} mt-1`} /></label>
      </div>
      <ErrorLine>{sum.error}</ErrorLine>
      {!t && sum.loading && <Loading />}
      {t && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Orders" value={t.orders} />
          <Stat label="Sales value" value={fmtKobo(t.priceKobo)} />
          <Stat label="Commission" value={fmtKobo(t.commissionKobo)} />
          <Stat label="Your share" value={fmtKobo(t.sellerShareKobo)} />
        </div>
      )}
      <Card className="overflow-x-auto p-2">
        <p className={`${mono} px-4 pt-4 text-white/45`}>By book (paid orders)</p>
        {books.data?.length ? (
          <table className="mt-3 w-full min-w-160 text-left text-sm">
            <thead><tr className={`${mono} text-[9px] text-white/35`}>{['Book', 'Status', 'Price now', 'Sold', 'Your share'].map((h) => <th key={h} className="px-4 py-2">{h}</th>)}</tr></thead>
            <tbody>{books.data.map((r) => (
              <tr key={r.bookId} className="border-t border-white/5">
                <td className="px-4 py-3 font-semibold">{r.title}</td>
                <td className="px-4 py-3">{r.bookStatus ? <StatusPill map={BOOK_STATUS} value={r.bookStatus} /> : '—'}</td>
                <td className="px-4 py-3">{r.currentPriceKobo != null ? fmtKobo(r.currentPriceKobo) : '—'}</td>
                <td className="px-4 py-3">{r.orders}</td>
                <td className="px-4 py-3 font-bold">{fmtKobo(r.sellerShareKobo)}</td>
              </tr>
            ))}</tbody>
          </table>
        ) : <div className="p-4">{books.loading ? <Loading /> : <EmptyState title="No sales yet" message="Sales appear here as readers buy your books." />}</div>}
      </Card>
    </>
  );
}