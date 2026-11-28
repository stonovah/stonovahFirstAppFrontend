import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiSearch } from 'react-icons/fi';
import { Card, PageHeader, Bar } from '../ui';
import { inputCls, Select } from '../ui2';
import { useLoad, ErrorLine } from '../adminBits';
import { fmtDate, useDebounced } from '../adminLive';
import { adminPublishingApi as A } from '../../../api/adminPublishing';
import { mono, ngn, PROJECT_STAGE, PROJECT_STAGES, PROJECT_STATUS, SERVICE_OPTIONS } from './pubAdmin';
import { Tag, QpTabs, useStaffOptions } from './pubAdminBits';

export default function PubProjects() {
  const staff = useStaffOptions();
  const [q, setQ] = useState('');
  const [service, setService] = useState('');
  const [lead, setLead] = useState('');
  const [status, setStatus] = useState('');
  const search = useDebounced(q.trim());
  const list = useLoad(() => A.projects.list({ search, service, lead, status: status ? [status] : undefined }), [search, service, lead, status]);
  const rows = list.data?.data ?? [];
  const by = (stage) => list.data?.byStage.find((g) => g.stage === stage);

  return (
    <>
      <PageHeader eyebrow="DELIVERY" title="Quotes & projects" desc="Active work by stage. Open a project to log milestones, record payments and message the client.">
        <QpTabs active="projects" />
      </PageHeader>
      <Card className="flex flex-col gap-3 p-3 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="relative min-w-52 flex-1"><FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search reference, title, client…" className={`${inputCls} pl-9`} /></div>
        <Select className="lg:w-44" value={service} onChange={setService} options={[{ value: '', label: 'All services' }, ...SERVICE_OPTIONS]} />
        <Select className="lg:w-52" value={lead} onChange={setLead} options={[{ value: '', label: 'All leads' }, { value: 'unassigned', label: 'Unassigned' }, ...staff.options]} />
        <Select className="lg:w-56" value={status} onChange={setStatus} options={[{ value: '', label: 'Active, on hold, recently done' }, ...Object.entries(PROJECT_STATUS).map(([value, v]) => ({ value, label: v.label }))]} />
      </Card>
      <ErrorLine>{list.error}</ErrorLine>
      {!list.data && list.loading && <p className="font-mono text-xs font-bold">LOADING…</p>}
      {list.data?.meta.total > list.data?.meta.shown && <p className="text-xs text-amber-300">Showing the {list.data.meta.shown} most recently updated of {list.data.meta.total} projects. Narrow the filters to see the rest.</p>}

      {list.data && (
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
          {PROJECT_STAGES.map((stage) => {
            const col = rows.filter((r) => r.stage === stage);
            const g = by(stage);
            return (
              <div key={stage} className="space-y-3">
                <div className="rounded-lg bg-white/[0.04] px-4 py-3"><p className={`${mono} text-red-400`}>{PROJECT_STAGE[stage]}</p><p className="mt-1 text-xs text-white/55">{g?.count ?? 0} project{g?.count === 1 ? '' : 's'} · {ngn(g?.contractKobo ?? 0, true)}</p></div>
                {col.map((p) => (
                  <Link key={p.id} to={`/admin/publishing/projects/${p.id}`} className="block rounded-xl border border-white/[0.07] bg-[#161616] p-4 transition-colors hover:border-white/25">
                    <div className="flex items-start justify-between gap-2"><b className="font-mono text-[11px]">{p.reference}</b><Tag map={PROJECT_STATUS} value={p.status} /></div>
                    <p className="mt-2 line-clamp-2 font-bold leading-snug">{p.title}</p>
                    <p className="mt-1 text-xs text-white/50">{p.clientName} · {p.serviceName}</p>
                    <div className="mt-3"><Bar percent={p.progressPct} /><p className="mt-1 text-[10px] text-white/40">{p.progressPct}% of milestones{p.phaseLabel ? ` · ${p.phaseLabel}` : ''}</p></div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-white/45">
                      <span>{p.leadEmail ?? 'No lead'}</span>
                      <span>{p.dueDate ? `Due ${fmtDate(p.dueDate, false)}` : 'No due date'}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs"><b>{ngn(p.contractKobo, true)}</b>{p.openProofs > 0 && <span className="text-amber-300">{p.openProofs} open proof{p.openProofs === 1 ? '' : 's'}</span>}</div>
                  </Link>
                ))}
                {!col.length && <p className="rounded-lg border border-dashed border-white/10 p-4 text-center text-xs text-white/30">Nothing here</p>}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}