import React, { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiArrowLeft, FiCheckSquare, FiDownload, FiEdit2, FiFileText, FiPlus, FiSave, FiSquare } from 'react-icons/fi';
import { Card, Pill, Btn, Modal, Bar } from '../ui';
import { FormField, inputCls, Select } from '../ui2';
import { useLoad, ErrorLine, ConfirmModal, KV } from '../adminBits';
import { fmtDate, ago } from '../adminLive';
import { apiErrorMessage } from '../../../api/apiClient';
import { openSigned } from '../../../api/pubHttp';
import { adminPublishingApi as A } from '../../../api/adminPublishing';
import { fmtBytes } from './pubLive';
import { usePubAccess } from './usePubAccess';
import { mono, ngn, nairaStr, d10, PROJECT_STAGE, PROJECT_STAGES, PROJECT_STATUS, PAYMENT_STATUS } from './pubAdmin';
import { Tag, useStaffOptions } from './pubAdminBits';

const TABS = [['overview', 'Overview'], ['milestones', 'Milestones'], ['payments', 'Payments'], ['proofs', 'Proofs'], ['messages', 'Messages'], ['files', 'Files'], ['activity', 'Activity']];
const optimisticNow = () => new Date().toISOString();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const STATUS_BTN = { ACTIVE: 'Resume', ON_HOLD: 'Put on hold', COMPLETED: 'Mark completed', CANCELLED: 'Cancel project' };

function MilestoneModal({ id, m, onClose, onDone }) {
  const [f, setF] = useState({ title: m?.title ?? '', detail: m?.detail ?? '', dueDate: d10(m?.dueDate) });
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      if (m) await A.projects.updateMilestone(id, m.id, { title: f.title.trim(), detail: f.detail.trim() || null, dueDate: f.dueDate || null });
      else await A.projects.addMilestone(id, { title: f.title.trim(), ...(f.detail.trim() ? { detail: f.detail.trim() } : {}), dueDate: f.dueDate || null });
      onDone();
    } catch (e) { toast.error(apiErrorMessage(e)); setBusy(false); }
  };
  return (
    <Modal open onClose={() => !busy && onClose()} width="max-w-lg">
      <div className="space-y-4 p-6">
        <h2 className="pr-10 text-xl font-black">{m ? 'Edit milestone' : 'Add milestone'}</h2>
        <FormField label="Title" required><input className={inputCls} maxLength={160} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></FormField>
        <FormField label="Detail"><input className={inputCls} maxLength={300} value={f.detail} onChange={(e) => setF({ ...f, detail: e.target.value })} /></FormField>
        <FormField label="Due date"><input type="date" className={inputCls} value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} /></FormField>
        <div className="flex gap-2"><Btn variant="soft" disabled={busy} onClick={onClose}>Cancel</Btn><Btn disabled={busy || !f.title.trim()} onClick={go}>{busy ? 'Saving…' : 'Save'}</Btn></div>
      </div>
    </Modal>
  );
}

function PaymentModal({ p, onClose, onDone }) {
  const pending = p.budget.payments.filter((x) => x.status === 'PENDING');
  const [mode, setMode] = useState(pending.length ? 'scheduled' : 'extra');
  const [f, setF] = useState({ paymentId: pending[0]?.id ?? '', label: '', amount: '', bankReference: '', paidAt: '' });
  const [busy, setBusy] = useState(false);
  const valid = f.bankReference.trim().length >= 3 && (mode === 'scheduled' ? !!f.paymentId : f.label.trim() && Number(f.amount) > 0);
  const go = async () => {
    setBusy(true);
    try {
      await A.projects.recordPayment(p.id, {
        bankReference: f.bankReference.trim(), ...(f.paidAt ? { paidAt: f.paidAt } : {}),
        ...(mode === 'scheduled' ? { paymentId: f.paymentId } : { label: f.label.trim(), amount: Number(f.amount) }),
      });
      toast.success('Payment recorded'); onDone();
    } catch (e) { toast.error(apiErrorMessage(e)); setBusy(false); }
  };
  return (
    <Modal open onClose={() => !busy && onClose()} width="max-w-lg">
      <div className="space-y-4 p-6">
        <h2 className="pr-10 text-xl font-black">Record a payment received</h2>
        <p className="text-xs text-white/55">Stonovah never moves money here. Record the bank reference after the client has paid you.</p>
        <div className="flex gap-2">
          {[['scheduled', 'A scheduled payment', !pending.length], ['extra', 'An extra payment', false]].map(([k, l, off]) => (
            <button key={k} type="button" disabled={off} onClick={() => setMode(k)} className={`cursor-pointer rounded-md px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider disabled:opacity-40 ${mode === k ? 'bg-red-600 text-white' : 'bg-white/[0.05] text-white/60'}`}>{l}</button>
          ))}
        </div>
        {mode === 'scheduled'
          ? <FormField label="Which payment" required><Select value={f.paymentId} onChange={(v) => setF({ ...f, paymentId: v })} options={pending.map((x) => ({ value: x.id, label: `${x.sequence}. ${x.label} · ${ngn(x.amountKobo, true)}` }))} /></FormField>
          : <div className="grid gap-3 sm:grid-cols-2"><FormField label="Label" required><input className={inputCls} maxLength={60} value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} /></FormField><FormField label="Amount (₦)" required><input type="number" min="0" className={inputCls} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></FormField></div>}
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Bank reference" required hint="Must be unique."><input className={inputCls} maxLength={80} value={f.bankReference} onChange={(e) => setF({ ...f, bankReference: e.target.value })} /></FormField>
          <FormField label="Date received" hint="Blank means now."><input type="date" className={inputCls} value={f.paidAt} onChange={(e) => setF({ ...f, paidAt: e.target.value })} /></FormField>
        </div>
        <div className="flex gap-2"><Btn variant="soft" disabled={busy} onClick={onClose}>Cancel</Btn><Btn disabled={!valid || busy} onClick={go}>{busy ? 'Saving…' : 'Record payment'}</Btn></div>
      </div>
    </Modal>
  );
}

function ListInStore({ id, onClose, onDone }) {
  const [author, setAuthor] = useState('');
  const [price, setPrice] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { onDone(await A.projects.listInStore(id, { ...(author.trim() ? { authorName: author.trim() } : {}), ...(price !== '' ? { price: Number(price) } : {}) })); }
    catch (e) { toast.error(apiErrorMessage(e)); setBusy(false); }
  };
  return (
    <Modal open onClose={() => !busy && onClose()} width="max-w-lg">
      <div className="space-y-4 p-6">
        <h2 className="pr-10 text-xl font-black">List this book in the store</h2>
        <p className="text-xs leading-relaxed text-white/60">Creates a Stonovah imprint draft in the catalogue. You then add the cover, files and description there and publish it. Every sale is Stonovah’s.</p>
        <FormField label="Author name" hint="Blank uses the client name."><input className={inputCls} maxLength={120} value={author} onChange={(e) => setAuthor(e.target.value)} /></FormField>
        <FormField label="Price (₦)" hint="Blank uses the minimum price. It must be inside the allowed range."><input type="number" min="0" className={inputCls} value={price} onChange={(e) => setPrice(e.target.value)} /></FormField>
        <div className="flex gap-2"><Btn variant="soft" disabled={busy} onClick={onClose}>Cancel</Btn><Btn disabled={busy} onClick={go}>{busy ? 'Creating…' : 'Create draft'}</Btn></div>
      </div>
    </Modal>
  );
}

export default function PubProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { can } = usePubAccess();
  const staff = useStaffOptions();
  const d = useLoad(() => A.projects.get(id), [id]);
  const msgs = useLoad(() => A.projects.messages(id), [id]);
  const files = useLoad(() => A.projects.files(id), [id]);
  const [tab, setTab] = useState('overview');
  const [dlg, setDlg] = useState(null);
  const [h, setH] = useState(null);
  const [proof, setProof] = useState('');
  const [msg, setMsg] = useState({ body: '', email: true });
  const [kind, setKind] = useState('ATTACHMENT');
  const [prog, setProg] = useState(null);
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const p = d.data;

  if (!p) return d.error ? <Card className="p-10 text-center">{d.error} <Link to="/admin/publishing/projects" className="text-red-400 underline">Back to projects</Link></Card> : <p className="font-mono text-xs font-bold">LOADING…</p>;

  const form = h ?? { title: p.title, clientName: p.client.name, clientEmail: p.client.email ?? '', phaseLabel: p.phaseLabel ?? '', leadId: p.lead?.id ?? '', startDate: d10(p.startDate), dueDate: d10(p.dueDate), contract: nairaStr(p.budget.contractKobo) };
  const set = (k, v) => setH({ ...form, [k]: v });
  const closed = ['COMPLETED', 'CANCELLED'].includes(p.status);
  const write = can.write;
  const act = async (fn, ok) => { setBusy(true); try { const r = await fn(); if (ok) toast.success(ok); d.reload(); return r; } catch (e) { toast.error(apiErrorMessage(e)); return null; } finally { setBusy(false); } };
  const patch = (value) => d.setData((current) => ({ ...current, ...value }));
  const toggleMilestone = async (m) => {
    const completedAt = m.completedAt ? null : optimisticNow();
    patch({ milestones: p.milestones.map((x) => (x.id === m.id ? { ...x, completedAt } : x)) });
    setBusy(true);
    try { await A.projects.updateMilestone(id, m.id, { completed: !!completedAt }); d.reload(); }
    catch (e) { patch({ milestones: p.milestones.map((x) => (x.id === m.id ? m : x)) }); toast.error(apiErrorMessage(e)); }
    setBusy(false);
  };
  const toggleProof = async (x) => {
    const resolvedAt = x.resolvedAt ? null : optimisticNow();
    patch({ proofs: p.proofs.map((proof) => (proof.id === x.id ? { ...proof, resolvedAt } : proof)) });
    setBusy(true);
    try { await A.projects.updateProof(id, x.id, { resolved: !!resolvedAt }); d.reload(); }
    catch (e) { patch({ proofs: p.proofs.map((proof) => (proof.id === x.id ? x : proof)) }); toast.error(apiErrorMessage(e)); }
    setBusy(false);
  };

  const body = () => {
    const b = {};
    if (form.title.trim() !== p.title) b.title = form.title.trim();
    if (form.clientName.trim() !== p.client.name) b.clientName = form.clientName.trim();
    if (form.clientEmail.trim() !== (p.client.email ?? '')) b.clientEmail = form.clientEmail.trim() || null;
    if (form.phaseLabel.trim() !== (p.phaseLabel ?? '')) b.phaseLabel = form.phaseLabel.trim() || null;
    if (form.leadId !== (p.lead?.id ?? '')) b.leadId = form.leadId || null;
    if (form.startDate !== d10(p.startDate)) b.startDate = form.startDate || null;
    if (form.dueDate !== d10(p.dueDate)) b.dueDate = form.dueDate || null;
    if (can.finance && Number(form.contract || 0) !== Number(nairaStr(p.budget.contractKobo) || 0)) b.contract = Number(form.contract || 0);
    return b;
  };
  const dirty = Object.keys(body()).length > 0;
  const formOk = form.title.trim() && form.clientName.trim() && (!form.clientEmail.trim() || EMAIL.test(form.clientEmail.trim()));
  const save = async () => { const r = await act(() => A.projects.update(id, body()), 'Saved'); if (r) setH(null); };
  const B = p.budget;
  const pendingPay = B.payments.some((x) => x.status === 'PENDING');

  const upload = async (file) => {
    setProg(0);
    try { await A.projects.uploadFile(id, file, kind, setProg); toast.success('File uploaded'); files.reload(); d.reload(); }
    catch (e) { toast.error(apiErrorMessage(e)); }
    setProg(null);
  };
  const changeStatus = (s) => (['ON_HOLD', 'CANCELLED'].includes(s) ? setDlg({ t: 'status', s }) : act(() => A.projects.update(id, { status: s }), 'Status updated'));

  return (
    <>
      <Card className="flex flex-wrap items-center gap-3 p-3 text-[11px]">
        <Link to="/admin/publishing/projects" className="flex items-center gap-2 font-bold hover:text-red-400"><FiArrowLeft /> Back to projects</Link>
        <span className="text-white/40">/</span><b className="rounded bg-neutral-900 px-2 py-1 font-mono">{p.reference}</b>
        {p.links.quote && <Link to={`/admin/publishing/quotes/${p.links.quote.id}`} className="text-white/55 hover:text-white">Quote {p.links.quote.reference}</Link>}
        {p.links.request && <Link to={`/admin/publishing/requests/${p.links.request.id}`} className="text-white/55 hover:text-white">Request {p.links.request.reference}</Link>}
        {p.links.book && <Link to={`/admin/publishing/catalogue/${p.links.book.id}`} className="text-white/55 hover:text-white">Store book ({p.links.book.status})</Link>}
      </Card>

      <Card className="space-y-4 border-l-4 border-l-red-600 p-6">
        <div className="flex flex-wrap items-center gap-2"><Tag map={PROJECT_STATUS} value={p.status} /><Pill>{p.serviceName}</Pill><Pill>{PROJECT_STAGE[p.stage]}</Pill></div>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0"><h1 className="text-2xl font-black md:text-4xl">{p.title}</h1><p className="mt-1 text-sm text-white/55">{p.client.name}{p.client.email && ` · ${p.client.email}`}</p></div>
          <div className="rounded-xl bg-neutral-900 p-4 text-right"><span className={`${mono} block text-[9px] text-white/40`}>Contract</span><b className="text-2xl font-black">{ngn(B.contractKobo, true)}</b></div>
        </div>
        {p.statusNote && <p className="rounded-lg bg-neutral-900 p-3 text-xs text-white/65"><b>Note:</b> {p.statusNote}</p>}
        <div className="grid gap-3 md:grid-cols-[220px_1fr] md:items-end">
          <FormField label="Stage"><Select value={p.stage} disabled={!write || closed || busy} onChange={(v) => act(() => A.projects.update(id, { stage: v }), 'Stage updated')} options={PROJECT_STAGES.map((s) => ({ value: s, label: PROJECT_STAGE[s] }))} /></FormField>
          <div className="flex flex-wrap gap-2">
            {p.allowedStatuses.map((s) => <Btn key={s} variant="soft" disabled={!write || busy} onClick={() => changeStatus(s)}>{STATUS_BTN[s]}</Btn>)}
            {['DELIVERED'].includes(p.stage) || p.status === 'COMPLETED' ? (!p.links.book && write && <Btn variant="soft" onClick={() => setDlg({ t: 'store' })}>List in the ebook store</Btn>) : null}
          </div>
        </div>
        <div><Bar percent={p.progressPct} /><p className="mt-1 text-[11px] text-white/45">{p.progressPct}% of milestones done{p.phaseLabel ? ` · ${p.phaseLabel}` : ''}</p></div>
      </Card>

      <div className="flex flex-wrap gap-2">
        {TABS.map(([k, l]) => <button key={k} type="button" onClick={() => setTab(k)} className={`cursor-pointer rounded-md px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider ${tab === k ? 'bg-red-600 text-white' : 'bg-white/[0.05] text-white/60 hover:text-white'}`}>{l}{k === 'milestones' ? ` (${p.counts.milestones})` : k === 'messages' ? ` (${p.counts.messages})` : k === 'files' ? ` (${p.counts.files})` : ''}</button>)}
      </div>

      {tab === 'overview' && (
        <Card className="space-y-4 p-6">
          <h2 className="text-xl font-black">Project details</h2>
          <fieldset disabled={!write || closed} className="space-y-4 disabled:opacity-70">
            <div className="grid gap-3 md:grid-cols-2">
              <FormField label="Title" required><input className={inputCls} maxLength={160} value={form.title} onChange={(e) => set('title', e.target.value)} /></FormField>
              <FormField label="Phase label" hint="Free text shown in the list, for example “Copy edit”."><input className={inputCls} maxLength={80} value={form.phaseLabel} onChange={(e) => set('phaseLabel', e.target.value)} /></FormField>
              <FormField label="Client name" required><input className={inputCls} maxLength={120} value={form.clientName} onChange={(e) => set('clientName', e.target.value)} /></FormField>
              <FormField label="Client email" error={form.clientEmail && !EMAIL.test(form.clientEmail.trim()) ? 'Enter a valid email' : ''}><input type="email" className={inputCls} value={form.clientEmail} onChange={(e) => set('clientEmail', e.target.value)} /></FormField>
              <FormField label="Lead editor"><Select value={form.leadId} onChange={(v) => set('leadId', v)} options={[{ value: '', label: 'Unassigned' }, ...(p.lead && !staff.options.some((o) => o.value === p.lead.id) ? [{ value: p.lead.id, label: p.lead.email }] : []), ...staff.options]} /></FormField>
              <FormField label="Contract value (₦)" hint={can.finance ? 'Cannot go below what is already scheduled or received.' : 'Changing this needs finance access.'}><input type="number" min="0" disabled={!can.finance} className={inputCls} value={form.contract} onChange={(e) => set('contract', e.target.value)} /></FormField>
              <FormField label="Start date"><input type="date" className={inputCls} value={form.startDate} onChange={(e) => set('startDate', e.target.value)} /></FormField>
              <FormField label="Due date"><input type="date" className={inputCls} value={form.dueDate} onChange={(e) => set('dueDate', e.target.value)} /></FormField>
            </div>
          </fieldset>
          {write && !closed && <Btn disabled={!dirty || !formOk || busy} onClick={save}><FiSave /> {busy ? 'Saving…' : 'Save details'}</Btn>}
          <div className="grid gap-2 border-t border-white/10 pt-4 md:grid-cols-3"><KV k="STARTED" v={p.startDate ? fmtDate(p.startDate, false) : null} /><KV k="DUE" v={p.dueDate ? fmtDate(p.dueDate, false) : null} /><KV k="DELIVERED" v={p.deliveredAt ? fmtDate(p.deliveredAt, false) : null} /></div>
        </Card>
      )}

      {tab === 'milestones' && (
        <Card className="space-y-3 p-6">
          <div className="flex items-center justify-between"><h2 className="text-xl font-black">Milestones</h2>{write && !closed && <Btn variant="soft" onClick={() => setDlg({ t: 'ms' })}><FiPlus /> Add</Btn>}</div>
          {!p.milestones.length && <p className="text-xs text-white/40">No milestones yet. Progress follows the share you complete.</p>}
          {p.milestones.map((m) => (
            <div key={m.id} className="flex items-center gap-3 rounded-xl bg-neutral-900 p-3">
              <button type="button" disabled={!write || closed || busy} onClick={() => toggleMilestone(m)} className="cursor-pointer text-xl text-red-500 disabled:opacity-40">{m.completedAt ? <FiCheckSquare /> : <FiSquare />}</button>
              <div className="min-w-0 flex-1"><b className={`block text-sm ${m.completedAt ? 'text-white/45 line-through' : ''}`}>{m.title}</b><span className="text-[11px] text-white/45">{m.detail}{m.dueDate && ` · due ${fmtDate(m.dueDate, false)}`}{m.completedAt && ` · done ${fmtDate(m.completedAt, false)}`}</span></div>
              {write && !closed && <Btn variant="soft" className="px-2.5 py-1.5" onClick={() => setDlg({ t: 'ms', m })}><FiEdit2 /></Btn>}
            </div>
          ))}
        </Card>
      )}

      {tab === 'payments' && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[['Contract', B.contractKobo], ['Received', B.paidKobo], ['Still to come', B.remainingKobo], ['Not yet scheduled', B.unallocatedKobo]].map(([l, v]) => <Card key={l} className="p-5"><p className={`${mono} text-[9px] text-white/40`}>{l}</p><p className="mt-2 text-2xl font-black">{ngn(v, true)}</p></Card>)}
          </div>
          <Card className="space-y-3 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-black">Client payments · {B.paidPct}% received</h2>
              {p.status !== 'CANCELLED' && <Btn disabled={!can.finance} onClick={() => setDlg({ t: 'pay' })}>Record payment</Btn>}</div>
            <Bar percent={B.paidPct} />
            {!can.finance && <p className="text-[10px] text-white/35">Recording payments needs finance access.</p>}
            {B.payments.map((x) => (
              <div key={x.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-neutral-900 p-3 text-xs">
                <div><b className="text-sm">{x.sequence}. {x.label}</b>{x.bankReference && <span className="block font-mono text-white/45">Ref {x.bankReference}{x.paidAt && ` · ${fmtDate(x.paidAt, false)}`}</span>}</div>
                <div className="flex items-center gap-3"><b>{ngn(x.amountKobo, true)}</b><Tag map={PAYMENT_STATUS} value={x.status} /></div>
              </div>
            ))}
            {pendingPay && B.nextPayment && <p className="text-[11px] text-white/45">Next due: {B.nextPayment.label} ({ngn(B.nextPayment.amountKobo, true)}).</p>}
          </Card>
        </div>
      )}

      {tab === 'proofs' && (
        <Card className="space-y-4 p-6">
          <div><h2 className="text-xl font-black">Proofing rounds</h2><p className="mt-1 text-xs text-white/55">{p.revisions.run} run{p.revisions.included != null ? ` of ${p.revisions.included} included` : ''}{p.revisions.overage > 0 && <span className="ml-2 font-bold text-amber-300">{p.revisions.overage} over the included rounds</span>}</p></div>
          {write && !closed && (
            <div className="space-y-2"><textarea rows={3} maxLength={2000} className={inputCls} placeholder="What was sent to the client, and what they asked for…" value={proof} onChange={(e) => setProof(e.target.value)} /><Btn disabled={!proof.trim() || busy} onClick={async () => { const r = await act(() => A.projects.addProof(id, { note: proof.trim() }), 'Round logged'); if (r) setProof(''); }}>Log next round</Btn></div>
          )}
          {p.proofs.map((x) => (
            <div key={x.id} className="rounded-xl bg-neutral-900 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2"><b className="text-sm">Round {x.round}</b><span className="flex items-center gap-2"><Pill tone={x.resolvedAt ? 'green' : 'amber'}>{x.resolvedAt ? `Resolved ${fmtDate(x.resolvedAt, false)}` : 'Open'}</Pill>{write && <Btn variant="soft" className="px-3 py-1.5" disabled={busy} onClick={() => toggleProof(x)}>{x.resolvedAt ? 'Reopen' : 'Resolve'}</Btn>}</span></div>
              <p className="mt-2 whitespace-pre-line text-xs text-white/65">{x.note}</p><p className="mt-1 text-[10px] text-white/35">{fmtDate(x.createdAt)}</p>
            </div>
          ))}
          {!p.proofs.length && <p className="text-xs text-white/40">No rounds logged yet.</p>}
        </Card>
      )}

      {tab === 'messages' && (
        <Card className="space-y-4 p-6">
          <h2 className="text-xl font-black">Messages to the client</h2>
          {write && (
            <div className="space-y-2">
              <textarea rows={4} maxLength={3000} className={inputCls} placeholder={p.client.email ? 'Write an update for the client…' : 'This project has no client email, so a message can only be logged.'} value={msg.body} onChange={(e) => setMsg({ ...msg, body: e.target.value })} />
              <label className="flex cursor-pointer items-center gap-2 text-xs"><input type="checkbox" className="accent-red-600" checked={msg.email} disabled={!p.client.email} onChange={(e) => setMsg({ ...msg, email: e.target.checked })} />Email it to {p.client.email || 'the client'}</label>
              <Btn disabled={!msg.body.trim() || busy} onClick={async () => { const r = await act(() => A.projects.addMessage(id, { body: msg.body.trim(), sendEmail: msg.email && !!p.client.email }), 'Message saved'); if (r) { if (msg.email && p.client.email && !r.emailSent) toast.error('Saved, but the email could not be sent'); setMsg({ ...msg, body: '' }); msgs.reload(); } }}>Send message</Btn>
            </div>
          )}
          <ErrorLine>{msgs.error}</ErrorLine>
          {(msgs.data ?? []).map((m) => <div key={m.id} className="rounded-xl bg-neutral-900 p-4"><div className="flex justify-between gap-2 text-[10px]"><b className="break-all">{m.authorEmail}</b><span className="text-white/40">{fmtDate(m.createdAt, true)}{m.emailedAt ? ' · emailed' : ' · not emailed'}</span></div><p className="mt-2 whitespace-pre-line text-xs text-white/70">{m.body}</p></div>)}
        </Card>
      )}

      {tab === 'files' && (
        <Card className="space-y-4 p-6">
          <h2 className="text-xl font-black">Private files</h2>
          {write && (
            <div className="flex flex-wrap items-end gap-3">
              <FormField label="Kind" className="w-48"><Select value={kind} onChange={setKind} options={[{ value: 'ATTACHMENT', label: 'Working file' }, { value: 'DELIVERABLE', label: 'Deliverable' }]} /></FormField>
              <input ref={fileRef} type="file" className="hidden" onChange={(e) => { if (e.target.files[0]) upload(e.target.files[0]); e.target.value = ''; }} />
              <Btn variant="soft" disabled={prog != null} onClick={() => fileRef.current?.click()}>{prog != null ? `Uploading ${prog}%` : 'Upload a file'}</Btn>
            </div>
          )}
          {prog != null && <Bar percent={prog} />}
          <p className="text-[10px] text-white/35">PDF, EPUB, DOCX, TXT, RTF, PNG, JPG or ZIP, up to the manuscript size limit in settings. Files are stored privately. Opening one creates a 5-minute link and is logged.</p>
          <ErrorLine>{files.error}</ErrorLine>
          {(files.data ?? []).map((f) => (
            <div key={f.id} className="flex items-center gap-3 rounded-xl bg-neutral-900 p-3">
              <span className="flex h-10 w-10 items-center justify-center rounded bg-red-950 text-red-400"><FiFileText /></span>
              <div className="min-w-0 flex-1"><b className="block truncate text-sm">{f.name}</b><span className="text-[10px] text-white/45">{f.kind === 'DELIVERABLE' ? 'Deliverable' : 'Working file'} · {fmtBytes(f.sizeBytes)} · {f.uploadedByEmail ?? 'client'} · {fmtDate(f.createdAt, false)}</span></div>
              <Btn variant="soft" onClick={async () => { try { openSigned(await A.projects.fileUrl(id, f.id)); } catch (e) { toast.error(apiErrorMessage(e)); } }}><FiDownload /> Open</Btn>
            </div>
          ))}
        </Card>
      )}

      {tab === 'activity' && (
        <Card className="space-y-2 p-6"><h2 className="text-xl font-black">Activity</h2>{p.activity.map((a) => <div key={a.id} className="border-l-2 border-red-600 bg-neutral-900 px-3 py-2"><div className="flex justify-between gap-2 text-[10px]"><b className="break-all">{a.actor}</b><span className="shrink-0 text-white/40">{ago(a.createdAt)}</span></div><p className="mt-1 text-xs text-white/70">{a.message}</p></div>)}</Card>
      )}

      <ErrorLine>{d.error}</ErrorLine>
      {dlg?.t === 'ms' && <MilestoneModal id={id} m={dlg.m} onClose={() => setDlg(null)} onDone={() => { setDlg(null); d.reload(); }} />}
      {dlg?.t === 'pay' && <PaymentModal p={p} onClose={() => setDlg(null)} onDone={() => { setDlg(null); d.reload(); }} />}
      {dlg?.t === 'store' && <ListInStore id={id} onClose={() => setDlg(null)} onDone={(b) => { toast.success('Draft created in the catalogue'); navigate(`/admin/publishing/catalogue/${b.id}`); }} />}
      {dlg?.t === 'status' && (
        <ConfirmModal open title={dlg.s === 'ON_HOLD' ? 'Put this project on hold?' : 'Cancel this project?'} confirmLabel="Confirm" noteLabel="Reason" noteMin={3} onClose={() => setDlg(null)}
          onConfirm={async (n) => { try { await A.projects.update(id, { status: dlg.s, statusNote: n }); toast.success('Status updated'); setDlg(null); d.reload(); } catch (e) { toast.error(apiErrorMessage(e)); } }}>
          <p>{dlg.s === 'CANCELLED' ? 'A cancelled project is closed and cannot be reopened.' : 'You can resume it later.'}</p>
        </ConfirmModal>
      )}
    </>
  );
}