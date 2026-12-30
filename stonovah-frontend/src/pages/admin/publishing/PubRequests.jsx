import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiSearch, FiDownload } from 'react-icons/fi';
import { Card, Btn, PageHeader, Pill } from '../ui';
import { Pagination, inputCls, Select } from '../ui2';
import { useLoad, ErrorLine } from '../adminBits';
import { ago, useDebounced } from '../adminLive';
import { apiErrorMessage } from '../../../api/apiClient';
import { downloadBlob } from '../../../api/pubHttp';
import { adminPublishingApi as A } from '../../../api/adminPublishing';
import { usePubConfig, labelOf } from './pubLive';
import { mono, REQ_STATUS, SERVICE_OPTIONS } from './pubAdmin';
import { Tag, useStaffOptions } from './pubAdminBits';

const PAGE = 15;

export default function PubRequests() {
  const navigate = useNavigate();
  const { config } = usePubConfig();
  const staff = useStaffOptions();
  const [tab, setTab] = useState('');
  const [unread, setUnread] = useState(false);
  const [q, setQ] = useState('');
  const [assigned, setAssigned] = useState('');
  const [service, setService] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const search = useDebounced(q.trim());
  const filters = { status: tab ? [tab] : undefined, unread: unread ? 'true' : undefined, search, assigned, service, sort };
  const list = useLoad(() => A.requests.list({ ...filters, page, limit: PAGE }), [tab, unread, search, assigned, service, sort, page]);
  const rows = list.data?.data ?? [];
  const meta = list.data?.meta ?? { total: 0, pages: 1 };
  const counts = list.data?.counts ?? {};
  const reset = () => setPage(1);
  const [busy, setBusy] = useState(false);

  const cards = [
    { key: 'all', label: 'Total', value: counts.total ?? 0, active: !tab && !unread, go: () => { setTab(''); setUnread(false); reset(); } },
    { key: 'unread', label: 'Unread', value: counts.unread ?? 0, dot: true, active: unread, go: () => { setTab(''); setUnread(true); reset(); } },
    ...Object.entries(REQ_STATUS).map(([k, v]) => ({ key: k, label: v.label, value: counts[k] ?? 0, active: tab === k && !unread, go: () => { setTab(k); setUnread(false); reset(); } })),
  ];
  const exportCsv = async () => {
    setBusy(true);
    try { await downloadBlob(A.requests.exportCsv(filters), 'publishing-requests.csv'); } catch (e) { toast.error(apiErrorMessage(e)); }
    setBusy(false);
  };

  return (
    <>
      <PageHeader eyebrow="INTAKE" title="Service requests" desc="Briefs from the public Publishing forms. Triage them, assign an editor and move them to a quote or a meeting.">
        <Btn variant="soft" onClick={exportCsv} disabled={busy}><FiDownload /> {busy ? 'Preparing…' : 'Export CSV'}</Btn>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        {cards.map((c) => (
          <button key={c.key} type="button" onClick={c.go} className={`cursor-pointer rounded-xl border p-4 text-left transition ${c.active ? 'border-red-600 bg-red-600/10' : 'border-white/[0.07] bg-[#161616] hover:border-white/25'}`}>
            <span className={`${mono} flex items-center gap-1.5 text-[9px] text-white/45`}>{c.dot && c.value > 0 && <span className="h-1.5 w-1.5 rounded-full bg-red-500" />}{c.label}</span>
            <b className="mt-2 block text-3xl font-black">{c.value}</b>
          </button>
        ))}
      </div>

      <Card className="flex flex-col gap-3 p-3 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="relative min-w-52 flex-1"><FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" /><input value={q} onChange={(e) => { setQ(e.target.value); reset(); }} placeholder="Search reference, name, email, book title…" className={`${inputCls} pl-9`} /></div>
        <Select className="lg:w-48" value={service} onChange={(v) => { setService(v); reset(); }} options={[{ value: '', label: 'All services' }, ...SERVICE_OPTIONS]} />
        <Select className="lg:w-52" value={assigned} onChange={(v) => { setAssigned(v); reset(); }} options={[{ value: '', label: 'All editors' }, { value: 'unassigned', label: 'Unassigned' }, ...staff.options]} />
        <Select className="lg:w-36" value={sort} onChange={(v) => { setSort(v); reset(); }} options={[{ value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' }]} />
      </Card>
      <ErrorLine>{list.error}</ErrorLine>

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-xs">
          <thead><tr className={`${mono} border-b border-white/10 text-[9px] text-white/40`}>{['Request', 'Author', 'Service', 'Book', 'Budget', 'Editor', 'Status'].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} onClick={() => navigate(`/admin/publishing/requests/${r.id}`)} className="cursor-pointer border-b border-white/5 align-top transition hover:bg-white/[0.04]">
                <td className="p-3"><span className="flex items-center gap-2">{!r.readAt && <span className="h-2 w-2 rounded-full bg-red-500" title="Unread" />}<b className="font-mono">{r.reference}</b></span><span className="mt-1 block text-[10px] text-white/40">{ago(r.submittedAt)}{r.fileCount > 0 && ` · ${r.fileCount} file${r.fileCount === 1 ? '' : 's'}`}</span></td>
                <td className="p-3"><b className="block">{r.name}</b><span className="block text-white/50">{r.email}</span>{r.phone && <span className="block text-white/40">{r.phone}</span>}</td>
                <td className="p-3"><Pill>{r.serviceName}</Pill>{r.responsePref && <span className="mt-1 block text-[10px] uppercase text-white/35">Wants a {r.responsePref === 'MEETING' ? 'meeting' : 'quote'}</span>}</td>
                <td className="p-3"><b className="block">{r.bookTitle || '—'}</b>{r.wordCount && <span className="text-white/45">{r.wordCount.toLocaleString('en-NG')} words</span>}</td>
                <td className="p-3 text-white/70">{r.budgetTier ? labelOf(config?.intake?.budgetTiers, r.budgetTier) : '—'}</td>
                <td className="p-3 text-white/60">{r.assignedToEmail ?? 'Unassigned'}</td>
                <td className="p-3"><Tag map={REQ_STATUS} value={r.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.loading && !list.data && <p className="p-6 font-mono text-xs font-bold">LOADING…</p>}
        {list.data && !rows.length && <p className="p-10 text-center text-sm text-white/40">No requests match these filters.</p>}
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-white/50">
        <span>Showing {rows.length} of {meta.total} request(s)</span>
        {meta.pages > 1 && <Pagination page={page} pages={meta.pages} onPage={setPage} />}
      </div>
    </>
  );
}