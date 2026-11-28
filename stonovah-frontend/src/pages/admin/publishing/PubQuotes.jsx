import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiSearch } from 'react-icons/fi';
import { Card, Btn, PageHeader, Modal } from '../ui';
import { Pagination, inputCls, Select, FormField } from '../ui2';
import { useLoad, ErrorLine } from '../adminBits';
import { fmtDate, useDebounced } from '../adminLive';
import { apiErrorMessage } from '../../../api/apiClient';
import { adminPublishingApi as A } from '../../../api/adminPublishing';
import { usePubAccess } from './usePubAccess';
import { mono, ngn, QUOTE_STATUS, SERVICE_OPTIONS } from './pubAdmin';
import { Tag, Stat, QpTabs, useStaffOptions } from './pubAdminBits';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function NewQuote({ onClose }) {
  const navigate = useNavigate();
  const [f, setF] = useState({ serviceType: 'GENERAL', title: '', clientName: '', clientEmail: '' });
  const [busy, setBusy] = useState(false);
  const ok = f.title.trim() && f.clientName.trim() && EMAIL.test(f.clientEmail.trim());
  const go = async () => {
    setBusy(true);
    try { const q = await A.quotes.create({ serviceType: f.serviceType, title: f.title.trim(), clientName: f.clientName.trim(), clientEmail: f.clientEmail.trim() }); navigate(`/admin/publishing/quotes/${q.id}`); }
    catch (e) { toast.error(apiErrorMessage(e)); setBusy(false); }
  };
  return (
    <Modal open onClose={() => !busy && onClose()} width="max-w-lg">
      <div className="space-y-4 p-6">
        <h2 className="pr-10 text-xl font-black">New quote</h2>
        <p className="text-xs text-white/55">To quote a submitted request, open the request and press “Create a quote”. That fills in the client and, for Idea to Book, the services they ticked.</p>
        <FormField label="Service" required><Select value={f.serviceType} onChange={(v) => setF({ ...f, serviceType: v })} options={SERVICE_OPTIONS} /></FormField>
        <FormField label="Title" required><input className={inputCls} maxLength={160} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></FormField>
        <FormField label="Client name" required><input className={inputCls} maxLength={120} value={f.clientName} onChange={(e) => setF({ ...f, clientName: e.target.value })} /></FormField>
        <FormField label="Client email" required><input type="email" className={inputCls} value={f.clientEmail} onChange={(e) => setF({ ...f, clientEmail: e.target.value })} /></FormField>
        <div className="flex gap-2"><Btn variant="soft" disabled={busy} onClick={onClose}>Cancel</Btn><Btn disabled={!ok || busy} onClick={go}>{busy ? 'Creating…' : 'Create draft'}</Btn></div>
      </div>
    </Modal>
  );
}

export default function PubQuotes() {
  const navigate = useNavigate();
  const { can } = usePubAccess();
  const staff = useStaffOptions();
  const [tab, setTab] = useState('');
  const [q, setQ] = useState('');
  const [service, setService] = useState('');
  const [lead, setLead] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const search = useDebounced(q.trim());
  const list = useLoad(() => A.quotes.list({ status: tab ? [tab] : undefined, search, service, lead, sort, page, limit: 15 }), [tab, search, service, lead, sort, page]);
  const rows = list.data?.data ?? [];
  const meta = list.data?.meta ?? { total: 0, pages: 1 };
  const counts = list.data?.counts ?? {};
  const s = list.data?.stats;
  const reset = () => setPage(1);

  return (
    <>
      <PageHeader eyebrow="COMMERCIAL" title="Quotes & projects" desc="Itemised quotes sent to clients, then the projects that follow once they accept.">
        <QpTabs active="quotes" />
        {can.write && <Btn onClick={() => setOpen(true)}>New quote</Btn>}
      </PageHeader>

      {s && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Open quotes" value={s.active.count} sub={`${ngn(s.active.valueKobo, true)} in drafts and sent`} />
          <Stat label="Awaiting the client" value={s.awaitingClient.count} sub={`${s.awaitingClient.expiringThisWeek} expiring this week${s.awaitingClient.avgDaysWaiting != null ? ` · waiting ${s.awaitingClient.avgDaysWaiting} days on average` : ''}`} />
          <Stat label="Acceptance, last 90 days" value={s.conversion90d.pct == null ? '—' : `${s.conversion90d.pct}%`} sub={`${s.conversion90d.accepted} accepted of ${s.conversion90d.settled} settled`} />
          <Stat label="Average quote value" value={s.averageValueKobo == null ? '—' : ngn(s.averageValueKobo, true)} sub="Sent quotes, last 90 days" />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {[['', 'All', counts.total ?? 0], ...Object.entries(QUOTE_STATUS).map(([k, v]) => [k, v.label, counts[k] ?? 0])].map(([k, l, n]) => (
          <button key={k || 'all'} type="button" onClick={() => { setTab(k); reset(); }} className={`cursor-pointer rounded-md px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider ${tab === k ? 'bg-red-600 text-white' : 'bg-white/5 text-white/60 hover:text-white'}`}>{l} ({n})</button>
        ))}
      </div>

      <Card className="flex flex-col gap-3 p-3 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="relative min-w-52 flex-1"><FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" /><input value={q} onChange={(e) => { setQ(e.target.value); reset(); }} placeholder="Search reference, title, client, request…" className={`${inputCls} pl-9`} /></div>
        <Select className="lg:w-44" value={service} onChange={(v) => { setService(v); reset(); }} options={[{ value: '', label: 'All services' }, ...SERVICE_OPTIONS]} />
        <Select className="lg:w-52" value={lead} onChange={(v) => { setLead(v); reset(); }} options={[{ value: '', label: 'All leads' }, { value: 'unassigned', label: 'Unassigned' }, ...staff.options]} />
        <Select className="lg:w-40" value={sort} onChange={(v) => { setSort(v); reset(); }} options={[{ value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' }, { value: 'value', label: 'Highest value' }]} />
      </Card>
      <ErrorLine>{list.error}</ErrorLine>

      <Card className="overflow-x-auto">
        <table className="w-full min-w-215 text-left text-xs">
          <thead><tr className={`${mono} border-b border-white/10 text-[9px] text-white/40`}>{['Quote', 'Client', 'Service', 'Total', 'Valid until', 'Lead', 'Status'].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} onClick={() => navigate(`/admin/publishing/quotes/${r.id}`)} className="cursor-pointer border-b border-white/5 align-top hover:bg-white/4">
                <td className="p-3"><b className="font-mono">{r.reference}</b> <span className="text-white/40">V{r.version}</span><span className="mt-1 block max-w-64 truncate font-semibold">{r.title}</span>{r.request && <span className="text-[10px] text-white/40">from {r.request.reference}</span>}</td>
                <td className="p-3"><b className="block">{r.clientName}</b><span className="text-white/50">{r.clientEmail}</span></td>
                <td className="p-3 text-white/70">{r.serviceName}</td>
                <td className="p-3 font-bold">{ngn(r.totalKobo, true)}</td>
                <td className="p-3 text-white/60">{r.validUntil ? fmtDate(r.validUntil, false) : '—'}</td>
                <td className="p-3 text-white/60">{r.leadEmail ?? 'Unassigned'}</td>
                <td className="p-3"><Tag map={QUOTE_STATUS} value={r.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.loading && !list.data && <p className="p-6 font-mono text-xs font-bold">LOADING…</p>}
        {list.data && !rows.length && <p className="p-10 text-center text-sm text-white/40">No quotes match these filters.</p>}
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-white/50"><span>Showing {rows.length} of {meta.total}</span>{meta.pages > 1 && <Pagination page={page} pages={meta.pages} onPage={setPage} />}</div>
      {open && <NewQuote onClose={() => setOpen(false)} />}
    </>
  );
}