import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { FiSearch, FiStar, FiSave, FiMessageSquare, FiUser } from 'react-icons/fi';
import { Card, Pill, Btn, PageHeader } from '../ui';
import { Pagination, FormField, inputCls, Select } from '../ui2';
import { adminApi } from '../../../api/admin';
import { apiErrorMessage } from '../../../api/apiClient';
import { useLoad, ErrorLine, humanize } from '../adminBits';
import { fmtDate, ago, useDebounced } from '../adminLive';

const STATUS = { NEW: { label: 'New', tone: 'solid' }, IN_REVIEW: { label: 'In review', tone: 'amber' }, RESOLVED: { label: 'Resolved', tone: 'green' }, ARCHIVED: { label: 'Archived', tone: 'grey' } };
const CATEGORIES = { GENERAL: 'General', BUG_REPORT: 'Bug report', FEATURE_REQUEST: 'Feature request', EVENT_ISSUE: 'Event issue', TICKET_ISSUE: 'Ticket issue', PAYMENT_ISSUE: 'Payment issue', COMPLIMENT: 'Compliment', OTHER: 'Other' };
const PAGE = 20;

export default function AdminFeedback() {
  const [tab, setTab] = useState('');
  const [category, setCategory] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [selId, setSelId] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const search = useDebounced(q.trim());

  const list = useLoad(() => adminApi.feedback.list({ status: tab, category, search, page, limit: PAGE }), [tab, category, search, page]);
  const detail = useLoad(() => (selId ? adminApi.feedback.get(selId) : Promise.resolve(null)), [selId]);

  const rows = list.data?.data || [];
  const counts = list.data?.counts || {};
  const meta = list.data?.meta || { total: 0, pages: 1 };
  const total = Object.values(counts).reduce((s, n) => s + n, 0);
  const r = detail.data;

  useEffect(() => { if (!selId && rows.length) setSelId(rows[0].id); }, [rows, selId]);
  useEffect(() => { setNote(r?.adminNote || ''); }, [r?.id, r?.adminNote]);

  const act = async (fn, msg) => {
    try { await fn(); if (msg) toast.success(msg); detail.reload(); list.reload(); }
    catch (e) { toast.error(apiErrorMessage(e)); }
  };
  const saveNote = () => act(async () => {
    setBusy(true);
    try { await adminApi.feedback.update(r.id, { adminNote: note.trim() || null }); toast.success('Internal note saved'); }
    finally { setBusy(false); }
  });

  return (
    <>
      <PageHeader eyebrow="PUBLIC FEEDBACK" title="Feedback Inbox" desc="Read feedback from eventgoers and organisers, triage by status, and keep internal notes for the team." />

      <Card className="p-3 flex flex-col xl:flex-row gap-3 xl:items-center">
        <div className="flex flex-wrap gap-2 flex-1">
          {[['', `All (${total})`], ...Object.entries(STATUS).map(([k, v]) => [k, `${v.label} (${counts[k] || 0})`])].map(([k, l]) => (
            <button key={k} type="button" onClick={() => { setTab(k); setPage(1); }} className={`text-xs font-bold px-3 py-2 rounded-lg cursor-pointer transition ${tab === k ? 'bg-red-600' : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-300'}`}>{l}</button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="w-48">
            <Select value={category} onChange={(v) => { setCategory(v); setPage(1); }} options={[{ value: '', label: 'All categories' }, ...Object.entries(CATEGORIES).map(([k, v]) => ({ value: k, label: v }))]} />
          </div>
          <div className="relative"><FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" /><input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search subject, message, email…" className={`${inputCls} pl-9 xl:w-72`} /></div>
        </div>
      </Card>
      <ErrorLine>{list.error}</ErrorLine>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-4 space-y-3">
          {rows.map((x, i) => (
            <motion.button key={x.id} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }} type="button" onClick={() => setSelId(x.id)}
              className={`w-full text-left bg-black text-white rounded-2xl p-4 space-y-1.5 font-mono shadow-xl cursor-pointer border-l-4 transition ${selId === x.id ? 'border-red-600 ring-1 ring-red-600' : 'border-neutral-700 hover:border-neutral-500'}`}>
              <div className="flex flex-wrap justify-between gap-2 text-[10px] font-bold"><span className="text-neutral-500">{ago(x.createdAt)}</span><Pill tone={STATUS[x.status]?.tone || 'grey'}>{STATUS[x.status]?.label || x.status}</Pill></div>
              <b className="text-base font-black font-sans leading-tight block">{x.subject}</b>
              <span className="text-[10px] text-neutral-400 block">{CATEGORIES[x.category] || humanize(x.category)} • {x.isAnonymous ? 'Anonymous' : x.submitterEmail || 'Guest'}{x.rating ? ` • ${x.rating}★` : ''}</span>
            </motion.button>
          ))}
          {list.loading && !list.data && <p className="font-mono text-xs font-bold">LOADING…</p>}
          {list.data && !rows.length && <Card className="p-8 text-center text-sm text-neutral-400">No feedback matches.</Card>}
          {meta.pages > 1 && <div className="flex justify-center"><Pagination page={page} pages={meta.pages} onPage={setPage} /></div>}
        </div>

        {r && (
          <Card key={r.id} className="xl:col-span-8 p-5 space-y-5 border-t-2 border-t-red-600">
            <div className="flex flex-col lg:flex-row justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2 text-[10px] font-bold">
                  <Pill tone="solid">FB {String(r.id).slice(-8).toUpperCase()}</Pill>
                  <Pill>{CATEGORIES[r.category] || humanize(r.category)}</Pill>
                  <Pill>Received {fmtDate(r.createdAt)}</Pill>
                  {r.contextType && <Pill>{humanize(r.contextType)}: {r.contextId}</Pill>}
                </div>
                <h2 className="text-2xl font-black font-sans leading-tight">{r.subject}</h2>
              </div>
              <div className="lg:w-56 shrink-0">
                <Select value={r.status} onChange={(v) => act(() => adminApi.feedback.update(r.id, { status: v }), 'Status updated')} options={Object.entries(STATUS).map(([k, v]) => ({ value: k, label: `Status: ${v.label}` }))} className="w-full" />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-400 border-y border-neutral-800 py-3">
              <span className="inline-flex items-center gap-1.5"><FiUser className="text-red-500" /> {r.isAnonymous ? 'Anonymous submission' : r.submitterEmail || 'Guest (no email)'}</span>
              {r.rating > 0 && <span className="inline-flex items-center gap-1 text-[#FFBF00]">{Array.from({ length: r.rating }, (_, i) => <FiStar key={i} fill="currentColor" />)} {r.rating}/5</span>}
              {r.updatedAt !== r.createdAt && <span>Updated {fmtDate(r.updatedAt)}</span>}
            </div>

            <div className="space-y-2">
              <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-neutral-500">Message</span>
              <p className="whitespace-pre-line rounded-lg border border-neutral-800 bg-black p-4 text-sm leading-relaxed text-neutral-200">{r.message}</p>
            </div>

            <FormField label="Internal admin note (not shown to the public)">
              <textarea rows={4} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add context, follow-up actions, or resolution details…" className={inputCls} />
            </FormField>
            <div className="flex justify-end">
              <Btn disabled={busy || note.trim() === (r.adminNote || '').trim()} onClick={saveNote}><FiSave /> {busy ? 'Saving…' : 'Save note'}</Btn>
            </div>
          </Card>
        )}

        {!r && !list.loading && <Card className="xl:col-span-8 p-10 text-center text-sm text-neutral-500"><FiMessageSquare className="mx-auto mb-3 text-2xl text-red-500" />Select a feedback item to read the full message.</Card>}
      </div>
    </>
  );
}
