import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { publishingSellerApi } from '../../api/publishingSeller';
import { apiErrorMessage } from '../../api/apiClient';
import { usePubLoad, fmtKobo, fmtDate } from '../admin/publishing/pubLive';
import { Btn, Card, Modal, FormField, inputCls, Loading, ErrorLine, mono } from '../admin/publishing/pubUi';
import { EmptyState } from '../publishing/pubBits';
import { useDebounced, Cover } from '../publishing/storeBits';
import { PageTitle, StatusPill, BOOK_STATUS } from './sellerBits';

const TABS = [['', 'All', 'ALL'], ['DRAFT', 'Drafts', 'DRAFT'], ['PENDING_REVIEW', 'In review', 'PENDING_REVIEW'], ['NEEDS_CHANGES', 'Needs changes', 'NEEDS_CHANGES'], ['LIVE', 'Live', 'LIVE'], ['UNPUBLISHED', 'Unpublished', 'UNPUBLISHED']];

export default function SellerBooks() {
  const navigate = useNavigate();
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const { data, error, loading } = usePubLoad(() => publishingSellerApi.books.list({ status, search: q }), [status, q]);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [busy, setBusy] = useState(false);

  const create = async () => {
    setBusy(true);
    try { const b = await publishingSellerApi.books.create({ title: title.trim(), ...(author.trim() ? { authorName: author.trim() } : {}) }); navigate(`/seller/books/${b.id}`); }
    catch (e) { toast.error(apiErrorMessage(e)); setBusy(false); }
  };
  const list = data?.data ?? [];
  const counts = data?.counts ?? {};

  return (
    <>
      <PageTitle eyebrow="Catalogue" title="My books" desc="Create a book, upload your files, set a price and submit it for review."><Btn onClick={() => setOpen(true)}>New book</Btn></PageTitle>
      <div className="flex flex-wrap items-center gap-2">
        {TABS.map(([v, l, c]) => (
          <button key={l} type="button" onClick={() => setStatus(v)} className={`cursor-pointer rounded-md px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider ${status === v ? 'bg-red-600 text-white' : 'bg-white/5 text-white/60 hover:text-white'}`}>{l}{counts[c] != null ? ` (${counts[c]})` : ''}</button>
        ))}
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title or ISBN" className={`${inputCls} ml-auto max-w-xs`} />
      </div>
      <ErrorLine>{error}</ErrorLine>
      {!data && loading && <Loading />}
      {data && (list.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((b) => (
            <Link key={b.id} to={`/seller/books/${b.id}`} className="flex gap-4 rounded-xl border border-white/[0.07] bg-[#161616] p-4 transition-colors hover:border-white/25">
              <div className="w-20 shrink-0"><Cover src={b.coverUrl} alt={b.title} className="rounded" /></div>
              <div className="min-w-0 flex-1">
                <StatusPill map={BOOK_STATUS} value={b.status} />
                <p className="mt-2 line-clamp-2 font-bold leading-snug">{b.title}</p>
                <p className="mt-1 text-sm font-black">{fmtKobo(b.priceKobo)}</p>
                <p className={`${mono} mt-2 text-[9px] text-white/40`}>{b.copiesSold} sold · {(b.formats || []).join(' · ') || 'no files'} · {fmtDate(b.updatedAt)}</p>
                {b.status === 'NEEDS_CHANGES' && b.reviewNote && <p className="mt-2 line-clamp-2 text-[11px] text-red-300">{b.reviewNote}</p>}
              </div>
            </Link>
          ))}
        </div>
      ) : <EmptyState title={status || q ? 'No books match' : 'You have no books yet'} message={status || q ? undefined : 'Create your first book to get started.'} action={!status && !q ? <Btn onClick={() => setOpen(true)}>New book</Btn> : undefined} />)}

      <Modal open={open} onClose={() => !busy && setOpen(false)} width="max-w-md">
        <div className="space-y-5 p-6">
          <h2 className="pr-10 text-xl font-black">New book</h2>
          <FormField label="Title" required><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} /></FormField>
          <FormField label="Author name" hint="Leave blank to use your pen name."><input className={inputCls} value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={120} /></FormField>
          <div className="flex gap-2"><Btn variant="soft" onClick={() => setOpen(false)} disabled={busy}>Cancel</Btn><Btn onClick={create} disabled={busy || !title.trim()}>{busy ? 'Creating…' : 'Create draft'}</Btn></div>
        </div>
      </Modal>
    </>
  );
}