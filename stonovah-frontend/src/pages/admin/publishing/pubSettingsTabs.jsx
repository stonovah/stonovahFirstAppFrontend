import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FiLock, FiSave, FiSearch, FiSend } from 'react-icons/fi';
import { Card, Pill, Btn } from '../ui';
import { FormField, Toggle, Select, Pagination, inputCls } from '../ui2';
import { useLoad, ErrorLine } from '../adminBits';
import { fmtDate, useDebounced } from '../adminLive';
import { apiErrorMessage } from '../../../api/apiClient';
import { adminPublishingApi as A } from '../../../api/adminPublishing';
import { mono, STAFF_ROLE } from './pubAdmin';
import { useStaffOptions } from './pubAdminBits';
import { Sec, Problems } from './pubAdminKit';

const LeadOnly = () => <Card className="p-8 text-center text-sm text-white/45"><FiLock className="mx-auto mb-2 text-2xl" />Only a Lead editor can change this.</Card>;

/* ───────── terms ───────── */
const KINDS = [['SELLER_COVENANT', 'Seller agreement'], ['BUYER_DISCLOSURE', 'Buyer disclosure']];

export function TermsTab({ can }) {
  const q = useLoad(() => A.settings.terms());
  const [kind, setKind] = useState('SELLER_COVENANT');
  const [text, setText] = useState('');
  const [again, setAgain] = useState(false);
  const [busy, setBusy] = useState(false);
  const slot = q.data?.[kind];
  useEffect(() => { if (slot) { setText(slot.current?.body ?? ''); setAgain(false); } }, [slot]);

  const cur = slot?.current;
  const same = cur && cur.body.trim() === text.trim();
  const valid = text.trim().length >= 50 && text.trim().length <= 20000;
  const publish = async () => {
    setBusy(true);
    try { await A.settings.putTerms({ kind, body: text.trim(), ...(kind === 'SELLER_COVENANT' ? { requiresReaccept: again } : {}) }); toast.success(`Version ${(cur?.version ?? 0) + 1} published`); q.reload(); }
    catch (e) { toast.error(apiErrorMessage(e)); }
    setBusy(false);
  };
  return (
    <div className="space-y-4">
      <div className="flex gap-2">{KINDS.map(([k, l]) => <button key={k} type="button" onClick={() => setKind(k)} className={`cursor-pointer rounded-md px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider ${kind === k ? 'bg-red-600 text-white' : 'bg-white/[0.05] text-white/60'}`}>{l}</button>)}</div>
      <ErrorLine>{q.error}</ErrorLine>
      {slot && (
        <Sec title={KINDS.find(([k]) => k === kind)[1]} sub={cur ? `Current: version ${cur.version}, published ${fmtDate(cur.createdAt)}.` : 'Nothing has been published yet.'}>
          <p className="rounded-lg bg-neutral-950 p-3 text-[11px] leading-relaxed text-white/55">Published versions are never edited. Saving creates the next version, so what each seller accepted stays on record. {kind === 'SELLER_COVENANT' ? 'New sellers accept the latest version when they sign up.' : 'The store does not show this text to buyers yet.'}</p>
          <FormField label="Text" required right={<span className={text.length > 20000 ? 'text-red-400' : ''}>{text.length} / 20000 · at least 50</span>}><textarea rows={16} disabled={!can.lead} value={text} onChange={(e) => setText(e.target.value)} className={`${inputCls} font-mono`} /></FormField>
          {kind === 'SELLER_COVENANT' && <label className="flex cursor-pointer items-start gap-2 text-xs"><input type="checkbox" disabled={!can.lead} checked={again} onChange={(e) => setAgain(e.target.checked)} className="mt-0.5 accent-red-600" /><span>Sellers must accept this version again. Leave it off for small wording fixes.</span></label>}
          {!can.lead ? <LeadOnly /> : <Btn disabled={!valid || same || busy} onClick={publish}><FiSend /> {busy ? 'Publishing…' : `Publish as version ${(cur?.version ?? 0) + 1}`}</Btn>}
          {same && <p className="text-[11px] text-white/40">The text has not changed.</p>}
          {slot.history.length > 0 && (
            <div className="space-y-1 border-t border-white/10 pt-4"><span className={`${mono} text-white/45`}>Earlier versions</span>{slot.history.map((h) => <p key={h.version} className="text-xs text-white/55">Version {h.version} · {fmtDate(h.createdAt, false)}{h.requiresReaccept ? ' · required re-acceptance' : ''}</p>)}</div>
          )}
        </Sec>
      )}
    </div>
  );
}

/* ───────── email templates ───────── */
const SAMPLE = {
  client_name: 'Test Author', book_title: 'Sovereign Rhythms', reference_code: 'TEST-0000', service_name: 'Ghostwriting', review_sla_hours: '48',
  submission_date: '24 November 2026, 11:20', quote_link: 'https://example.com/quote-link', valid_until: '8 December 2026', total: 'NGN 4,837,500.00',
  download_link: 'https://example.com/download-link', expiry_hours: '48', max_downloads: '5', period: '10 Nov to 16 Nov', net_amount: 'NGN 1,420,500.00', bank_reference: 'TEST-REF-0000',
};

export function TemplatesTab({ can }) {
  const q = useLoad(() => A.settings.templates());
  const [key, setKey] = useState('serviceRequestReceived');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const tokens = (q.data?.tokens ?? []).map((t) => (typeof t === 'string' ? t : t.key ?? t.token));
  const tpl = q.data?.templates.find((t) => t.key === key);
  useEffect(() => { if (tpl) { setSubject(tpl.subject); setBody(tpl.body); } }, [tpl?.key, tpl?.subject, tpl?.body]); // eslint-disable-line react-hooks/exhaustive-deps

  const found = [...(subject + body).matchAll(/\{\{\s*([a-z_]+)\s*\}\}/gi)].map((m) => m[1]);
  const unknown = tokens.length ? [...new Set(found.filter((x) => !tokens.includes(x)))] : [];
  const dirty = tpl && (subject !== tpl.subject || body !== tpl.body);
  const problems = [...(!subject.trim() ? ['The subject is required'] : []), ...(!body.trim() ? ['The body is required'] : []), ...(unknown.length ? [`Unknown token: ${unknown.join(', ')}`] : [])];
  const render = (s) => s.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (_m, k) => SAMPLE[k] ?? '');
  const run = async (fn, ok) => { setBusy(true); try { await fn(); if (ok) toast.success(ok); q.reload(); } catch (e) { toast.error(apiErrorMessage(e)); } setBusy(false); };

  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <div className="space-y-2">{(q.data?.templates ?? []).map((t) => (
        <button key={t.key} type="button" onClick={() => setKey(t.key)} className={`block w-full cursor-pointer rounded-lg p-3 text-left text-xs ${key === t.key ? 'bg-red-600' : 'bg-neutral-900 hover:bg-neutral-800'}`}><b className="block">{t.label}</b>{t.modified && <span className="text-[10px] opacity-70">Edited</span>}</button>
      ))}</div>
      <div className="space-y-4">
        <ErrorLine>{q.error}</ErrorLine>
        {tpl && (
          <Sec title={tpl.label} sub="Click a token to insert it where the cursor is. Unknown tokens are refused.">
            <FormField label="Subject" required><input disabled={!can.lead} value={subject} maxLength={200} onChange={(e) => setSubject(e.target.value)} className={inputCls} /></FormField>
            <div className="flex flex-wrap gap-2">{tokens.map((t) => <button key={t} type="button" disabled={!can.lead} onClick={() => setBody((b) => `${b}{{${t}}}`)} className="cursor-pointer rounded bg-white/[0.06] px-2 py-1 font-mono text-[10px] hover:bg-white/[0.12] disabled:cursor-not-allowed">{`{{${t}}}`}</button>)}</div>
            <FormField label="Body" required right={<span>{body.length} / 8000</span>} hint="A token you click is added at the end."><textarea rows={14} maxLength={8000} disabled={!can.lead} value={body} onChange={(e) => setBody(e.target.value)} className={`${inputCls} font-mono`} /></FormField>
            <Problems list={problems} />
            <div className="rounded-lg bg-neutral-950 p-4"><span className={`${mono} text-[9px] text-white/40`}>Preview with sample data</span><p className="mt-2 text-xs font-bold">{render(subject)}</p><pre className="mt-2 whitespace-pre-wrap font-sans text-xs text-white/65">{render(body)}</pre></div>
            {!can.lead ? <LeadOnly /> : (
              <div className="flex flex-wrap items-end gap-3">
                <Btn disabled={!dirty || problems.length > 0 || busy} onClick={() => run(() => A.settings.updateTemplate(key, { subject: subject.trim(), body: body.trim() }), 'Template saved')}><FiSave /> Save template</Btn>
                <FormField label="Send a test to" className="w-64" hint={dirty ? 'Save first: the test uses the saved template.' : 'Empty sends to you.'}><input type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="you@example.com" className={inputCls} /></FormField>
                <Btn variant="soft" disabled={!!dirty || busy} onClick={() => run(async () => { const r = await A.settings.testTemplate(key, to.trim() ? { to: to.trim() } : {}); toast.success(`Test sent to ${r.sentTo}`); })}><FiSend /> Send test email</Btn>
              </div>
            )}
          </Sec>
        )}
      </div>
    </div>
  );
}

/* ───────── staff roles ───────── */
const ROLE_OPTS = Object.entries(STAFF_ROLE).map(([value, v]) => ({ value, label: v.label }));

function StaffRow({ s, onSaved }) {
  const [role, setRole] = useState(s.effectiveRole);
  const [title, setTitle] = useState(s.title ?? '');
  const [on, setOn] = useState(s.isActive);
  const [busy, setBusy] = useState(false);
  const body = {};
  if (role !== s.effectiveRole) body.role = role;
  if (title.trim() !== (s.title ?? '')) body.title = title.trim() || null;
  if (on !== s.isActive) body.isActive = on;
  const dirty = Object.keys(body).length > 0;
  const save = async () => { setBusy(true); try { await A.updateStaff(s.userId, body); toast.success('Access updated'); onSaved(); } catch (e) { toast.error(apiErrorMessage(e)); } setBusy(false); };
  return (
    <tr className="border-b border-white/5 align-middle">
      <td className="p-3"><b className="block break-all">{s.email}</b><span className="text-[10px] text-white/40">{s.hasRow ? 'Custom access' : 'No role set: full access'}</span></td>
      <td className="p-3"><div className="w-44"><Select value={role} onChange={setRole} options={ROLE_OPTS} /></div><span className="mt-1 block max-w-56 text-[10px] text-white/35">{STAFF_ROLE[role]?.note}</span></td>
      <td className="p-3"><input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="Job title" className={inputCls} /></td>
      <td className="p-3"><Toggle on={on} label="Active" onChange={setOn} /></td>
      <td className="p-3 text-right"><Btn variant="soft" className="px-3 py-1.5" disabled={!dirty || busy} onClick={save}><FiSave /> Save</Btn></td>
    </tr>
  );
}

function StaffList() {
  const q = useLoad(() => A.staff());
  return (
    <Card className="space-y-3 p-5">
      <p className="text-[11px] leading-relaxed text-white/45">An admin with no role set has full Publishing access. Saving a role narrows it. Turning Active off removes their Publishing access altogether. You cannot lower your own access.</p>
      <ErrorLine>{q.error}</ErrorLine>
      <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs">
        <thead><tr className={`${mono} border-b border-white/10 text-[9px] text-white/40`}><th className="p-3">Admin</th><th className="p-3">Role</th><th className="p-3">Title</th><th className="p-3">Active</th><th className="p-3" /></tr></thead>
        <tbody>{(q.data ?? []).map((s) => <StaffRow key={`${s.userId}:${s.role}:${s.isActive}:${s.title}`} s={s} onSaved={q.reload} />)}</tbody>
      </table></div>
    </Card>
  );
}
export const StaffTab = ({ can }) => (can.lead ? <StaffList /> : <LeadOnly />);

/* ───────── audit trail ───────── */
const ENTITIES = ['REQUEST', 'QUOTE', 'PROJECT', 'BOOK', 'SELLER', 'ORDER', 'PAYOUT', 'CONTENT', 'SETTINGS'].map((v) => ({ value: v, label: v[0] + v.slice(1).toLowerCase() }));

export function AuditTab() {
  const staff = useStaffOptions();
  const [f, setF] = useState({ entity: '', actor: '', action: '', q: '', from: '', to: '' });
  const [page, setPage] = useState(1);
  const search = useDebounced(f.q.trim());
  const action = useDebounced(f.action.trim());
  const a = useLoad(() => A.audit({ entity: f.entity, actor: f.actor, action, search, from: f.from, to: f.to ? `${f.to}T23:59:59` : '', page, limit: 25 }), [f.entity, f.actor, action, search, f.from, f.to, page]);
  const set = (k, v) => { setF((p) => ({ ...p, [k]: v })); setPage(1); };
  const meta = a.data?.meta ?? { total: 0, pages: 1 };
  return (
    <div className="space-y-4">
      <Card className="flex flex-col gap-3 p-3 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="relative min-w-52 flex-1"><FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" /><input value={f.q} onChange={(e) => set('q', e.target.value)} placeholder="Search the message text…" className={`${inputCls} pl-9`} /></div>
        <Select className="lg:w-40" value={f.entity} onChange={(v) => set('entity', v)} options={[{ value: '', label: 'All areas' }, ...ENTITIES]} />
        <Select className="lg:w-52" value={f.actor} onChange={(v) => set('actor', v)} options={[{ value: '', label: 'All actors' }, { value: 'system', label: 'System / client' }, ...staff.options]} />
        <input value={f.action} onChange={(e) => set('action', e.target.value)} placeholder="Action, e.g. SENT" className={`${inputCls} lg:w-40`} />
        <input type="date" value={f.from} onChange={(e) => set('from', e.target.value)} className={`${inputCls} lg:w-40`} aria-label="From" />
        <input type="date" value={f.to} onChange={(e) => set('to', e.target.value)} className={`${inputCls} lg:w-40`} aria-label="To" />
      </Card>
      <ErrorLine>{a.error}</ErrorLine>
      <Card className="overflow-x-auto"><table className="w-full min-w-[860px] text-left text-xs">
        <thead><tr className={`${mono} border-b border-white/10 text-[9px] text-white/40`}><th className="p-3">When</th><th className="p-3">Area</th><th className="p-3">Action</th><th className="p-3">Message</th><th className="p-3">Actor</th></tr></thead>
        <tbody>{(a.data?.data ?? []).map((r) => (
          <tr key={r.id} className="border-b border-white/5 align-top"><td className="whitespace-nowrap p-3 text-white/55">{fmtDate(r.createdAt)}</td><td className="p-3"><Pill>{r.entityType}</Pill></td><td className="p-3 font-mono text-[10px]">{r.action}</td><td className="p-3 text-white/75">{r.message}</td><td className="break-all p-3 text-white/55">{r.actor}</td></tr>
        ))}</tbody>
      </table>
        {a.loading && !a.data && <p className="p-6 font-mono text-xs font-bold">LOADING…</p>}
        {a.data && !a.data.data.length && <p className="p-10 text-center text-sm text-white/40">No activity matches these filters.</p>}
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-white/50"><span>{meta.total} event(s)</span>{meta.pages > 1 && <Pagination page={page} pages={Math.min(meta.pages, 12)} onPage={setPage} />}</div>
    </div>
  );
}