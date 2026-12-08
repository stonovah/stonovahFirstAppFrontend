import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiDownload, FiFileText } from 'react-icons/fi';
import { publishingSellerApi } from '../../api/publishingSeller';
import { apiErrorMessage, apiFieldErrors } from '../../api/apiClient';
import { openSigned } from '../../api/pubHttp';
import { usePubLoad, fmtKobo, fmtBytes, fmtDate } from '../admin/publishing/pubLive';
import { Btn, Card, FormField, Select, inputCls, Loading, ErrorLine, Bar, mono } from '../admin/publishing/pubUi';
import { ConfirmModal } from '../admin/adminBits';
import { PageTitle, Section, StatusPill, BOOK_STATUS } from './sellerBits';

const KEYS = ['title', 'subtitle', 'authorName', 'description', 'genre', 'language', 'isbn', 'pageCount', 'wordCount', 'sampleText'];
const REQUIRED = ['title', 'authorName', 'language'];
const LIVE_OK = ['subtitle', 'description', 'genre'];
const fromBook = (b) => Object.fromEntries(KEYS.map((k) => [k, b[k] ?? ''] ).map(([k, v]) => [k, String(v)]));

function Upload({ label, hint, accept, disabled, onPick, progress }) {
  const ref = useRef(null);
  return (
    <div>
      <input ref={ref} type="file" accept={accept} className="hidden" onChange={(e) => { if (e.target.files[0]) onPick(e.target.files[0]); e.target.value = ''; }} />
      <Btn variant="soft" disabled={disabled || progress != null} onClick={() => ref.current?.click()}>{progress != null ? `Uploading ${progress}%` : label}</Btn>
      {hint && <p className="mt-1 text-[10px] text-white/40">{hint}</p>}
      {progress != null && <div className="mt-2"><Bar percent={progress} /></div>}
    </div>
  );
}

export default function SellerBookEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: b, error, loading, reload } = usePubLoad(() => publishingSellerApi.books.get(id), [id]);
  const rev = usePubLoad(() => publishingSellerApi.books.review(id), [id]);
  const [f, setF] = useState(null);
  const [errors, setErrors] = useState({});
  const [price, setPrice] = useState('');
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState('');
  const [prog, setProg] = useState(null);
  const [confirm, setConfirm] = useState(null);

  // Fill the form once. Uploads reload the book but never overwrite what you are typing.
  useEffect(() => { if (b && !f) { setF(fromBook(b)); setPrice(String(Number(b.priceKobo) / 100)); } }, [b, f]);

  if (error && !b) return <div className="space-y-3"><ErrorLine>{error}</ErrorLine><Link to="/seller/books" className="text-xs underline">Back to my books</Link></div>;
  if (!b || !f) return <Loading />;

  const full = ['DRAFT', 'NEEDS_CHANGES', 'UNPUBLISHED'].includes(b.status);
  const live = b.status === 'LIVE';
  const canEdit = (k) => full || (live && LIVE_OK.includes(k));
  const orig = fromBook(b);
  const changed = KEYS.filter((k) => canEdit(k) && f[k] !== orig[k] && !(REQUIRED.includes(k) && !f[k].trim()));
  const dirty = changed.length > 0;
  const lim = b.limits;
  const files = b.files.filter((x) => x.kind === 'EPUB' || x.kind === 'PDF');
  const canPrice = !['PENDING_REVIEW', 'REMOVED'].includes(b.status);
  const priceKobo = Math.round(Number(price) * 100);
  const keep = b.royaltyPreview.commissionRate;
  const canDeleteDraft = ['DRAFT', 'NEEDS_CHANGES'].includes(b.status) && !b.publishedAt;
  const canDeleteBook = ['LIVE', 'UNPUBLISHED'].includes(b.status);
  const run = async (key, fn, ok) => { setBusy(key); try { const r = await fn(); if (ok) toast.success(ok); return r; } catch (e) { toast.error(apiErrorMessage(e)); return null; } finally { setBusy(''); } };

  const body = () => Object.fromEntries(changed.map((k) => [k, ['pageCount', 'wordCount'].includes(k) ? (f[k] === '' ? null : Number(f[k])) : f[k]]));
  const save = async () => {
    setErrors({});
    try { const nb = await publishingSellerApi.books.update(id, body()); setF(fromBook(nb)); toast.success('Saved'); reload(); return true; }
    catch (e) { setErrors(apiFieldErrors(e)); toast.error(apiErrorMessage(e)); return false; }
  };
  const set = (k, v) => { setF((x) => ({ ...x, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };
  const txt = (k, label, props = {}, hint) => (
    <FormField label={label} required={REQUIRED.includes(k)} error={errors[k]} hint={hint}><input className={inputCls} disabled={!canEdit(k)} value={f[k]} onChange={(e) => set(k, e.target.value)} {...props} /></FormField>
  );

  return (
    <>
      <PageTitle eyebrow="Book" title={b.title} desc={live ? 'This book is live. You can change its subtitle, description, genre and price. Unpublish it to change anything else.' : undefined}>
        <StatusPill map={BOOK_STATUS} value={b.status} />
        <Link to="/seller/books" className="self-center text-[11px] font-bold uppercase tracking-wider text-white/50 hover:text-white">← All books</Link>
      </PageTitle>

      {(b.status === 'NEEDS_CHANGES' || b.status === 'REMOVED') && b.reviewNote && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200"><b>{b.status === 'REMOVED' ? 'Removed by the editors' : 'Changes requested'}:</b> {b.reviewNote}</div>
      )}
      {b.status === 'PENDING_REVIEW' && <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">Submitted {fmtDate(b.submittedAt)}. This book is being reviewed and cannot be edited right now.</div>}

      <Section title="Details" desc={full ? 'Save before you submit. The checklist below reflects what is saved.' : undefined}>
        <div className="grid gap-4 sm:grid-cols-2">
          {txt('title', 'Title', { maxLength: 160 })}
          {txt('authorName', 'Author name', { maxLength: 120 })}
          {txt('subtitle', 'Subtitle', { maxLength: 160 })}
          <FormField label="Genre" error={errors.genre}><Select value={f.genre} disabled={!canEdit('genre')} onChange={(v) => set('genre', v)} placeholder="Choose a genre" options={lim.genres.map((g) => ({ value: g, label: g }))} /></FormField>
        </div>
        <FormField label="Description" required error={errors.description} right={<span className="font-normal normal-case tracking-normal text-white/30">{f.description.length} / 3000 · at least 50</span>}>
          <textarea rows={6} className={inputCls} disabled={!canEdit('description')} value={f.description} onChange={(e) => set('description', e.target.value)} maxLength={3000} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          {txt('language', 'Language', { maxLength: 40 })}
          {txt('isbn', 'ISBN-13 (optional)', { placeholder: '978-…' })}
          {txt('pageCount', 'Pages (optional)', { inputMode: 'numeric' })}
          {txt('wordCount', 'Words (optional)', { inputMode: 'numeric' })}
        </div>
        <FormField label="Free sample (optional)" error={errors.sampleText} hint="Readers see this text before they buy." right={<span className="font-normal normal-case tracking-normal text-white/30">{f.sampleText.length} / 20000</span>}>
          <textarea rows={6} className={inputCls} disabled={!canEdit('sampleText')} value={f.sampleText} onChange={(e) => set('sampleText', e.target.value)} maxLength={20000} />
        </FormField>
        {(full || live) && <Btn onClick={() => run('save', save)} disabled={!dirty || !!busy}>{dirty ? 'Save changes' : 'Saved'}</Btn>}
      </Section>

      <Section title="Price" desc={`Between ${fmtKobo(lim.minPriceKobo)} and ${fmtKobo(lim.maxPriceKobo)}.${live ? ' A new price applies to new orders only.' : ''}`}>
        <div className="flex flex-wrap items-end gap-4">
          <FormField label="Price (₦)"><input inputMode="decimal" className={`${inputCls} w-40`} disabled={!canPrice} value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ''))} /></FormField>
          <Btn onClick={async () => { await run('price', () => publishingSellerApi.books.setPrice(id, Number(price)), 'Price updated'); reload(); }} disabled={!canPrice || !!busy || !price || priceKobo === Number(b.priceKobo)}>Update price</Btn>
        </div>
        {priceKobo > 0 && <p className="text-xs text-white/50">You earn about <b className="text-white">{fmtKobo(Math.round(priceKobo * (1 - keep)))}</b> per sale ({fmtKobo(Math.round(priceKobo * keep))} commission).</p>}
      </Section>

      <Section title="Cover" desc={`JPG, PNG or WebP, portrait 2:3, at least ${lim.minCoverWidth} × ${lim.minCoverHeight} px.`}>
        <div className="flex flex-wrap items-start gap-5">
          {b.coverUrl ? <img src={b.coverUrl} alt="Cover" className="aspect-2/3 w-32 rounded-lg object-cover" /> : <div className="flex aspect-2/3 w-32 items-center justify-center rounded-lg bg-white/4 text-[10px] text-white/30">No cover</div>}
          <Upload label={b.coverUrl ? 'Replace cover' : 'Upload cover'} accept=".jpg,.jpeg,.png,.webp" disabled={!full}
            hint={live ? 'Unpublish the book to change its cover.' : undefined}
            onPick={async (file) => { await run('cover', () => publishingSellerApi.books.uploadCover(id, file), 'Cover uploaded'); reload(); }} />
        </div>
      </Section>

      <Section title="Book files" desc={`${lim.allowedFormats.join(' or ')} only, up to ${Math.round(lim.maxManuscriptBytes / 1048576)} MB. Readers get every format you upload.`}>
        {files.length > 0 && (
          <ul className="space-y-2">
            {files.map((x) => (
              <li key={x.id} className="flex items-center gap-3 rounded-lg bg-white/4 px-3 py-2 text-sm">
                <FiFileText className="shrink-0 text-red-500" /><span className="flex-1 truncate">{x.name}</span><span className="text-xs text-white/45">{x.kind} · {fmtBytes(x.sizeBytes)}</span>
                <button type="button" aria-label="Download to check" onClick={() => run('f' + x.id, async () => openSigned(await publishingSellerApi.books.fileUrl(id, x.id)))} className="cursor-pointer text-white/50 hover:text-white"><FiDownload /></button>
              </li>
            ))}
          </ul>
        )}
        <Upload label={files.length ? 'Replace or add a file' : 'Upload your book'} accept={lim.allowedFormats.map((x) => `.${x.toLowerCase()}`).join(',')} disabled={!full} progress={prog}
          hint={live ? 'Unpublish the book to replace its files.' : 'A new EPUB replaces the old EPUB, and a new PDF replaces the old PDF.'}
          onPick={async (file) => {
            if (file.size > lim.maxManuscriptBytes) return toast.error(`That file is over ${Math.round(lim.maxManuscriptBytes / 1048576)} MB.`);
            setProg(0);
            try { await publishingSellerApi.books.uploadManuscript(id, file, setProg); toast.success('File uploaded'); reload(); }
            catch (e) { toast.error(apiErrorMessage(e)); }
            setProg(null);
          }} />
      </Section>

      {full && (
        <Section title="Submit for review" desc="Our editors check every book before it goes on sale.">
          {b.missing.length > 0
            ? <div className="text-sm text-amber-200"><p className="font-bold">Still needed:</p><ul className="mt-2 list-disc space-y-1 pl-5 text-amber-100/80">{b.missing.map((m) => <li key={m}>{m}</li>)}</ul></div>
            : <p className="text-sm text-emerald-400">Everything is in place.</p>}
          <label className="flex items-start gap-3 text-xs text-white/70"><input type="checkbox" className="mt-0.5 accent-red-600" checked={rights} onChange={(e) => setRights(e.target.checked)} />I confirm that I own the rights to this work and have the right to sell it.</label>
          <p className="text-[11px] text-white/40">Your seller account must also be active, with your ID submitted, a verified payout account and the latest agreement accepted. If anything is missing, the message tells you what.</p>
          <Btn onClick={async () => { const r = await run('submit', () => publishingSellerApi.books.submit(id), 'Submitted for review'); if (r) { reload(); rev.reload(); } }} disabled={!!busy || dirty || !rights || b.missing.length > 0}>{dirty ? 'Save your changes first' : 'Submit for review'}</Btn>
        </Section>
      )}

      {rev.data?.history?.length > 0 && (
        <Section title="Review history">
          <ul className="space-y-3">{rev.data.history.map((h) => (
            <li key={h.id} className="border-l-2 border-white/10 pl-4 text-sm"><p className={`${mono} text-[10px] text-white/40`}>{h.decision.replace('_', ' ')} · {fmtDate(h.createdAt, true)}</p>{h.note && <p className="mt-1 text-white/70">{h.note}</p>}</li>
          ))}</ul>
        </Section>
      )}

      {(live || canDeleteDraft || canDeleteBook) && (
        <Card className="flex flex-wrap items-center justify-between gap-4 border-red-500/20 p-6">
          <div className="max-w-2xl">
            <p className="text-sm text-white/60">
              {canDeleteDraft ? 'Delete this draft and its files. This cannot be undone.'
                : live ? 'Take this book off sale. Readers who already bought it keep their copies.'
                : 'Delete this book. It disappears from the store and your catalogue.'}
            </p>
            {canDeleteBook && <p className="mt-1 text-[11px] text-white/40">Deleting is permanent. Readers who already bought it keep their copies in their library.</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {live && <Btn variant="soft" onClick={() => setConfirm('unpublish')}>Unpublish</Btn>}
            <Btn variant="soft" onClick={() => setConfirm(canDeleteDraft ? 'deleteDraft' : 'deleteBook')}>{canDeleteDraft ? 'Delete draft' : 'Delete book'}</Btn>
          </div>
        </Card>
      )}

      <ConfirmModal open={!!confirm} title={confirm === 'deleteDraft' ? 'Delete this draft?' : confirm === 'deleteBook' ? 'Delete this book?' : 'Unpublish this book?'} confirmLabel={confirm === 'unpublish' ? 'Unpublish' : confirm === 'deleteDraft' ? 'Delete' : 'Delete book'} onClose={() => setConfirm(null)}
        onConfirm={async () => {
          const ok = confirm === 'unpublish'
            ? await run('x', () => publishingSellerApi.books.unpublish(id), 'Book unpublished')
            : await run('x', () => publishingSellerApi.books.remove(id).then(() => true), confirm === 'deleteDraft' ? 'Draft deleted' : 'Book deleted');
          setConfirm(null);
          if (ok) { if (confirm === 'unpublish') reload(); else navigate('/seller/books', { replace: true }); }
        }}>
        {confirm === 'deleteDraft' ? 'The draft and its uploaded files will be removed.'
          : confirm === 'deleteBook' ? 'The book will be removed from the store and your catalogue. Readers who already bought it keep their copies. This cannot be undone.'
          : 'The book disappears from the store. You can change it and submit it again.'}
      </ConfirmModal>
    </>
  );
}