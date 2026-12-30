import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiArrowLeft, FiCopy, FiDownload, FiEdit2, FiLink2, FiPlus, FiSave, FiSend, FiTrash2 } from 'react-icons/fi';
import { Card, Pill, Btn, Modal } from '../ui';
import { FormField, inputCls, Select } from '../ui2';
import { useLoad, ErrorLine, ConfirmModal } from '../adminBits';
import { fmtDate, ago } from '../adminLive';
import { apiErrorMessage } from '../../../api/apiClient';
import { downloadBlob } from '../../../api/pubHttp';
import { adminPublishingApi as A } from '../../../api/adminPublishing';
import { usePubAccess } from './usePubAccess';
import { mono, ngn, nairaStr, d10, QUOTE_STATUS, REQ_STATUS, pct } from './pubAdmin';
import { Tag, useStaffOptions } from './pubAdminBits';
import { confirmDialog } from '../../../components/ConfirmDialog';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function ItemModal({ id, item, onClose, onDone }) {
  const [f, setF] = useState({ title: item?.title ?? '', description: item?.description ?? '', quantity: item?.quantity ?? '', value: item ? nairaStr(item.valueKobo) : '' });
  const [busy, setBusy] = useState(false);
  const valid = f.title.trim() && f.value !== '' && Number(f.value) >= 0;
  const go = async () => {
    setBusy(true);
    try {
      if (item) await A.quotes.updateItem(id, item.id, { title: f.title.trim(), description: f.description.trim() || null, quantity: f.quantity.trim() || null, value: Number(f.value) });
      else await A.quotes.addItem(id, { title: f.title.trim(), ...(f.description.trim() ? { description: f.description.trim() } : {}), ...(f.quantity.trim() ? { quantity: f.quantity.trim() } : {}), value: Number(f.value) });
      toast.success(item ? 'Line item updated' : 'Line item added'); onDone();
    } catch (e) { toast.error(apiErrorMessage(e)); setBusy(false); }
  };
  return (
    <Modal open onClose={() => !busy && onClose()} width="max-w-xl">
      <div className="space-y-4 p-6">
        <h2 className="pr-10 text-xl font-black">{item ? 'Edit line item' : 'Add line item'}</h2>
        <FormField label="Title" required><input className={inputCls} maxLength={160} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></FormField>
        <FormField label="Description"><textarea rows={3} className={inputCls} maxLength={1500} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Quantity (text)" hint="For example “1 pkg” or “12 chapters”"><input className={inputCls} maxLength={40} value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} /></FormField>
          <FormField label="Value (₦)" required><input type="number" min="0" className={inputCls} value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></FormField>
        </div>
        <div className="flex gap-2"><Btn variant="soft" disabled={busy} onClick={onClose}>Cancel</Btn><Btn disabled={!valid || busy} onClick={go}>{busy ? 'Saving…' : item ? 'Save changes' : 'Add item'}</Btn></div>
      </div>
    </Modal>
  );
}

function SentModal({ res, onClose }) {
  const copy = async () => { try { await navigator.clipboard.writeText(res.link); toast.success('Link copied'); } catch { toast.error('Could not copy'); } };
  return (
    <Modal open onClose={onClose} width="max-w-lg">
      <div className="space-y-4 p-6">
        <h2 className="pr-10 text-xl font-black">{res.emailSent ? 'Quote sent' : 'Quote ready, email not sent'}</h2>
        <p className="text-xs leading-relaxed text-white/65">{res.emailSent ? 'The client has been emailed the PDF and a private link to review and respond.' : 'The email could not be delivered. The quote is marked Sent, so copy the link below and send it to the client yourself.'}</p>
        <div className="break-all rounded-lg bg-neutral-900 p-3 font-mono text-[11px]">{res.link}</div>
        <p className="text-[10px] text-white/40">This link is shown once. Sending again creates a new link and the old one stops working.</p>
        <div className="flex gap-2"><Btn variant="soft" onClick={onClose}>Close</Btn><Btn onClick={copy}><FiCopy /> Copy link</Btn></div>
      </div>
    </Modal>
  );
}

function Editor({ q, reload }) {
  const navigate = useNavigate();
  const { can } = usePubAccess();
  const staff = useStaffOptions();
  const editable = q.editable && can.write;
  const [dlg, setDlg] = useState(null);
  const [sent, setSent] = useState(null);
  const [busy, setBusy] = useState(false);
  const [orig] = useState(() => ({
    title: q.title, clientName: q.client.name, clientEmail: q.client.email, leadId: q.lead?.id ?? '', validUntil: d10(q.validUntil),
    revisionRounds: String(q.revisionRounds), vatPct: String(Math.round(q.vatRate * 10000) / 100), deliveryWeeks: String(q.terms.deliveryWeeks ?? ''),
    phases: q.terms.phases.map((p) => ({ label: p.label, startWeek: String(p.startWeek), endWeek: String(p.endWeek) })),
    formats: q.terms.handoverFormats.join(', '), pay: q.paymentStructure.map((t) => ({ label: t.label, pct: String(t.pct) })),
  }));
  const [h, setH] = useState(orig);
  const set = (k, v) => setH((p) => ({ ...p, [k]: v }));
  const same = (k) => JSON.stringify(h[k]) === JSON.stringify(orig[k]);

  const paySum = h.pay.reduce((n, t) => n + (Number(t.pct) || 0), 0);
  const payOk = Math.round(paySum * 100) === 10000 && h.pay.every((t) => t.label.trim() && Number(t.pct) >= 1);
  const int = (v, lo, hi) => /^\d+$/.test(String(v)) && Number(v) >= lo && Number(v) <= hi;
  const phasesOk = h.phases.every((p) => p.label.trim() && int(p.startWeek, 1, 104) && int(p.endWeek, 1, 104) && Number(p.endWeek) >= Number(p.startWeek));
  const weeksOk = h.deliveryWeeks === '' || int(h.deliveryWeeks, 1, 104);
  const vatOk = h.vatPct === '' || (Number(h.vatPct) >= 0 && Number(h.vatPct) <= 30);
  const fieldsOk = h.title.trim() && h.clientName.trim() && EMAIL.test(h.clientEmail.trim()) && int(h.revisionRounds, 0, 10) && vatOk && weeksOk && phasesOk && payOk;

  const body = () => {
    const b = {};
    if (!same('title')) b.title = h.title.trim();
    if (!same('clientName')) b.clientName = h.clientName.trim();
    if (!same('clientEmail')) b.clientEmail = h.clientEmail.trim();
    if (!same('leadId')) b.leadId = h.leadId || null;
    if (!same('validUntil') && h.validUntil) b.validUntil = h.validUntil;
    if (!same('revisionRounds')) b.revisionRounds = Number(h.revisionRounds);
    if (!same('vatPct')) b.vatRate = h.vatPct === '' ? null : Number(h.vatPct) / 100;
    if (!same('pay')) b.paymentStructure = h.pay.map((t) => ({ label: t.label.trim(), pct: Number(t.pct) }));
    if (!same('deliveryWeeks') || !same('phases') || !same('formats')) {
      b.terms = {
        phases: h.phases.map((p) => ({ label: p.label.trim(), startWeek: Number(p.startWeek), endWeek: Number(p.endWeek) })),
        handoverFormats: h.formats.split(',').map((x) => x.trim()).filter(Boolean),
        ...(h.deliveryWeeks !== '' ? { deliveryWeeks: Number(h.deliveryWeeks) } : {}),
      };
    }
    return b;
  };
  const dirty = Object.keys(body()).length > 0;
  const run = async (fn, ok) => { setBusy(true); try { const r = await fn(); if (ok) toast.success(ok); reload(); return r; } catch (e) { toast.error(apiErrorMessage(e)); return null; } finally { setBusy(false); } };
  const send = async () => {
    if (dirty && !(await confirmDialog({ title: 'Send this quote?', message: 'You have unsaved changes that will not be in the quote.', confirmLabel: 'Send anyway' }))) return;
    const r = await run(() => A.quotes.send(q.id));
    if (r) setSent(r);
  };
  const duplicate = async () => { const n = await run(() => A.quotes.duplicate(q.id), 'New version created'); if (n) navigate(`/admin/publishing/quotes/${n.id}`); };
  const convert = async () => { const n = await run(() => A.quotes.convert(q.id), 'Project created'); if (n) navigate(`/admin/publishing/projects/${n.id}`); };
  const pdf = () => downloadBlob(A.quotes.pdf(q.id), `stonovah-${q.reference}.pdf`).catch((e) => toast.error(apiErrorMessage(e)));

  const L = q.ledger;
  const lk = q.clientLink;

  return (
    <>
      <Card className="flex flex-wrap items-center gap-3 p-3 text-[11px]">
        <Link to="/admin/publishing/quotes" className="flex items-center gap-2 font-bold hover:text-red-400"><FiArrowLeft /> Back to quotes</Link>
        <span className="text-white/40">/</span><b className="rounded bg-neutral-900 px-2 py-1 font-mono">{q.reference}</b>
        {q.request && <Link to={`/admin/publishing/requests/${q.request.id}`} className="text-white/55 hover:text-white">From request {q.request.reference}</Link>}
      </Card>

      <Card className="flex flex-wrap items-start justify-between gap-4 border-l-4 border-l-red-600 p-6">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2"><Tag map={QUOTE_STATUS} value={q.status} /><Pill>V{q.version}</Pill><Pill>{q.serviceName}</Pill>{!q.editable && <Pill tone="amber">Locked: duplicate to change</Pill>}</div>
          <h1 className="text-2xl font-black md:text-4xl">{q.title}</h1>
          <p className="text-xs text-white/50">Prepared by {q.createdByEmail} · {fmtDate(q.createdAt, false)}</p>
        </div>
        <div className="rounded-xl bg-neutral-900 p-4 text-right"><span className={`${mono} block text-[9px] text-white/40`}>Quote total</span><b className="text-2xl font-black">{ngn(L.totalKobo, true)}</b></div>
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-8">
          <Card className="space-y-4 p-6">
            <h2 className="text-xl font-black">Scope and pricing</h2>
            {!q.items.length && <p className="rounded-lg bg-neutral-900 p-4 text-sm text-white/45">No line items yet.{editable ? ' Add the first one below.' : ''}</p>}
            {q.items.map((i) => (
              <div key={i.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-white/[0.07] bg-neutral-950 p-4">
                <div className="min-w-0 flex-1"><b className="text-sm">{i.title}</b>{i.quantity && <span className="ml-2 text-xs text-white/40">({i.quantity})</span>}{i.description && <p className="mt-1 text-xs leading-relaxed text-white/55">{i.description}</p>}</div>
                <div className="shrink-0 text-right"><b className={`block text-base ${Number(i.valueKobo) === 0 ? 'text-amber-300' : ''}`}>{ngn(i.valueKobo, true)}</b>
                  {editable && <span className="mt-2 flex justify-end gap-1"><Btn variant="soft" className="px-2.5 py-1.5" disabled={busy} onClick={() => setDlg({ t: 'item', item: i })}><FiEdit2 /></Btn><Btn variant="soft" className="px-2.5 py-1.5" disabled={busy} onClick={() => setDlg({ t: 'remove', item: i })}><FiTrash2 /></Btn></span>}
                </div>
              </div>
            ))}
            {editable && <Btn variant="soft" onClick={() => setDlg({ t: 'item' })}><FiPlus /> Add line item</Btn>}
            <dl className="space-y-2 border-t border-white/10 pt-4 text-sm">
              <div className="flex justify-between"><dt className="text-white/55">Subtotal</dt><dd>{ngn(L.subtotalKobo, true)}</dd></div>
              <div className="flex justify-between"><dt className="text-white/55">VAT ({L.vatRatePct}%)</dt><dd>{ngn(L.vatKobo, true)}</dd></div>
              <div className="flex justify-between border-t border-white/10 pt-3 text-xl font-black"><dt>Total</dt><dd className="text-[#e10613]">{ngn(L.totalKobo, true)}</dd></div>
            </dl>
          </Card>

          <Card className="space-y-4 p-6">
            <h2 className="text-xl font-black">Quote details</h2>
            <fieldset disabled={!editable} className="space-y-4 disabled:opacity-70">
              <div className="grid gap-3 md:grid-cols-2">
                <FormField label="Title" required><input className={inputCls} maxLength={160} value={h.title} onChange={(e) => set('title', e.target.value)} /></FormField>
                <FormField label="Lead editor"><Select value={h.leadId} onChange={(v) => set('leadId', v)} options={[{ value: '', label: 'Unassigned' }, ...(q.lead && !staff.options.some((o) => o.value === q.lead.id) ? [{ value: q.lead.id, label: q.lead.email }] : []), ...staff.options]} /></FormField>
                <FormField label="Client name" required><input className={inputCls} maxLength={120} value={h.clientName} onChange={(e) => set('clientName', e.target.value)} /></FormField>
                <FormField label="Client email" required><input type="email" className={inputCls} value={h.clientEmail} onChange={(e) => set('clientEmail', e.target.value)} /></FormField>
                <FormField label="Valid until" hint="A future date is needed to send."><input type="date" className={inputCls} value={h.validUntil} onChange={(e) => set('validUntil', e.target.value)} /></FormField>
                <FormField label="Included revision rounds" hint={`Extra rounds: ${ngn(q.extraRevisionFeeKobo, true)} each`}><input type="number" min="0" max="10" className={inputCls} value={h.revisionRounds} onChange={(e) => set('revisionRounds', e.target.value)} /></FormField>
                <FormField label="VAT rate (%)" hint="Clear the box to use the standard rate from settings." error={vatOk ? '' : 'Between 0 and 30'}><input type="number" min="0" max="30" step="0.1" className={inputCls} value={h.vatPct} onChange={(e) => set('vatPct', e.target.value)} /></FormField>
                <FormField label="Estimated delivery (weeks)" error={weeksOk ? '' : 'Whole weeks, 1 to 104'}><input className={inputCls} value={h.deliveryWeeks} onChange={(e) => set('deliveryWeeks', e.target.value.replace(/\D/g, ''))} /></FormField>
              </div>

              <div className="space-y-2">
                <span className={`${mono} text-white/45`}>Delivery phases (shown to the client)</span>
                {h.phases.map((p, i) => (
                  <div key={i} className="flex gap-2">
                    <input className={inputCls} placeholder="Phase name" maxLength={80} value={p.label} onChange={(e) => set('phases', h.phases.map((x, n) => (n === i ? { ...x, label: e.target.value } : x)))} />
                    <input className={`${inputCls} w-24`} placeholder="From wk" value={p.startWeek} onChange={(e) => set('phases', h.phases.map((x, n) => (n === i ? { ...x, startWeek: e.target.value.replace(/\D/g, '') } : x)))} />
                    <input className={`${inputCls} w-24`} placeholder="To wk" value={p.endWeek} onChange={(e) => set('phases', h.phases.map((x, n) => (n === i ? { ...x, endWeek: e.target.value.replace(/\D/g, '') } : x)))} />
                    <Btn variant="soft" className="px-3" onClick={() => set('phases', h.phases.filter((_, n) => n !== i))}><FiTrash2 /></Btn>
                  </div>
                ))}
                {h.phases.length < 8 && <Btn variant="soft" onClick={() => set('phases', [...h.phases, { label: '', startWeek: '', endWeek: '' }])}><FiPlus /> Add phase</Btn>}
                {!phasesOk && <p className="text-[11px] text-red-400">Each phase needs a name and weeks from 1 to 104, with the end not before the start.</p>}
              </div>

              <FormField label="Handover formats" hint="Comma separated, for example EPUB, PDF, DOCX"><input className={inputCls} value={h.formats} onChange={(e) => set('formats', e.target.value)} /></FormField>

              <div className="space-y-2">
                <div className="flex items-center justify-between"><span className={`${mono} text-white/45`}>Payment milestones</span><span className={`text-[11px] font-bold ${payOk ? 'text-emerald-400' : 'text-red-400'}`}>{paySum}% of 100%</span></div>
                {h.pay.map((t, i) => (
                  <div key={i} className="flex gap-2">
                    <input className={inputCls} placeholder="Label" maxLength={60} value={t.label} onChange={(e) => set('pay', h.pay.map((x, n) => (n === i ? { ...x, label: e.target.value } : x)))} />
                    <input type="number" min="1" max="100" className={`${inputCls} w-24`} value={t.pct} onChange={(e) => set('pay', h.pay.map((x, n) => (n === i ? { ...x, pct: e.target.value } : x)))} />
                    <Btn variant="soft" className="px-3" disabled={h.pay.length <= 1} onClick={() => set('pay', h.pay.filter((_, n) => n !== i))}><FiTrash2 /></Btn>
                  </div>
                ))}
                {h.pay.length < 6 && <Btn variant="soft" onClick={() => set('pay', [...h.pay, { label: '', pct: '' }])}><FiPlus /> Add milestone</Btn>}
              </div>
            </fieldset>
            {editable && <Btn disabled={!dirty || !fieldsOk || busy} onClick={() => run(() => A.quotes.update(q.id, body()), 'Details saved')}><FiSave /> {busy ? 'Saving…' : 'Save details'}</Btn>}
            {editable && dirty && !fieldsOk && <p className="text-[11px] text-red-400">Fix the highlighted fields to save.</p>}
          </Card>

          <Card className="space-y-2 p-6">
            <h2 className="text-xl font-black">Client payment plan</h2>
            {q.paymentPlan.map((t) => <div key={t.sequence} className="flex justify-between border-b border-white/5 py-2 text-sm"><span className="text-white/60">{t.label} ({t.pct}%)</span><b>{ngn(t.amountKobo, true)}</b></div>)}
            <p className="text-[11px] text-white/40">This is the plan the client sees. It becomes the payment schedule when the quote is converted to a project.</p>
          </Card>
        </div>

        <div className="space-y-6 xl:col-span-4">
          <Card className="space-y-3 p-5">
            <span className={`${mono} text-white/45`}>Actions</span>
            <Btn variant="soft" className="w-full" onClick={pdf}><FiDownload /> Download PDF</Btn>
            {['DRAFT', 'SENT'].includes(q.status) && <Btn className="w-full" disabled={!can.write || busy} onClick={send}><FiSend /> {q.status === 'DRAFT' ? 'Send to client' : 'Re-send with a new link'}</Btn>}
            <Btn variant="soft" className="w-full" disabled={!can.write || busy} onClick={duplicate}><FiCopy /> Duplicate as a new version</Btn>
            {q.status === 'ACCEPTED' && !q.project && <Btn className="w-full" disabled={!can.write || busy} onClick={convert}>Convert to project</Btn>}
            {q.project && <Link to={`/admin/publishing/projects/${q.project.id}`} className="block rounded-lg bg-neutral-900 p-3 text-xs hover:bg-neutral-800">Converted to project <b className="font-mono">{q.project.reference}</b></Link>}
            {q.status === 'DRAFT' && <p className="text-[10px] text-white/40">Sending needs at least one priced item and a future validity date. A newer version replaces any earlier open version for the same request.</p>}
          </Card>

          <Card className="space-y-3 p-5">
            <span className={`${mono} flex items-center gap-2 text-white/45`}><FiLink2 /> Client link</span>
            {!lk.sentAt ? <p className="text-xs text-white/40">Not sent yet.</p> : (
              <div className="space-y-1 text-xs text-white/65">
                <p>Sent {fmtDate(lk.sentAt)}</p>
                <p>{lk.firstOpenedAt ? `First opened ${ago(lk.firstOpenedAt)}` : 'Not opened yet'}</p>
                {lk.respondedAt && <p>Responded {fmtDate(lk.respondedAt)}</p>}
                {lk.declineReason && <p className="rounded-lg bg-neutral-900 p-3"><b>Decline reason:</b> {lk.declineReason}</p>}
                <Pill tone={lk.active ? 'green' : 'grey'}>{lk.active ? 'Link active' : 'Link inactive'}</Pill>
              </div>
            )}
          </Card>

          {q.versions.length > 1 && (
            <Card className="space-y-2 p-5">
              <span className={`${mono} text-white/45`}>Versions for this request</span>
              {q.versions.map((v) => <Link key={v.id} to={`/admin/publishing/quotes/${v.id}`} className={`flex items-center justify-between gap-2 rounded-lg p-3 text-xs hover:bg-neutral-800 ${v.id === q.id ? 'bg-neutral-800' : 'bg-neutral-900'}`}><span><b className="font-mono">{v.reference}</b> <span className="text-white/40">V{v.version}</span><span className="ml-2 text-white/55">{ngn(v.totalKobo)}</span></span><Tag map={QUOTE_STATUS} value={v.status} /></Link>)}
            </Card>
          )}

          {q.request && <Card className="space-y-2 p-5 text-xs"><span className={`${mono} text-white/45`}>Request</span><p><b>{q.request.name}</b>{q.request.bookTitle && ` · “${q.request.bookTitle}”`}</p><Tag map={REQ_STATUS} value={q.request.status} /></Card>}

          <Card className="space-y-3 p-5">
            <span className={`${mono} text-white/45`}>Activity</span>
            <div className="max-h-96 space-y-2 overflow-y-auto">{q.activity.map((a) => <div key={a.id} className="border-l-2 border-red-600 bg-neutral-900 px-3 py-2"><div className="flex justify-between gap-2 text-[10px]"><b className="break-all">{a.actor}</b><span className="shrink-0 text-white/40">{ago(a.createdAt)}</span></div><p className="mt-1 text-xs text-white/70">{a.message}</p></div>)}</div>
          </Card>
        </div>
      </div>

      {dlg?.t === 'item' && <ItemModal id={q.id} item={dlg.item} onClose={() => setDlg(null)} onDone={() => { setDlg(null); reload(); }} />}
      {dlg?.t === 'remove' && (
        <ConfirmModal open title="Remove this line item?" confirmLabel="Remove" onClose={() => setDlg(null)}
          onConfirm={async () => { try { await A.quotes.removeItem(q.id, dlg.item.id); toast.success('Line item removed'); setDlg(null); reload(); } catch (e) { toast.error(apiErrorMessage(e)); } }}>
          <p>“{dlg.item.title}” ({ngn(dlg.item.valueKobo, true)}) is removed and the totals are recalculated.</p>
        </ConfirmModal>
      )}
      {sent && <SentModal res={sent} onClose={() => setSent(null)} />}
    </>
  );
}

export default function PubQuoteDetail() {
  const { id } = useParams();
  const d = useLoad(() => A.quotes.get(id), [id]);
  const q = d.data;
  if (!q) return d.error ? <Card className="p-10 text-center">{d.error} <Link to="/admin/publishing/quotes" className="text-red-400 underline">Back to quotes</Link></Card> : <p className="font-mono text-xs font-bold">LOADING…</p>;
  // Every change writes an activity row, so its id refreshes the form from the saved data.
  return <Editor key={`${q.id}:${q.activity[0]?.id}`} q={q} reload={d.reload} />;
}
void pct;