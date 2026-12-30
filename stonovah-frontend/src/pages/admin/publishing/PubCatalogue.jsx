import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiSearch } from 'react-icons/fi';
import { Card, Btn, PageHeader, Modal, Pill } from '../ui';
import { Pagination, inputCls, Select, FormField } from '../ui2';
import { useLoad, ErrorLine } from '../adminBits';
import { fmtDate, useDebounced } from '../adminLive';
import { apiErrorMessage } from '../../../api/apiClient';
import { adminPublishingApi as A } from '../../../api/adminPublishing';
import { usePubConfig, fmtKobo } from './pubLive';
import { Cover } from '../../publishing/storeBits';
import { usePubAccess } from './usePubAccess';
import { mono, ngn, BOOK_STATUS, KYC_STATUS } from './pubAdmin';
import { Tag, Stat } from './pubAdminBits';

const TABS = [['pending', 'Waiting for review'], ['changes', 'Sent back'], ['live', 'Live'], ['all', 'All']];

function NewBook({ genres, onClose }) {
  const navigate = useNavigate();
  const [f, setF] = useState({ title: '', authorName: '', subtitle: '', description: '', genre: '', price: '' });
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      const b = await A.catalogue.create({
        title: f.title.trim(), authorName: f.authorName.trim(),
        ...(f.subtitle.trim() ? { subtitle: f.subtitle.trim() } : {}), ...(f.description.trim() ? { description: f.description.trim() } : {}),
        ...(f.genre ? { genre: f.genre } : {}), ...(f.price !== '' ? { price: Number(f.price) } : {}),
      });
      toast.success('Draft created'); navigate(`/admin/publishing/catalogue/${b.id}`);
    } catch (e) { toast.error(apiErrorMessage(e)); setBusy(false); }
  };
  return (
    <Modal open onClose={() => !busy && onClose()} width="max-w-xl">
      <div className="space-y-4 p-6">
        <div className="pr-10"><h2 className="text-xl font-black">New imprint book</h2><p className="mt-1 text-[11px] text-white/45">A Stonovah-owned title. Every sale is Stonovah’s, with no seller or payout. You add the cover and files next.</p></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Title" required><input className={inputCls} maxLength={160} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></FormField>
          <FormField label="Author name" required><input className={inputCls} maxLength={120} value={f.authorName} onChange={(e) => setF({ ...f, authorName: e.target.value })} /></FormField>
        </div>
        <FormField label="Subtitle"><input className={inputCls} maxLength={160} value={f.subtitle} onChange={(e) => setF({ ...f, subtitle: e.target.value })} /></FormField>
        <FormField label="Description" hint="At least 50 characters before it can be published." right={<span>{f.description.length} / 3000</span>}><textarea rows={4} maxLength={3000} className={inputCls} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Genre"><Select value={f.genre} onChange={(v) => setF({ ...f, genre: v })} placeholder="Choose a genre" options={[{ value: '', label: 'No genre yet' }, ...genres.map((g) => ({ value: g, label: g }))]} /></FormField>
          <FormField label="Price (₦)" hint="Blank uses the minimum price."><input type="number" min="0" className={inputCls} value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></FormField>
        </div>
        <div className="flex gap-2"><Btn variant="soft" disabled={busy} onClick={onClose}>Cancel</Btn><Btn disabled={busy || !f.title.trim() || !f.authorName.trim()} onClick={go}>{busy ? 'Creating…' : 'Create draft'}</Btn></div>
      </div>
    </Modal>
  );
}

export default function PubCatalogue() {
  const navigate = useNavigate();
  const { can } = usePubAccess();
  const { config } = usePubConfig();
  const [tab, setTab] = useState('pending');
  const [q, setQ] = useState('');
  const [genre, setGenre] = useState('');
  const [source, setSource] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const search = useDebounced(q.trim());
  const genres = config?.store?.genres ?? [];
  const list = useLoad(() => A.catalogue.list({ tab, search, genre, source, sort, page, limit: 15 }), [tab, search, genre, source, sort, page]);
  const rows = list.data?.data ?? [];
  const meta = list.data?.meta ?? { total: 0, pages: 1 };
  const counts = list.data?.counts ?? {};
  const s = list.data?.stats;
  const reset = () => setPage(1);

  return (
    <>
      <PageHeader eyebrow="EBOOK STORE" title="Ebook catalogue" desc="Review the books sellers submit, publish Stonovah’s own titles and keep the store in order.">
        {can.write && <Btn onClick={() => setOpen(true)}>New imprint book</Btn>}
      </PageHeader>

      {s && (
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label="Copies sold" value={s.copiesSold.toLocaleString('en-NG')} sub="Paid orders, all titles" />
          <Stat label="Sales value" value={ngn(s.gmvKobo, true)} />
          <Stat label="Paid to authors (their share)" value={ngn(s.toAuthorsKobo, true)} sub="Earned, not necessarily settled yet" />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {TABS.map(([k, l]) => <button key={k} type="button" onClick={() => { setTab(k); reset(); }} className={`cursor-pointer rounded-md px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider ${tab === k ? 'bg-red-600 text-white' : 'bg-white/[0.05] text-white/60 hover:text-white'}`}>{l} ({counts[k] ?? 0})</button>)}
      </div>

      <Card className="flex flex-col gap-3 p-3 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="relative min-w-52 flex-1"><FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" /><input value={q} onChange={(e) => { setQ(e.target.value); reset(); }} placeholder="Search title, author, ISBN…" className={`${inputCls} pl-9`} /></div>
        <Select className="lg:w-52" value={genre} onChange={(v) => { setGenre(v); reset(); }} options={[{ value: '', label: 'All genres' }, ...genres.map((g) => ({ value: g, label: g }))]} />
        <Select className="lg:w-44" value={source} onChange={(v) => { setSource(v); reset(); }} options={[{ value: '', label: 'Sellers and imprint' }, { value: 'SELLER', label: 'Seller books' }, { value: 'IMPRINT', label: 'Imprint books' }]} />
        <Select className="lg:w-40" value={sort} onChange={(v) => { setSort(v); reset(); }} options={[{ value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' }, { value: 'title', label: 'Title A to Z' }]} />
      </Card>
      <ErrorLine>{list.error}</ErrorLine>

      <Card className="overflow-x-auto">
        <table className="w-full min-w-225 text-left text-xs">
          <thead><tr className={`${mono} border-b border-white/10 text-[9px] text-white/40`}>{['Book', 'Source', 'Genre', 'Price', 'Sold', 'Dates', 'Status'].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} onClick={() => navigate(`/admin/publishing/catalogue/${r.id}`)} className="cursor-pointer border-b border-white/5 align-middle hover:bg-white/[0.04]">
                <td className="p-3"><div className="flex items-center gap-3"><div className="w-10 shrink-0"><Cover src={r.coverUrl} alt="" className="rounded" /></div><div className="min-w-0"><b className="block max-w-64 truncate text-sm">{r.title}</b><span className="text-white/50">{r.authorName}</span></div></div></td>
                <td className="p-3">{r.source === 'IMPRINT' ? <Pill tone="red">Imprint</Pill> : <><b className="block">{r.seller?.name ?? 'Seller'}</b><span className="text-[10px] text-white/40">{r.seller && <Tag map={KYC_STATUS} value={r.seller.kycStatus} />}</span></>}</td>
                <td className="p-3 text-white/65">{r.genre ?? '—'}</td>
                <td className="p-3 font-bold">{fmtKobo(r.priceKobo)}</td>
                <td className="p-3">{r.copiesSold}</td>
                <td className="p-3 text-[11px] text-white/50">{r.submittedAt ? `Submitted ${fmtDate(r.submittedAt, false)}` : `Updated ${fmtDate(r.updatedAt, false)}`}{r.publishedAt && <span className="block">Live since {fmtDate(r.publishedAt, false)}</span>}</td>
                <td className="p-3"><Tag map={BOOK_STATUS} value={r.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.loading && !list.data && <p className="p-6 font-mono text-xs font-bold">LOADING…</p>}
        {list.data && !rows.length && <p className="p-10 text-center text-sm text-white/40">{tab === 'pending' ? 'Nothing is waiting for review.' : 'No books match these filters.'}</p>}
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-white/50"><span>Showing {rows.length} of {meta.total}</span>{meta.pages > 1 && <Pagination page={page} pages={meta.pages} onPage={setPage} />}</div>
      {open && <NewBook genres={genres} onClose={() => setOpen(false)} />}
    </>
  );
}