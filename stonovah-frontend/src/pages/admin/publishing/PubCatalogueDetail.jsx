import React, { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiArrowLeft, FiCheckCircle, FiFileText, FiSave } from 'react-icons/fi';
import { Card, Pill, Btn, Bar } from '../ui';
import { FormField, Select, inputCls } from '../ui2';
import { useLoad, ErrorLine } from '../adminBits';
import { fmtDate } from '../adminLive';
import { apiErrorMessage } from '../../../api/apiClient';
import { adminPublishingApi as A } from '../../../api/adminPublishing';
import { usePubConfig, fmtKobo, fmtBytes } from './pubLive';
import { Cover } from '../../publishing/storeBits';
import { usePubAccess } from './usePubAccess';
import { mono, nairaStr, pct, BOOK_STATUS, KYC_STATUS, SELLER_STATUS } from './pubAdmin';
import { Tag } from './pubAdminBits';
import { Sec, Problems, NoteModal } from './pubAdminKit';

const fromBook = (b) => ({
  title: b.title ?? '', subtitle: b.subtitle ?? '', authorName: b.authorName ?? '', description: b.description ?? '', genre: b.genre ?? '', language: b.language ?? '',
  isbn: b.isbn ?? '', pageCount: b.pageCount == null ? '' : String(b.pageCount), wordCount: b.wordCount == null ? '' : String(b.wordCount),
  sampleText: b.sampleText ?? '', price: nairaStr(b.priceKobo),
});
const intOk = (v, lo, hi) => v === '' || (/^\d+$/.test(v) && Number(v) >= lo && Number(v) <= hi);

export default function PubCatalogueDetail() {
  const { id } = useParams();
  const { can } = usePubAccess();
  const { config } = usePubConfig();
  const d = useLoad(() => A.catalogue.get(id), [id]);
  const [h, setH] = useState(null);
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState(null);
  const [dlg, setDlg] = useState(null);
  const fileRef = useRef(null);
  const b = d.data;

  if (!b) return d.error ? <Card className="p-10 text-center">{d.error} <Link to="/admin/publishing/catalogue" className="text-red-400 underline">Back to the catalogue</Link></Card> : <p className="font-mono text-xs font-bold">LOADING…</p>;

  const base = fromBook(b);
  const f = h ?? base;
  const set = (k, v) => setH({ ...f, [k]: v });
  const removed = b.status === 'REMOVED';
  const write = can.write && !removed;
  const genres = config?.store?.genres ?? [];
  const genreOpts = [{ value: '', label: 'No genre' }, ...(b.genre && !genres.includes(b.genre) ? [{ value: b.genre, label: `${b.genre} (not in the list)` }] : []), ...genres.map((g) => ({ value: g, label: g }))];

  const body = () => {
    const x = {};
    for (const k of ['title', 'authorName', 'language']) if (f[k].trim() !== base[k] && f[k].trim()) x[k] = f[k].trim();
    for (const k of ['subtitle', 'description', 'genre', 'sampleText']) if (f[k].trim() !== base[k]) x[k] = f[k].trim() || null;
    if (f.isbn.trim() !== base.isbn) x.isbn = f.isbn.trim() || null;
    for (const k of ['pageCount', 'wordCount']) if (f[k] !== base[k]) x[k] = f[k] === '' ? null : Number(f[k]);
    if (f.price !== base.price && f.price !== '') x.price = Number(f.price);
    return x;
  };
  const dirty = Object.keys(body()).length > 0;
  const problems = [
    ...(!f.title.trim() ? ['The title is required'] : []), ...(!f.authorName.trim() ? ['The author name is required'] : []), ...(!f.language.trim() ? ['The language is required'] : []),
    ...(f.isbn.trim() && !/^\d{13}$/.test(f.isbn.replace(/[-\s]/g, '')) ? ['The ISBN must have 13 digits'] : []),
    ...(!intOk(f.pageCount, 1, 5000) ? ['Pages must be 1 to 5000'] : []), ...(!intOk(f.wordCount, 1, 2000000) ? ['Words must be 1 to 2,000,000'] : []),
    ...(!(Number(f.price) >= 0) || f.price === '' ? ['Enter a price'] : []),
  ];

  const run = async (fn, ok) => { setBusy(true); try { const r = await fn(); if (ok) toast.success(ok); setH(null); d.reload(); return r; } catch (e) { toast.error(apiErrorMessage(e)); return null; } finally { setBusy(false); } };
  const upload = async (file) => {
    setProg(0);
    try { const r = await A.catalogue.addFile(id, file, setProg); toast.success(r.type === 'COVER' ? 'Cover uploaded' : `${r.type} file uploaded`); d.reload(); }
    catch (e) { toast.error(apiErrorMessage(e)); }
    setProg(null);
  };

  const canApprove = ['PENDING_REVIEW', 'UNPUBLISHED'].includes(b.status) || (b.status === 'DRAFT' && b.source === 'IMPRINT');
  const files = b.files ?? [];
  const sel = b.seller;

  return (
    <>
      <Card className="flex flex-wrap items-center gap-3 p-3 text-[11px]">
        <Link to="/admin/publishing/catalogue" className="flex items-center gap-2 font-bold hover:text-red-400"><FiArrowLeft /> Back to the catalogue</Link>
        <span className="text-white/40">/</span><b className="rounded bg-neutral-900 px-2 py-1 font-mono">{b.slug}</b>
        {b.status === 'LIVE' && <Link to={`/publishing/store/books/${b.slug}`} target="_blank" className="text-white/55 hover:text-white">View in the store ↗</Link>}
      </Card>

      <Card className="flex flex-wrap items-start gap-5 border-l-4 border-l-red-600 p-6">
        <div className="w-24 shrink-0"><Cover src={b.coverUrl} alt="" className="rounded-lg" /></div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2"><Tag map={BOOK_STATUS} value={b.status} />{b.source === 'IMPRINT' ? <Pill tone="red">Imprint</Pill> : <Pill>Seller book</Pill>}<Pill>{b.copiesSold} sold</Pill></div>
          <h1 className="text-2xl font-black md:text-4xl">{b.title}</h1>
          <p className="text-sm text-white/55">{b.authorName} · {fmtKobo(b.priceKobo)}</p>
          <p className="text-[11px] text-white/40">{b.submittedAt && `Submitted ${fmtDate(b.submittedAt)} · `}{b.publishedAt && `First published ${fmtDate(b.publishedAt, false)}`}</p>
          {b.reviewNote && ['NEEDS_CHANGES', 'REMOVED', 'UNPUBLISHED'].includes(b.status) && <p className="rounded-lg bg-neutral-900 p-3 text-xs text-white/70"><b>Last note:</b> {b.reviewNote}</p>}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-8">
          <Sec title="Details" sub={removed ? 'A removed book cannot be edited.' : 'Changes save immediately and apply to the live store page if the book is live.'}>
            <fieldset disabled={!write} className="space-y-4 disabled:opacity-70">
              <div className="grid gap-3 md:grid-cols-2">
                <FormField label="Title" required><input className={inputCls} maxLength={160} value={f.title} onChange={(e) => set('title', e.target.value)} /></FormField>
                <FormField label="Author name" required><input className={inputCls} maxLength={120} value={f.authorName} onChange={(e) => set('authorName', e.target.value)} /></FormField>
                <FormField label="Subtitle"><input className={inputCls} maxLength={160} value={f.subtitle} onChange={(e) => set('subtitle', e.target.value)} /></FormField>
                <FormField label="Genre"><Select value={f.genre} disabled={!write} onChange={(v) => set('genre', v)} options={genreOpts} /></FormField>
                <FormField label="Language" required><input className={inputCls} maxLength={40} value={f.language} onChange={(e) => set('language', e.target.value)} /></FormField>
                <FormField label="ISBN-13" hint="The server checks the check digit."><input className={inputCls} value={f.isbn} onChange={(e) => set('isbn', e.target.value)} /></FormField>
                <FormField label="Pages"><input className={inputCls} inputMode="numeric" value={f.pageCount} onChange={(e) => set('pageCount', e.target.value.replace(/\D/g, ''))} /></FormField>
                <FormField label="Words"><input className={inputCls} inputMode="numeric" value={f.wordCount} onChange={(e) => set('wordCount', e.target.value.replace(/\D/g, ''))} /></FormField>
                <FormField label="Price (₦)" hint={`Allowed range: ${config ? `${fmtKobo(config.store.minPriceKobo)} to ${fmtKobo(config.store.maxPriceKobo)}` : '…'}. A new price applies to new orders only.`}><input type="number" min="0" className={inputCls} value={f.price} onChange={(e) => set('price', e.target.value)} /></FormField>
              </div>
              <FormField label="Description" right={<span>{f.description.length} / 3000 · at least 50 to publish</span>}><textarea rows={6} maxLength={3000} className={inputCls} value={f.description} onChange={(e) => set('description', e.target.value)} /></FormField>
              <FormField label="Free sample text" hint="Readers see this before buying." right={<span>{f.sampleText.length} / 20000</span>}><textarea rows={5} maxLength={20000} className={inputCls} value={f.sampleText} onChange={(e) => set('sampleText', e.target.value)} /></FormField>
            </fieldset>
            <Problems list={dirty ? problems : []} />
            {write && <div className="flex gap-2"><Btn disabled={!dirty || problems.length > 0 || busy} onClick={() => run(() => A.catalogue.update(id, body()), 'Saved')}><FiSave /> {busy ? 'Saving…' : 'Save changes'}</Btn>{dirty && <Btn variant="soft" onClick={() => setH(null)}>Discard</Btn>}</div>}
          </Sec>

          <Sec title="Cover and book files" sub={`An image becomes the cover (portrait 2:3, at least ${config?.selling.minCoverWidth ?? 1600} × ${config?.selling.minCoverHeight ?? 2400} px). An EPUB or PDF becomes the book file. A new file replaces the old one of the same format, even while live.`}>
            {files.map((x) => (
              <div key={x.id} className="flex items-center gap-3 rounded-xl bg-neutral-900 p-3">
                <span className="flex h-10 w-10 items-center justify-center rounded bg-red-950 text-red-400"><FiFileText /></span>
                <div className="min-w-0 flex-1"><b className="block truncate text-sm">{x.name}</b><span className="text-[10px] text-white/45">{x.kind} · {fmtBytes(x.sizeBytes)} · added {fmtDate(x.createdAt, false)}</span></div>
              </div>
            ))}
            {!files.length && <p className="text-xs text-white/40">No book files yet.</p>}
            <input ref={fileRef} type="file" accept=".jpg,.jpeg,.png,.webp,.epub,.pdf" className="hidden" onChange={(e) => { if (e.target.files[0]) upload(e.target.files[0]); e.target.value = ''; }} />
            <Btn variant="soft" disabled={!write || prog != null} onClick={() => fileRef.current?.click()}>{prog != null ? `Uploading ${prog}%` : 'Upload a cover or book file'}</Btn>
            {prog != null && <Bar percent={prog} />}
            <p className="text-[10px] text-white/35">Files are stored privately. There is no download link for admins yet (see the flags below).</p>
          </Sec>

          {b.reviews?.length > 0 && (
            <Sec title="Review history">
              {b.reviews.map((r) => (
                <div key={r.id} className="border-l-2 border-red-600 bg-neutral-900 px-3 py-2"><div className="flex justify-between gap-2 text-[10px]"><b>{r.decision.replace('_', ' ')} · {r.reviewer}</b><span className="text-white/40">{fmtDate(r.createdAt, true)}</span></div>{r.note && <p className="mt-1 text-xs text-white/70">{r.note}</p>}</div>
              ))}
            </Sec>
          )}
        </div>

        <div className="space-y-6 xl:col-span-4">
          <Card className="space-y-3 p-5">
            <span className={`${mono} text-white/45`}>Decision</span>
            {canApprove && (
              b.canPublish
                ? <p className="flex items-center gap-2 text-xs text-emerald-400"><FiCheckCircle /> Ready to publish.</p>
                : <div className="text-xs text-amber-200"><p className="font-bold">Cannot publish yet:</p><ul className="mt-1 list-disc space-y-1 pl-5 text-amber-100/80">{b.blockers.map((x) => <li key={x}>{x}</li>)}</ul></div>
            )}
            {canApprove && <Btn className="w-full" disabled={!can.write || !b.canPublish || busy} onClick={() => setDlg('approve')}>{b.status === 'UNPUBLISHED' ? 'Publish again' : 'Approve and publish'}</Btn>}
            {b.status === 'PENDING_REVIEW' && <Btn variant="soft" className="w-full" disabled={!can.write || busy} onClick={() => setDlg('changes')}>Send back for changes</Btn>}
            {b.status === 'LIVE' && <Btn variant="soft" className="w-full" disabled={!can.write || busy} onClick={() => setDlg('unpublish')}>Take off sale</Btn>}
            {!removed && <Btn variant="soft" className="w-full" disabled={!can.write || busy} onClick={() => setDlg('remove')}>Remove permanently</Btn>}
            {!canApprove && b.status !== 'LIVE' && !removed && <p className="text-[11px] text-white/40">{b.status === 'NEEDS_CHANGES' ? 'Waiting for the seller to fix it and submit again.' : 'A seller’s draft is not ready for review until they submit it.'}</p>}
          </Card>

          {sel ? (
            <Card className="space-y-2 p-5 text-xs">
              <span className={`${mono} text-white/45`}>Seller</span>
              <Link to={`/admin/publishing/sellers/${sel.id}`} className="block text-base font-bold hover:text-red-400">{sel.name}</Link>
              <div className="flex flex-wrap gap-2"><Tag map={SELLER_STATUS} value={sel.status} /><Tag map={KYC_STATUS} value={sel.kycStatus} /></div>
              {b.royalty && <p className="rounded-lg bg-neutral-900 p-3 leading-relaxed text-white/65">Commission {pct(b.royalty.commissionRate)}{b.royalty.isOverride ? ' (this seller’s own rate)' : ''}. Per sale at this price: seller gets <b className="text-white">{fmtKobo(b.royalty.sellerShareKobo)}</b>, Stonovah <b className="text-white">{fmtKobo(b.royalty.commissionKobo)}</b>.</p>}
            </Card>
          ) : <Card className="p-5 text-xs text-white/55"><span className={`${mono} text-white/45`}>Owner</span><p className="mt-2">Stonovah imprint. All revenue is Stonovah’s, and no payout is created.</p></Card>}
        </div>
      </div>

      <ErrorLine>{d.error}</ErrorLine>
      {dlg === 'approve' && <NoteModal title="Publish this book?" confirmLabel="Publish" onClose={() => setDlg(null)} onConfirm={async () => { const r = await run(() => A.catalogue.approve(id), 'Published'); if (r) setDlg(null); }}><p>It goes on sale in the store straight away{sel ? ', and the seller is told by notification and email' : ''}.</p></NoteModal>}
      {dlg === 'changes' && <NoteModal title="Send back for changes" label="What does the seller need to fix?" min={10} max={1000} confirmLabel="Send back" onClose={() => setDlg(null)} onConfirm={async (n) => { const r = await run(() => A.catalogue.requestChanges(id, n), 'Sent back to the seller'); if (r) setDlg(null); }}><p>The seller sees this note, is emailed it, and can edit and submit again.</p></NoteModal>}
      {dlg === 'unpublish' && <NoteModal title="Take this book off sale?" label="Reason (optional)" max={1000} confirmLabel="Take off sale" onClose={() => setDlg(null)} onConfirm={async (n) => { const r = await run(() => A.catalogue.unpublish(id, n || undefined), 'Taken off sale'); if (r) setDlg(null); }}><p>It leaves the store and any featured slot. Readers who already bought it keep their download links.</p></NoteModal>}
      {dlg === 'remove' && <NoteModal title="Remove this book permanently?" label="Reason" min={5} max={1000} confirmLabel="Remove" checkLabel="I understand a removed book cannot be edited or published again." onClose={() => setDlg(null)} onConfirm={async (n) => { const r = await run(() => A.catalogue.remove(id, n), 'Removed'); if (r) setDlg(null); }}><p>Existing orders are not changed. The seller is notified and emailed the reason.</p></NoteModal>}
    </>
  );
}