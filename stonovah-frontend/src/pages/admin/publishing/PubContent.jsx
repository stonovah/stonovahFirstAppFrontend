import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FiArrowUp, FiArrowDown, FiEdit2, FiPlus, FiSave, FiSend, FiTrash2, FiRotateCcw } from 'react-icons/fi';
import { Card, Pill, Btn, PageHeader, Modal } from '../ui';
import { FormField, Toggle, inputCls } from '../ui2';
import { useLoad, ErrorLine, ConfirmModal } from '../adminBits';
import { ago } from '../adminLive';
import { apiErrorMessage } from '../../../api/apiClient';
import { adminPublishingApi as A } from '../../../api/adminPublishing';
import { usePubAccess } from './usePubAccess';
import { mono } from './pubAdmin';
import { Sec, Problems } from './pubAdminKit';

/* ───────── FAQs (live as soon as you save) ───────── */
function FaqModal({ faq, onClose, onDone }) {
  const [f, setF] = useState({ question: faq?.question ?? '', answer: faq?.answer ?? '', category: faq?.category ?? '', visible: faq?.visible ?? true, pinned: faq?.pinned ?? false });
  const [busy, setBusy] = useState(false);
  const valid = f.question.trim().length >= 5 && f.answer.trim().length >= 5;
  const save = async () => {
    setBusy(true);
    try {
      const cat = f.category.trim();
      const body = { question: f.question.trim(), answer: f.answer.trim(), visible: f.visible, pinned: f.pinned, category: faq ? cat || null : cat || undefined };
      faq ? await A.faqs.update(faq.id, body) : await A.faqs.create(body);
      toast.success(faq ? 'Question updated' : 'Question added'); onDone();
    } catch (e) { toast.error(apiErrorMessage(e)); setBusy(false); }
  };
  return (
    <Modal open onClose={() => !busy && onClose()} width="max-w-xl">
      <div className="space-y-4 p-6">
        <div className="pr-10"><h2 className="text-xl font-black">{faq ? 'Edit question' : 'Add question'}</h2><p className="mt-1 text-[11px] text-white/45">FAQs go live on the website as soon as you save.</p></div>
        <FormField label="Category" hint="Optional, for example “IP & Rights” or “Royalties”."><input value={f.category} maxLength={40} onChange={(e) => setF({ ...f, category: e.target.value })} className={inputCls} /></FormField>
        <FormField label="Question" required right={<span>{f.question.length} / 300</span>}><textarea rows={2} maxLength={300} value={f.question} onChange={(e) => setF({ ...f, question: e.target.value })} className={inputCls} /></FormField>
        <FormField label="Answer" required right={<span>{f.answer.length} / 3000</span>}><textarea rows={6} maxLength={3000} value={f.answer} onChange={(e) => setF({ ...f, answer: e.target.value })} className={inputCls} /></FormField>
        <label className="flex cursor-pointer items-center gap-2 text-xs"><input type="checkbox" checked={f.visible} onChange={(e) => setF({ ...f, visible: e.target.checked })} className="accent-red-600" /> Visible on the website</label>
        <label className="flex cursor-pointer items-center gap-2 text-xs"><input type="checkbox" checked={f.pinned} onChange={(e) => setF({ ...f, pinned: e.target.checked })} className="accent-red-600" /> Pin to the top of the FAQ page</label>
        <div className="flex gap-2"><Btn variant="soft" disabled={busy} onClick={onClose}>Cancel</Btn><Btn disabled={!valid || busy} onClick={save}>{busy ? 'Saving…' : faq ? 'Save changes' : 'Add question'}</Btn></div>
      </div>
    </Modal>
  );
}

function Faqs({ can }) {
  const q = useLoad(() => A.faqs.list());
  const [dlg, setDlg] = useState(null);
  const rows = q.data ?? [];
  const act = async (fn, msg) => { try { await fn(); if (msg) toast.success(msg); q.reload(); } catch (e) { toast.error(apiErrorMessage(e)); } };
  const patch = (id, value) => q.setData((current = []) => current.map((r) => (r.id === id ? { ...r, ...value } : r)));
  const toggleVisible = async (r, visible) => {
    patch(r.id, { visible });
    try { await A.faqs.update(r.id, { visible }); q.reload(); }
    catch (e) { patch(r.id, { visible: r.visible }); toast.error(apiErrorMessage(e)); }
  };
  const togglePinned = async (r) => {
    const pinned = !r.pinned;
    patch(r.id, { pinned });
    try { await A.faqs.update(r.id, { pinned }); toast.success(pinned ? 'Pinned' : 'Unpinned'); q.reload(); }
    catch (e) { patch(r.id, { pinned: r.pinned }); toast.error(apiErrorMessage(e)); }
  };
  const move = (i, d) => { const ids = rows.map((r) => r.id); [ids[i], ids[i + d]] = [ids[i + d], ids[i]]; act(() => A.faqs.reorder(ids), 'Order saved'); };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-white/50">{rows.filter((r) => r.visible).length} of {rows.length} visible. Pinned questions always appear first on the website.</p>
        <Btn disabled={!can.write} onClick={() => setDlg({})}><FiPlus /> Add question</Btn>
      </div>
      <ErrorLine>{q.error}</ErrorLine>
      {q.data && !rows.length && <Card className="p-10 text-center text-sm text-white/40">No questions yet. The public FAQ page shows nothing until you add some.</Card>}
      {rows.map((r, i) => (
        <Card key={r.id} className={`space-y-2 p-5 ${r.visible ? '' : 'opacity-60'}`}>
          <div className="flex flex-wrap items-center gap-2">{r.pinned && <Pill tone="amber">Pinned</Pill>}{r.category && <Pill tone="red">{r.category}</Pill>}<Pill tone={r.visible ? 'green' : 'grey'}>{r.visible ? 'Visible' : 'Hidden'}</Pill></div>
          <b className="block text-base">{r.question}</b>
          <p className="line-clamp-3 whitespace-pre-line text-xs leading-relaxed text-white/55">{r.answer}</p>
          <div className="flex flex-wrap items-center gap-2 border-t border-white/5 pt-3">
            <Toggle on={r.visible} label="Visible" disabled={!can.write} onChange={(v) => toggleVisible(r, v)} />
            <Btn variant="soft" className="px-3 py-1.5" disabled={!can.write} onClick={() => togglePinned(r)}>{r.pinned ? 'Unpin' : 'Pin'}</Btn>
            <Btn variant="soft" className="px-3 py-1.5" disabled={!can.write} onClick={() => setDlg({ faq: r })}><FiEdit2 /> Edit</Btn>
            <Btn variant="soft" className="px-3 py-1.5" disabled={!can.write} onClick={() => setDlg({ rm: r })}><FiTrash2 /></Btn>
            <span className="ml-auto flex gap-1">
              <Btn variant="soft" className="px-2.5 py-1.5" disabled={!can.write || i === 0} onClick={() => move(i, -1)}><FiArrowUp /></Btn>
              <Btn variant="soft" className="px-2.5 py-1.5" disabled={!can.write || i === rows.length - 1} onClick={() => move(i, 1)}><FiArrowDown /></Btn>
            </span>
          </div>
        </Card>
      ))}
      {dlg && !dlg.rm && <FaqModal faq={dlg.faq} onClose={() => setDlg(null)} onDone={() => { setDlg(null); q.reload(); }} />}
      {dlg?.rm && <ConfirmModal open title="Delete this question?" confirmLabel="Delete" onClose={() => setDlg(null)} onConfirm={async () => { try { await A.faqs.remove(dlg.rm.id); toast.success('Deleted'); setDlg(null); q.reload(); } catch (e) { toast.error(apiErrorMessage(e)); } }}><p>It disappears from the website straight away.</p></ConfirmModal>}
    </div>
  );
}

/* ───────── landing content (draft, then publish) ───────── */
const CARD_KEYS = ['GHOSTWRITING', 'EBOOK_STORE', 'IDEA_TO_BOOK', 'EDITING', 'BOOK_DESIGN'];
const CARD_LABEL = { GHOSTWRITING: 'Ghostwriting', EBOOK_STORE: 'Ebook Store', IDEA_TO_BOOK: 'Idea to Book', EDITING: 'Editing', BOOK_DESIGN: 'Book Design' };
const blankCard = (key) => ({ key, slug: key.toLowerCase().replace(/_/g, '-'), desk: '', name: '', kicker: '', summary: '', href: key === 'EBOOK_STORE' ? '/publishing/store' : `/publishing/${key.toLowerCase().replace(/_/g, '-')}` });

const toForm = (e) => ({
  hero: { eyebrow: e.hero?.eyebrow ?? '', headline: e.hero?.headline ?? '', subtext: e.hero?.subtext ?? '', primaryCtaLabel: e.hero?.primaryCtaLabel ?? '', secondaryCtaLabel: e.hero?.secondaryCtaLabel ?? '' },
  banner: { eyebrow: e.banner?.eyebrow ?? '', headline: e.banner?.headline ?? '', body: e.banner?.body ?? '', ctaLabel: e.banner?.ctaLabel ?? '' },
  cards: CARD_KEYS.map((k) => {
    const c = (e.serviceCards || []).find((x) => x.key === k);
    return c ? { key: k, slug: c.slug ?? '', desk: c.desk ?? '', name: c.name ?? '', kicker: c.kicker ?? '', summary: c.summary ?? '', href: c.href ?? '' } : blankCard(k);
  }),
});

function toBody(f) {
  const errors = [];
  const need = (v, max, label) => { const s = v.trim(); if (!s) errors.push(`${label} is required`); else if (s.length > max) errors.push(`${label} is over ${max} characters`); return s; };
  const opt = (v, max, label) => { const s = v.trim(); if (s.length > max) errors.push(`${label} is over ${max} characters`); return s; };
  const hero = { eyebrow: opt(f.hero.eyebrow, 80, 'Hero eyebrow'), headline: need(f.hero.headline, 80, 'Hero headline'), subtext: need(f.hero.subtext, 220, 'Hero text'), primaryCtaLabel: need(f.hero.primaryCtaLabel, 40, 'Hero primary button'), secondaryCtaLabel: need(f.hero.secondaryCtaLabel, 40, 'Hero secondary button') };
  const banner = { eyebrow: opt(f.banner.eyebrow, 80, 'Banner eyebrow'), headline: need(f.banner.headline, 120, 'Banner headline'), body: need(f.banner.body, 300, 'Banner text'), ctaLabel: need(f.banner.ctaLabel, 40, 'Banner button') };
  const serviceCards = f.cards.map((c) => {
    const n = CARD_LABEL[c.key];
    if (!/^(\/|https?:\/\/)\S*$/.test(c.href.trim())) errors.push(`${n}: the link must start with / or https://`);
    return { key: c.key, slug: need(c.slug, 60, `${n} slug`), desk: opt(c.desk, 20, `${n} desk label`), name: need(c.name, 60, `${n} name`), kicker: opt(c.kicker, 60, `${n} kicker`), summary: need(c.summary, 220, `${n} summary`), href: c.href.trim() };
  });
  return { errors, sections: { hero, banner, serviceCards } };
}

const Count = ({ v, max }) => <span className={v.length > max ? 'text-red-400' : ''}>{v.length} / {max}</span>;

function Landing({ can }) {
  const c = useLoad(() => A.content.get());
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dlg, setDlg] = useState(null);
  const d = c.data;
  useEffect(() => { if (d) setF(toForm(d.editor)); }, [d]);
  if (!f) return c.error ? <ErrorLine>{c.error}</ErrorLine> : <p className="font-mono text-xs font-bold">LOADING…</p>;

  const cur = toBody(f);
  const saved = toBody(toForm(d.editor)).sections;
  const changedKeys = Object.keys(cur.sections).filter((k) => JSON.stringify(cur.sections[k]) !== JSON.stringify(saved[k]));
  const dirty = changedKeys.length > 0;
  const off = !can.write;
  const sethero = (k, v) => setF((p) => ({ ...p, hero: { ...p.hero, [k]: v } }));
  const setban = (k, v) => setF((p) => ({ ...p, banner: { ...p.banner, [k]: v } }));
  const setcard = (i, k, v) => setF((p) => ({ ...p, cards: p.cards.map((x, n) => (n === i ? { ...x, [k]: v } : x)) }));
  const run = async (fn, ok) => { setBusy(true); try { await fn(); if (ok) toast.success(ok); c.reload(); } catch (e) { toast.error(apiErrorMessage(e)); } setBusy(false); };
  const sendChanged = () => A.content.saveDraft(Object.fromEntries(changedKeys.map((k) => [k, cur.sections[k]])));
  const save = () => run(sendChanged, 'Draft saved');
  const publish = () => run(async () => { if (dirty) await sendChanged(); await A.content.publish(); }, 'Published. The website now shows this content.');
  const canPublish = can.write && !cur.errors.length && (dirty || d.hasDraft);
  const inp = (val, onChange, extra = {}) => <input value={val} disabled={off} onChange={(e) => onChange(e.target.value)} className={inputCls} {...extra} />;

  return (
    <div className="space-y-6">
      <Card className="flex flex-wrap items-center justify-between gap-4 border-l-4 border-l-red-600 p-5">
        <div className="space-y-1">
          <div className="flex flex-wrap gap-2"><Pill tone="green">Version {d.version} live</Pill>{d.hasDraft && <Pill tone="amber">Saved draft not published</Pill>}{dirty && <Pill tone="red">Unsaved changes</Pill>}</div>
          <p className="text-xs text-white/50">{d.publishedAt ? `Published ${ago(d.publishedAt)}${d.publishedByEmail ? ` by ${d.publishedByEmail}` : ''}` : 'Never published. The website uses its built-in text.'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Btn variant="soft" disabled={!can.write || busy || !d.hasDraft} onClick={() => setDlg('discard')}><FiRotateCcw /> Discard draft</Btn>
          <Btn variant="soft" disabled={!can.write || !dirty || busy} onClick={save}><FiSave /> Save draft</Btn>
          <Btn disabled={!canPublish || busy} onClick={publish}><FiSend /> Publish</Btn>
        </div>
      </Card>
      <Problems list={cur.errors} />
      {!can.write && <p className="text-[11px] text-white/40">You have read-only access to Publishing.</p>}

      <Sec title="Hero" sub="The top of the Publishing home page.">
        <FormField label="Eyebrow" right={<Count v={f.hero.eyebrow} max={80} />}>{inp(f.hero.eyebrow, (v) => sethero('eyebrow', v), { maxLength: 80 })}</FormField>
        <FormField label="Headline" required right={<Count v={f.hero.headline} max={80} />}>{inp(f.hero.headline, (v) => sethero('headline', v), { maxLength: 80 })}</FormField>
        <FormField label="Text" required right={<Count v={f.hero.subtext} max={220} />}><textarea rows={3} maxLength={220} disabled={off} value={f.hero.subtext} onChange={(e) => sethero('subtext', e.target.value)} className={inputCls} /></FormField>
        <div className="grid gap-3 md:grid-cols-2">
          <FormField label="Primary button" required>{inp(f.hero.primaryCtaLabel, (v) => sethero('primaryCtaLabel', v), { maxLength: 40 })}</FormField>
          <FormField label="Secondary button" required>{inp(f.hero.secondaryCtaLabel, (v) => sethero('secondaryCtaLabel', v), { maxLength: 40 })}</FormField>
        </div>
      </Sec>

      <Sec title="Service cards" sub="The five publishing desks. Their order and pages are fixed. You can change their wording.">
        {f.cards.map((cd, i) => (
          <div key={cd.key} className="space-y-2 rounded-lg bg-neutral-950 p-4">
            <span className={`${mono} text-red-400`}>{CARD_LABEL[cd.key]}</span>
            <div className="grid gap-2 md:grid-cols-[1fr_120px_1fr]">
              {inp(cd.name, (v) => setcard(i, 'name', v), { maxLength: 60, placeholder: 'Name' })}
              {inp(cd.desk, (v) => setcard(i, 'desk', v), { maxLength: 20, placeholder: 'Desk 01' })}
              {inp(cd.kicker, (v) => setcard(i, 'kicker', v), { maxLength: 60, placeholder: 'Short label' })}
            </div>
            <textarea rows={2} maxLength={220} disabled={off} value={cd.summary} placeholder="Summary" onChange={(e) => setcard(i, 'summary', e.target.value)} className={inputCls} />
            <FormField label="Link" hint="Required by the server, but the website opens each desk’s own page whatever you type here.">{inp(cd.href, (v) => setcard(i, 'href', v), { maxLength: 200 })}</FormField>
          </div>
        ))}
      </Sec>

      <Sec title="Call-to-action banner" sub="The band near the bottom of the Publishing home page.">
        <FormField label="Eyebrow" right={<Count v={f.banner.eyebrow} max={80} />}>{inp(f.banner.eyebrow, (v) => setban('eyebrow', v), { maxLength: 80 })}</FormField>
        <FormField label="Headline" required right={<Count v={f.banner.headline} max={120} />}>{inp(f.banner.headline, (v) => setban('headline', v), { maxLength: 120 })}</FormField>
        <FormField label="Text" required right={<Count v={f.banner.body} max={300} />}><textarea rows={3} maxLength={300} disabled={off} value={f.banner.body} onChange={(e) => setban('body', e.target.value)} className={inputCls} /></FormField>
        <FormField label="Button label" required>{inp(f.banner.ctaLabel, (v) => setban('ctaLabel', v), { maxLength: 40 })}</FormField>
      </Sec>

      {dlg === 'discard' && <ConfirmModal open title="Discard the saved draft?" confirmLabel="Discard" onClose={() => setDlg(null)} onConfirm={async () => { try { await A.content.discardDraft(); toast.success('Draft discarded'); setDlg(null); c.reload(); } catch (e) { toast.error(apiErrorMessage(e)); } }}><p>The form returns to the live version. Anything you typed and did not save is lost too.</p></ConfirmModal>}
    </div>
  );
}

export default function PubContent() {
  const { can } = usePubAccess();
  const [tab, setTab] = useState('faq');
  return (
    <>
      <PageHeader eyebrow="WEBSITE" title="FAQ & content" desc="The questions readers see, and the wording of the Publishing home page." />
      <div className="flex gap-2">
        {[['faq', 'FAQs'], ['landing', 'Home page content']].map(([k, l]) => <button key={k} type="button" onClick={() => setTab(k)} className={`cursor-pointer rounded-lg px-4 py-2.5 text-xs font-bold ${tab === k ? 'bg-red-600' : 'bg-neutral-900 text-neutral-300 hover:bg-neutral-800'}`}>{l}</button>)}
      </div>
      {tab === 'faq' ? <Faqs can={can} /> : <Landing can={can} />}
    </>
  );
}