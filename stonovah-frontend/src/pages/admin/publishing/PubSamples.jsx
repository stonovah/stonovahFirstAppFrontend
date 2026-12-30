import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { FiArrowUp, FiArrowDown, FiEdit2, FiPlus, FiTrash2, FiSave } from 'react-icons/fi';
import { Card, Pill, Btn, PageHeader, Modal, Img } from '../ui';
import { FormField, Toggle, Select, inputCls } from '../ui2';
import { useLoad, ErrorLine, ConfirmModal } from '../adminBits';
import { apiErrorMessage } from '../../../api/apiClient';
import { adminPublishingApi as A } from '../../../api/adminPublishing';
import { fmtKobo } from './pubLive';
import { usePubAccess } from './usePubAccess';
import { mono } from './pubAdmin';

const CATS = [['ALL', 'All'], ['COVER', 'Covers'], ['INTERIOR', 'Interior layouts'], ['PRINT', 'Print & binding']];
const CAT_OPTS = CATS.slice(1).map(([value, label]) => ({ value, label }));
const OK_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function SampleModal({ sample, onClose, onDone }) {
  const [f, setF] = useState({ title: sample?.title ?? '', category: sample?.category ?? 'COVER', clientLabel: sample?.clientLabel ?? '', detail: sample?.detail ?? '', visible: sample?.visible ?? true });
  const [file, setFile] = useState(null);
  const [fileErr, setFileErr] = useState('');
  const [busy, setBusy] = useState(false);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : sample?.imageUrl ?? null), [file, sample]);
  useEffect(() => () => { if (file && preview) URL.revokeObjectURL(preview); }, [file, preview]);

  const pick = (x) => {
    if (!x) return;
    if (!OK_TYPES.includes(x.type)) return setFileErr('Use a JPG, PNG or WebP image.');
    if (x.size > 15 * 1048576) return setFileErr('The image is over 15 MB.');
    setFileErr(''); setFile(x);
  };
  const valid = f.title.trim() && (sample || file);
  const go = async () => {
    setBusy(true);
    try {
      if (sample) await A.samples.update(sample.id, { title: f.title.trim(), category: f.category, clientLabel: f.clientLabel.trim(), detail: f.detail.trim(), visible: f.visible }, file || undefined);
      else await A.samples.create({ title: f.title.trim(), category: f.category, ...(f.clientLabel.trim() ? { clientLabel: f.clientLabel.trim() } : {}), ...(f.detail.trim() ? { detail: f.detail.trim() } : {}), visible: f.visible }, file);
      toast.success(sample ? 'Sample updated' : 'Sample added'); onDone();
    } catch (e) { toast.error(apiErrorMessage(e)); setBusy(false); }
  };
  return (
    <Modal open onClose={() => !busy && onClose()} width="max-w-xl">
      <div className="space-y-4 p-6">
        <div className="pr-10"><h2 className="text-xl font-black">{sample ? 'Edit sample' : 'Add design sample'}</h2><p className="mt-1 text-[11px] text-white/45">Samples go live in the Book Design gallery as soon as you save.</p></div>
        <div className="flex items-start gap-4">
          <div className="aspect-[4/5] w-28 shrink-0 overflow-hidden rounded-lg bg-white/[0.05]">{preview && <img src={preview} alt="" className="h-full w-full object-cover" />}</div>
          <div className="space-y-2">
            <input type="file" accept=".jpg,.jpeg,.png,.webp" onChange={(e) => { pick(e.target.files[0]); e.target.value = ''; }} className="text-xs" />
            <p className="text-[10px] text-white/40">JPG, PNG or WebP, up to 15 MB.{sample ? ' Leave empty to keep the current image.' : ''}</p>
            {fileErr && <p className="text-[10px] font-semibold text-red-400">{fileErr}</p>}
          </div>
        </div>
        <FormField label="Title" required><input value={f.title} maxLength={120} onChange={(e) => setF({ ...f, title: e.target.value })} className={inputCls} /></FormField>
        <FormField label="Category" required><Select value={f.category} onChange={(v) => setF({ ...f, category: v })} options={CAT_OPTS} /></FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Client label" hint="e.g. Private client"><input value={f.clientLabel} maxLength={120} onChange={(e) => setF({ ...f, clientLabel: e.target.value })} className={inputCls} /></FormField>
          <FormField label="Detail" hint="e.g. Matte hardback concept"><input value={f.detail} maxLength={200} onChange={(e) => setF({ ...f, detail: e.target.value })} className={inputCls} /></FormField>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-xs"><input type="checkbox" checked={f.visible} onChange={(e) => setF({ ...f, visible: e.target.checked })} className="accent-red-600" /> Visible on the website</label>
        <div className="flex gap-2"><Btn variant="soft" disabled={busy} onClick={onClose}>Cancel</Btn><Btn disabled={!valid || busy} onClick={go}>{busy ? 'Saving…' : sample ? 'Save changes' : 'Add sample'}</Btn></div>
      </div>
    </Modal>
  );
}

function Samples({ can }) {
  const q = useLoad(() => A.samples.list());
  const [cat, setCat] = useState('ALL');
  const [dlg, setDlg] = useState(null);
  const all = q.data?.data ?? [];
  const counts = q.data?.counts ?? {};
  const rows = cat === 'ALL' ? all : all.filter((s) => s.category === cat);
  const act = async (fn, msg) => { try { await fn(); if (msg) toast.success(msg); q.reload(); } catch (e) { toast.error(apiErrorMessage(e)); } };
  const patch = (id, visible) => q.setData((current) => ({ ...current, data: (current?.data ?? []).map((s) => (s.id === id ? { ...s, visible } : s)) }));
  const toggleVisible = async (s, visible) => {
    patch(s.id, visible);
    try { await A.samples.update(s.id, { visible }); q.reload(); }
    catch (e) { patch(s.id, s.visible); toast.error(apiErrorMessage(e)); }
  };
  const move = (id, d) => {
    const ids = all.map((s) => s.id); const i = ids.indexOf(id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    act(() => A.samples.reorder(ids), 'Order saved');
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">{CATS.map(([k, l]) => <button key={k} type="button" onClick={() => setCat(k)} className={`cursor-pointer rounded-md px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider ${cat === k ? 'bg-red-600 text-white' : 'bg-white/[0.05] text-white/60 hover:text-white'}`}>{l} ({counts[k] ?? 0})</button>)}</div>
        <Btn disabled={!can.write} onClick={() => setDlg({})}><FiPlus /> Add sample</Btn>
      </div>
      {cat !== 'ALL' && <p className="text-[11px] text-white/40">Ordering is shared by all categories, so switch to “All” to move samples.</p>}
      <ErrorLine>{q.error}</ErrorLine>
      {q.data && !rows.length && <Card className="p-10 text-center text-sm text-white/40">No samples here yet. The gallery on the Book Design page stays hidden until you add some.</Card>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {rows.map((s) => (
          <Card key={s.id} className={`overflow-hidden ${s.visible ? '' : 'opacity-60'}`}>
            <Img src={s.imageUrl} alt={s.title} className="aspect-[4/5] w-full object-cover" />
            <div className="space-y-2 p-4">
              <div className="flex flex-wrap gap-1.5"><Pill tone="red">{s.category}</Pill>{!s.visible && <Pill>Hidden</Pill>}</div>
              <b className="block">{s.title}</b>
              {(s.clientLabel || s.detail) && <p className="text-[11px] text-white/45">{[s.clientLabel, s.detail].filter(Boolean).join(' · ')}</p>}
              <div className="flex flex-wrap items-center gap-1.5 border-t border-white/5 pt-3">
                <Toggle on={s.visible} label="Visible" disabled={!can.write} onChange={(v) => toggleVisible(s, v)} />
                <Btn variant="soft" className="px-2.5 py-1.5" disabled={!can.write} onClick={() => setDlg({ sample: s })}><FiEdit2 /></Btn>
                <Btn variant="soft" className="px-2.5 py-1.5" disabled={!can.write} onClick={() => setDlg({ rm: s })}><FiTrash2 /></Btn>
                {cat === 'ALL' && <span className="ml-auto flex gap-1"><Btn variant="soft" className="px-2 py-1.5" disabled={!can.write || all[0]?.id === s.id} onClick={() => move(s.id, -1)}><FiArrowUp /></Btn><Btn variant="soft" className="px-2 py-1.5" disabled={!can.write || all[all.length - 1]?.id === s.id} onClick={() => move(s.id, 1)}><FiArrowDown /></Btn></span>}
              </div>
            </div>
          </Card>
        ))}
      </div>
      {dlg && !dlg.rm && <SampleModal sample={dlg.sample} onClose={() => setDlg(null)} onDone={() => { setDlg(null); q.reload(); }} />}
      {dlg?.rm && <ConfirmModal open title="Delete this sample?" confirmLabel="Delete" onClose={() => setDlg(null)} onConfirm={async () => { try { await A.samples.remove(dlg.rm.id); toast.success('Deleted'); setDlg(null); q.reload(); } catch (e) { toast.error(apiErrorMessage(e)); } }}><p>“{dlg.rm.title}” disappears from the gallery straight away.</p></ConfirmModal>}
    </div>
  );
}

/* ───────── featured books: 6 slots ───────── */
function FeaturedBooks({ can }) {
  const f = useLoad(() => A.featured.get());
  const live = useLoad(() => A.catalogue.list({ tab: 'live', sort: 'title', limit: 100 }).then((r) => r));
  const [slots, setSlots] = useState(null);
  const [busy, setBusy] = useState(false);
  const initial = useMemo(() => (f.data ? Array.from({ length: 6 }, (_, i) => { const s = f.data.books.find((b) => b.slot === i + 1); return { bookId: s?.book.id ?? '', badge: s?.badge ?? '' }; }) : null), [f.data]);
  useEffect(() => { if (initial) setSlots(initial); }, [initial]);
  if (!slots) return f.error ? <ErrorLine>{f.error}</ErrorLine> : <p className="font-mono text-xs font-bold">LOADING…</p>;

  const liveRows = live.data?.data ?? [];
  const byId = new Map([...(f.data.books.map((b) => [b.book.id, b.book])), ...liveRows.map((b) => [b.id, b])]);
  const options = [{ value: '', label: 'Empty slot' }, ...[...byId.values()].map((b) => ({ value: b.id, label: `${b.title}, ${b.authorName}${b.status && b.status !== 'LIVE' ? ' (not live)' : ''}` }))];
  const picked = slots.map((s) => s.bookId).filter(Boolean);
  const dup = new Set(picked).size !== picked.length;
  const dirty = JSON.stringify(slots) !== JSON.stringify(initial);
  const set = (i, p) => setSlots(slots.map((s, n) => (n === i ? { ...s, ...p } : s)));
  const save = async () => {
    setBusy(true);
    try { await A.featured.setBooks({ slots: slots.map((s, i) => (s.bookId ? { slot: i + 1, bookId: s.bookId, ...(s.badge.trim() ? { badge: s.badge.trim() } : {}) } : null)).filter(Boolean) }); toast.success('Featured books saved'); f.reload(); }
    catch (e) { toast.error(apiErrorMessage(e)); }
    setBusy(false);
  };
  return (
    <div className="space-y-4">
      <p className="text-xs text-white/50">Up to six live books shown on the Publishing home page, in slot order. Taking a book off sale removes it from its slot automatically.</p>
      <ErrorLine>{f.error || live.error}</ErrorLine>
      {liveRows.length >= 100 && <p className="text-[11px] text-amber-300">Only the first 100 live titles (A to Z) are listed here.</p>}
      {slots.map((s, i) => {
        const b = byId.get(s.bookId);
        return (
          <Card key={i} className="flex flex-wrap items-center gap-3 p-4">
            <span className={`${mono} w-14 shrink-0 text-red-400`}>Slot {i + 1}</span>
            <div className="h-16 w-11 shrink-0 overflow-hidden rounded bg-white/[0.05]">{b?.coverUrl && <img src={b.coverUrl} alt="" className="h-full w-full object-cover" />}</div>
            <div className="min-w-60 flex-1"><Select value={s.bookId} disabled={!can.write} onChange={(v) => set(i, { bookId: v })} options={options} />{b && <p className="mt-1 text-[10px] text-white/40">{fmtKobo(b.priceKobo)}</p>}</div>
            <input value={s.badge} disabled={!can.write || !s.bookId} maxLength={40} placeholder="Badge, e.g. Editor’s pick" onChange={(e) => set(i, { badge: e.target.value })} className={`${inputCls} w-56`} />
            <Btn variant="soft" className="px-3" disabled={!can.write || !s.bookId} onClick={() => set(i, { bookId: '', badge: '' })}><FiTrash2 /></Btn>
          </Card>
        );
      })}
      {dup && <p className="text-xs text-red-400">A book can only be featured once.</p>}
      <div className="flex gap-2"><Btn disabled={!can.write || !dirty || dup || busy} onClick={save}><FiSave /> {busy ? 'Saving…' : 'Save featured books'}</Btn>{dirty && <Btn variant="soft" onClick={() => setSlots(initial)}>Discard</Btn>}</div>
    </div>
  );
}

/* ───────── featured authors ───────── */
function FeaturedAuthors({ can }) {
  const f = useLoad(() => A.featured.get());
  const sellers = useLoad(() => A.sellers.list({ status: 'ACTIVE', limit: 100 }));
  const [list, setList] = useState(null);
  const [adding, setAdding] = useState('');
  const [busy, setBusy] = useState(false);
  const initial = useMemo(() => (f.data ? f.data.authors.map((a) => ({ sellerId: a.sellerId, name: a.name, photoUrl: a.photoUrl, quote: a.quote ?? '', visible: a.visible, active: a.active })) : null), [f.data]);
  useEffect(() => { if (initial) setList(initial); }, [initial]);
  if (!list) return f.error ? <ErrorLine>{f.error}</ErrorLine> : <p className="font-mono text-xs font-bold">LOADING…</p>;

  const pool = (sellers.data?.data ?? []).filter((s) => !list.some((x) => x.sellerId === s.id));
  const dirty = JSON.stringify(list) !== JSON.stringify(initial);
  const set = (i, p) => setList(list.map((x, n) => (n === i ? { ...x, ...p } : x)));
  const swap = (i, d) => { const a = [...list]; [a[i], a[i + d]] = [a[i + d], a[i]]; setList(a); };
  const add = () => { const s = (sellers.data?.data ?? []).find((x) => x.id === adding); if (s) { setList([...list, { sellerId: s.id, name: s.name, photoUrl: s.photoUrl, quote: '', visible: true, active: true }]); setAdding(''); } };
  const save = async () => {
    setBusy(true);
    try { await A.featured.setAuthors({ authors: list.map((x) => ({ sellerId: x.sellerId, visible: x.visible, ...(x.quote.trim() ? { quote: x.quote.trim() } : {}) })) }); toast.success('Featured authors saved'); f.reload(); }
    catch (e) { toast.error(apiErrorMessage(e)); }
    setBusy(false);
  };
  return (
    <div className="space-y-4">
      <p className="text-xs text-white/50">Up to six active sellers, in the order below. A short quote appears with each.</p>
      <ErrorLine>{f.error || sellers.error}</ErrorLine>
      {list.map((a, i) => (
        <Card key={a.sellerId} className={`space-y-3 p-4 ${a.active ? '' : 'border-amber-500/30'}`}>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/[0.05] font-black text-red-500">{a.photoUrl ? <img src={a.photoUrl} alt="" className="h-full w-full object-cover" /> : a.name?.[0]}</div>
            <div className="min-w-0 flex-1"><b>{a.name}</b>{!a.active && <p className="text-[10px] text-amber-300">This seller is no longer active, so they are hidden from the website.</p>}</div>
            <Toggle on={a.visible} label="Visible" disabled={!can.write} onChange={(v) => set(i, { visible: v })} />
            <Btn variant="soft" className="px-2.5 py-1.5" disabled={!can.write || i === 0} onClick={() => swap(i, -1)}><FiArrowUp /></Btn>
            <Btn variant="soft" className="px-2.5 py-1.5" disabled={!can.write || i === list.length - 1} onClick={() => swap(i, 1)}><FiArrowDown /></Btn>
            <Btn variant="soft" className="px-2.5 py-1.5" disabled={!can.write} onClick={() => setList(list.filter((_, n) => n !== i))}><FiTrash2 /></Btn>
          </div>
          <FormField label="Quote (optional)" right={<span>{a.quote.length} / 280</span>}><textarea rows={2} maxLength={280} disabled={!can.write} value={a.quote} onChange={(e) => set(i, { quote: e.target.value })} className={inputCls} /></FormField>
        </Card>
      ))}
      {list.length < 6 && can.write && (
        <div className="flex flex-wrap items-center gap-2"><div className="w-72"><Select value={adding} onChange={setAdding} placeholder="Add an author…" options={pool.map((s) => ({ value: s.id, label: s.name }))} /></div><Btn variant="soft" disabled={!adding} onClick={add}><FiPlus /> Add</Btn></div>
      )}
      <div className="flex gap-2"><Btn disabled={!can.write || !dirty || busy} onClick={save}><FiSave /> {busy ? 'Saving…' : 'Save featured authors'}</Btn>{dirty && <Btn variant="soft" onClick={() => setList(initial)}>Discard</Btn>}</div>
    </div>
  );
}

export default function PubSamples() {
  const { can } = usePubAccess();
  const [tab, setTab] = useState('samples');
  return (
    <>
      <PageHeader eyebrow="WEBSITE" title="Samples & featured" desc="The Book Design gallery, and the books and authors shown on the Publishing home page." />
      <div className="flex flex-wrap gap-2">
        {[['samples', 'Design samples'], ['books', 'Featured books'], ['authors', 'Featured authors']].map(([k, l]) => <button key={k} type="button" onClick={() => setTab(k)} className={`cursor-pointer rounded-lg px-4 py-2.5 text-xs font-bold ${tab === k ? 'bg-red-600' : 'bg-neutral-900 text-neutral-300 hover:bg-neutral-800'}`}>{l}</button>)}
      </div>
      {tab === 'samples' && <Samples can={can} />}
      {tab === 'books' && <FeaturedBooks can={can} />}
      {tab === 'authors' && <FeaturedAuthors can={can} />}
    </>
  );
}