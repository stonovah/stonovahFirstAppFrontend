import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  FiAlertOctagon, FiArrowUpRight, FiBookOpen, FiMonitor, FiRefreshCw, FiSearch, FiShield, FiTrash2,
} from 'react-icons/fi';
import { drmAdminApi } from '../../../api/drm';
import { apiErrorMessage } from '../../../api/apiClient';
import { buildDrmRebuildPayload } from '../../../utils/drmEndpoints';
import { PageHeader } from '../ui';
import {
  Breadcrumb, Btn, Card, ErrorLine, FormField, Loading, Modal, Pagination, Pill, Select, inputCls, mono,
} from './pubUi';
import { usePubLoad, fmtDate, fmtBytes } from './pubLive';
import { usePubAccess } from './usePubAccess';

const list = (payload) => (Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : []);
const meta = (payload) => payload?.meta || {};
const pick = (row, key) => String(key || '').split('.').reduce((value, part) => value?.[part], row);
const text = (value, fallback = '—') => value === undefined || value === null || value === '' ? fallback : String(value);
const toneOf = (status) => {
  const s = String(status || '').toUpperCase();
  if (['READY', 'ACTIVE', 'COMPLETE', 'COMPLETED', 'REVOKED'].includes(s)) return 'green';
  if (['FAILED', 'COMPROMISED', 'REVOKED_ACCESS'].includes(s)) return 'red';
  if (['QUEUED', 'BUILDING', 'PENDING', 'FORCED_UPDATE'].includes(s)) return 'amber';
  return 'grey';
};

function DrmNoAccess() {
  return (
    <Card className="p-8 text-center">
      <FiShield className="mx-auto text-3xl text-red-500" />
      <h2 className="mt-4 text-xl font-black">Publishing access required</h2>
      <p className="mt-2 text-sm text-white/55">You need publishing read access to view DRM operations.</p>
    </Card>
  );
}

function DrmTable({ columns, rows, empty = 'Nothing to show.' }) {
  if (!rows.length) return <p className="py-12 text-center font-mono text-xs text-white/40">{empty}</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-white/10 text-white/40">
            {columns.map((c) => <th key={c.key} className={`${mono} px-3 py-3 font-bold`}>{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.id || row.deviceId || row.auditId || i} className="border-b border-white/[0.06] last:border-0 hover:bg-white/[0.02]">
              {columns.map((c) => <td key={c.key} className="px-3 py-3 align-top text-white/70">{c.render ? c.render(row) : text(pick(row, c.key))}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DrmPager({ meta: m, page, limit, onPage }) {
  const pages = Math.max(1, Number(m.pages || Math.ceil((Number(m.total || 0) / limit)) || 1));
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
      <p className={`${mono} text-white/35`}>{m.total != null ? `${m.total} records` : `Page ${page}`}</p>
      <Pagination page={Number(m.page || page)} pages={pages} onPage={onPage} />
    </div>
  );
}

function DrmStatus({ value }) {
  return <Pill tone={toneOf(value)}>{text(value, 'unknown')}</Pill>;
}

function ConfirmAction({ open, title, body, confirmLabel, danger, busy, onClose, onConfirm, children }) {
  return (
    <Modal open={open} onClose={onClose} width="max-w-lg">
      <div className="space-y-5 p-7">
        <div className="flex items-center gap-3">
          {danger && <FiAlertOctagon className="text-2xl text-red-500" />}
          <h3 className="text-xl font-black">{title}</h3>
        </div>
        <p className="text-sm leading-relaxed text-white/55">{body}</p>
        {children}
        <div className="flex flex-wrap justify-end gap-2">
          <Btn variant="soft" onClick={onClose}>Cancel</Btn>
          <Btn onClick={onConfirm} disabled={!!busy}>{busy || confirmLabel}</Btn>
        </div>
      </div>
    </Modal>
  );
}

function DrmShell({ crumbs, eyebrow, title, desc, children, actions }) {
  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Publishing', to: '/admin/publishing/overview' }, { label: 'DRM', to: '/admin/publishing/drm' }, ...crumbs]} />
      <PageHeader eyebrow={eyebrow} title={title} desc={desc}>{actions}</PageHeader>
      {children}
    </div>
  );
}

function DrmSearch({ value, onChange, placeholder }) {
  return (
    <div className="relative w-full sm:w-72">
      <FiSearch className="pointer-events-none absolute left-3 top-3 text-white/35" />
      <input className={`${inputCls} pl-9`} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  );
}

function StatCard({ label, value, icon: Icon }) {
  return (
    <Card className="space-y-3 p-5">
      <div className="flex items-center justify-between">
        <p className={`${mono} text-white/40`}>{label}</p>
        {Icon && <Icon className="text-red-500" />}
      </div>
      <p className="text-3xl font-black">{text(value, '0')}</p>
    </Card>
  );
}

export function PubDrmOverview() {
  const { can, loaded } = usePubAccess();
  const overview = usePubLoad(() => drmAdminApi.overview(), []);
  if (loaded && !can.read) return <DrmNoAccess />;
  const d = overview.data || {};
  const stats = d.stats || d.counts || d;
  return (
    <DrmShell crumbs={[{ label: 'Overview' }]} eyebrow="Secure editions" title="DRM operations"
      desc="Build health, device activity, and access state across protected editions."
      actions={<Link to="/admin/publishing/drm/packages" className="inline-flex items-center gap-2 rounded-md bg-[#e10613] px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider">View packages <FiArrowUpRight /></Link>}>
      <ErrorLine>{overview.error}</ErrorLine>
      {overview.loading && !overview.data && <Loading />}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Packages" value={stats.packages ?? stats.totalPackages} icon={FiBookOpen} />
        <StatCard label="Versions ready" value={stats.readyVersions ?? stats.versionsReady} icon={FiShield} />
        <StatCard label="Building" value={stats.building ?? stats.queuedBuilds} icon={FiRefreshCw} />
        <StatCard label="Devices" value={stats.devices ?? stats.activeDevices} icon={FiMonitor} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {[
          ['Packages', '/admin/publishing/drm/packages', 'Catalogue, editions, and build state.'],
          ['Devices', '/admin/publishing/drm/devices', 'Registered readers and revocations.'],
          ['Audit trail', '/admin/publishing/drm/audit', 'Every protected-reader action.'],
        ].map(([label, to, copy]) => (
          <Link key={to} to={to} className="rounded-xl border border-white/[0.07] bg-[#161616] p-5 transition hover:border-red-500/40">
            <p className="text-lg font-black">{label}</p>
            <p className="mt-2 text-xs text-white/50">{copy}</p>
            <p className={`${mono} mt-4 flex items-center gap-2 text-red-400`}>Open <FiArrowUpRight /></p>
          </Link>
        ))}
      </div>
      {d.message && <Card className="p-5 text-sm text-white/60">{d.message}</Card>}
    </DrmShell>
  );
}

export function PubDrmPackages() {
  const { can, loaded } = usePubAccess();
  const [filters, setFilters] = useState({ search: '', status: '', format: '', page: 1, limit: 20 });
  const rows = usePubLoad(() => drmAdminApi.packages(filters), [filters.search, filters.status, filters.format, filters.page, filters.limit]);
  const [busy, setBusy] = useState('');
  const [rebuildOpen, setRebuildOpen] = useState(false);
  const [rebuild, setRebuild] = useState({ bookId: '', format: '', sourceFileId: '' });
  if (loaded && !can.read) return <DrmNoAccess />;
  const m = meta(rows.data);

  const runRebuild = async () => {
    const body = buildDrmRebuildPayload(rebuild);
    if (!body.bookId || !['PDF', 'EPUB'].includes(body.format)) {
      toast.error('Enter a book ID and select a format.');
      return;
    }
    setBusy('Rebuilding…');
    try {
      await drmAdminApi.rebuild(body);
      toast.success('Rebuild requested.');
      setRebuildOpen(false);
      setRebuild({ bookId: '', format: '', sourceFileId: '' });
      rows.reload();
    } catch (e) { toast.error(apiErrorMessage(e)); }
    finally { setBusy(''); }
  };

  return (
    <DrmShell crumbs={[{ label: 'Packages' }]} eyebrow="Protected catalogue" title="DRM packages"
      desc="Track build status and rebuild protected editions when a version needs to be regenerated."
      actions={can.write && <Btn onClick={() => setRebuildOpen(true)}><FiRefreshCw /> Rebuild</Btn>}>
      <Card className="p-5">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <DrmSearch value={filters.search} onChange={(v) => setFilters((f) => ({ ...f, search: v, page: 1 }))} placeholder="Search title, author, or package ID…" />
          <Select value={filters.status} onChange={(v) => setFilters((f) => ({ ...f, status: v, page: 1 }))} placeholder="All statuses"
            options={[{ value: 'READY', label: 'Ready' }, { value: 'QUEUED', label: 'Queued' }, { value: 'BUILDING', label: 'Building' }, { value: 'FAILED', label: 'Failed' }]} />
          <Select value={filters.format} onChange={(v) => setFilters((f) => ({ ...f, format: v, page: 1 }))} placeholder="All formats"
            options={[{ value: 'PDF', label: 'PDF' }, { value: 'EPUB', label: 'EPUB' }]} />
        </div>
        <ErrorLine>{rows.error}</ErrorLine>
        {rows.loading && !rows.data && <Loading />}
        <DrmTable empty="No DRM packages match these filters." columns={[
          { key: 'title', label: 'Package', render: (r) => <Link to={`/admin/publishing/drm/packages/${r.id || r.packageId}`} className="font-bold hover:text-red-400">{text(r.title || r.bookTitle || r.packageTitle, r.id || r.packageId)}</Link> },
          { key: 'format', label: 'Format' },
          { key: 'version', label: 'Version' },
          { key: 'status', label: 'Status', render: (r) => <DrmStatus value={r.status} /> },
          { key: 'resources', label: 'Resources' },
          { key: 'lastBuildAt', label: 'Last build', render: (r) => fmtDate(r.lastBuildAt || r.updatedAt) },
          { key: 'id', label: '', render: (r) => <Link to={`/admin/publishing/drm/packages/${r.id || r.packageId}`} className="text-red-400 hover:text-red-300">Open <FiArrowUpRight className="inline" /></Link> },
        ]} rows={list(rows.data)} />
        <DrmPager meta={m} page={filters.page} limit={filters.limit} onPage={(p) => setFilters((f) => ({ ...f, page: p }))} />
      </Card>
      <ConfirmAction open={rebuildOpen} title="Request a rebuild" body="This queues a fresh protected build for the matching package or version."
        confirmLabel="Request rebuild" busy={busy} onClose={() => setRebuildOpen(false)} onConfirm={runRebuild}>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="Book ID"><input className={inputCls} value={rebuild.bookId} onChange={(e) => setRebuild((x) => ({ ...x, bookId: e.target.value }))} /></FormField>
          <FormField label="Format">
            <Select value={rebuild.format} onChange={(v) => setRebuild((x) => ({ ...x, format: v }))} placeholder="Select format"
              options={[{ value: 'PDF', label: 'PDF' }, { value: 'EPUB', label: 'EPUB' }]} />
          </FormField>
          <FormField label="Source file ID (optional)"><input className={inputCls} value={rebuild.sourceFileId} onChange={(e) => setRebuild((x) => ({ ...x, sourceFileId: e.target.value }))} /></FormField>
        </div>
      </ConfirmAction>
    </DrmShell>
  );
}

export function PubDrmPackageDetail() {
  const { id } = useParams();
  const { can, loaded } = usePubAccess();
  const detail = usePubLoad(() => drmAdminApi.package(id), [id]);
  const [busy, setBusy] = useState('');
  if (loaded && !can.read) return <DrmNoAccess />;
  const d = detail.data || {};
  const versions = Array.isArray(d.versions) ? d.versions : [];
  const packageId = d.id || d.packageId || id;

  const rebuild = async () => {
    const body = buildDrmRebuildPayload({
      bookId: d.bookId || d.book?.id,
      format: d.format,
      sourceFileId: versions.find((v) => v.sourceFileId)?.sourceFileId,
    });
    if (!body.bookId || !['PDF', 'EPUB'].includes(body.format)) {
      toast.error('This package is missing a book ID or format.');
      return;
    }
    setBusy('Rebuilding…');
    try { await drmAdminApi.rebuild(body); toast.success('Rebuild requested.'); detail.reload(); }
    catch (e) { toast.error(apiErrorMessage(e)); }
    finally { setBusy(''); }
  };

  return (
    <DrmShell crumbs={[{ label: 'Packages', to: '/admin/publishing/drm/packages' }, { label: 'Detail' }]}
      eyebrow="Package detail" title={text(d.title || d.bookTitle, 'Protected package')} desc={text(d.description, 'Build history and protected versions.')}
      actions={can.write && <Btn onClick={rebuild} disabled={!!busy}><FiRefreshCw /> {busy || 'Rebuild package'}</Btn>}>
      <ErrorLine>{detail.error}</ErrorLine>
      {detail.loading && !detail.data && <Loading />}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Package ID" value={packageId} icon={FiShield} />
        <StatCard label="Format" value={d.format} icon={FiBookOpen} />
        <StatCard label="Versions" value={versions.length || d.versionCount} icon={FiRefreshCw} />
        <StatCard label="Status" value={text(d.status)} icon={FiMonitor} />
      </div>
      <Card className="p-5">
        <h2 className="mb-4 text-lg font-black">Versions</h2>
        <DrmTable empty="No versions recorded for this package." columns={[
          { key: 'version', label: 'Version' },
          { key: 'status', label: 'Status', render: (r) => <DrmStatus value={r.status} /> },
          { key: 'buildStatus', label: 'Build' },
          { key: 'createdAt', label: 'Created', render: (r) => fmtDate(r.createdAt) },
          { key: 'id', label: '', render: (r) => <Link to={`/admin/publishing/drm/versions/${r.id || r.packageVersionId}`} className="text-red-400 hover:text-red-300">Open <FiArrowUpRight className="inline" /></Link> },
        ]} rows={versions} />
      </Card>
    </DrmShell>
  );
}

export function PubDrmVersionDetail() {
  const { id } = useParams();
  const { can, loaded } = usePubAccess();
  const detail = usePubLoad(() => drmAdminApi.version(id), [id]);
  const [busy, setBusy] = useState('');
  const [action, setAction] = useState('');
  const [reason, setReason] = useState('');
  if (loaded && !can.read) return <DrmNoAccess />;
  const d = detail.data || {};
  const exhausted = Number(d.attempts ?? 0) >= Number(d.maxAttempts ?? 5);

  const rebuildFromVersion = async () => {
    const body = buildDrmRebuildPayload({
      bookId: d.package?.bookId,
      format: d.package?.format || d.format,
      sourceFileId: d.sourceFileId,
    });
    if (!body.bookId || !['PDF', 'EPUB'].includes(body.format)) {
      toast.error('This version is missing rebuild metadata.');
      return;
    }
    setBusy('Rebuilding…');
    try { await drmAdminApi.rebuild(body); toast.success('Rebuild requested.'); detail.reload(); }
    catch (e) { toast.error(apiErrorMessage(e)); }
    finally { setBusy(''); }
  };

  const run = async () => {
    setBusy(`${action}…`);
    try {
      if (action === 'retry') await drmAdminApi.retryVersion(id);
      if (action === 'compromise') await drmAdminApi.compromiseVersion(id, { reason });
      if (action === 'forceUpdate') await drmAdminApi.forceUpdateVersion(id, { reason });
      toast.success('Action completed.');
      setAction(''); setReason(''); detail.reload();
    } catch (e) { toast.error(apiErrorMessage(e)); }
    finally { setBusy(''); }
  };

  const actions = {
    retry: { title: 'Retry this build', body: 'This starts another build attempt for the current protected version.', label: 'Retry build' },
    compromise: { title: 'Mark as compromised', body: 'This disables the current key material. Readers will be asked to move to a safe version.', label: 'Mark compromised', danger: true },
    forceUpdate: { title: 'Force an update', body: 'Existing readers will be required to acknowledge the new version before reading.', label: 'Force update', danger: true },
  };
  const current = actions[action];

  return (
    <DrmShell crumbs={[{ label: 'Packages', to: '/admin/publishing/drm/packages' }, { label: 'Version' }]}
      eyebrow="Version detail" title={text(d.title || d.packageTitle, `Version ${text(d.version, id)}`)} desc="Build state, key material, and reader-visible resources."
      actions={can.write && <>
        <Btn variant="soft" onClick={() => setAction('retry')} disabled={!!busy || exhausted}><FiRefreshCw /> Retry</Btn>
        {exhausted && <Btn onClick={rebuildFromVersion} disabled={!!busy}>{busy === 'Rebuilding…' ? busy : 'Rebuild new version'}</Btn>}
        <Btn variant="soft" onClick={() => setAction('forceUpdate')} disabled={!!busy}>Force update</Btn>
        <Btn onClick={() => setAction('compromise')} disabled={!!busy}><FiAlertOctagon /> Compromise</Btn>
      </>}>
      <ErrorLine>{detail.error}</ErrorLine>
      {detail.loading && !detail.data && <Loading />}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Version" value={d.version} icon={FiBookOpen} />
        <StatCard label="Status" value={text(d.status)} icon={FiShield} />
        <StatCard label="Attempts" value={`${text(d.attempts, '0')}/${text(d.maxAttempts, '5')}`} icon={FiRefreshCw} />
        <StatCard label="Format" value={d.package?.format || d.format} icon={FiMonitor} />
        <StatCard label="Resources" value={d.resourceCount || d.resources?.length} icon={FiMonitor} />
      </div>
      <Card className="space-y-3 p-5 font-mono text-[11px] text-white/55">
        <p>Version ID: <b className="text-white/85">{text(d.id || d.packageVersionId || id)}</b></p>
        <p>CEK ID: <b className="text-white/85">{text(d.cekId)}</b></p>
        <p>Source hash: <b className="break-all text-white/85">{text(d.sourceSha256)}</b></p>
        <p>Updated: <b className="text-white/85">{fmtDate(d.updatedAt, true)}</b></p>
      </Card>
      {Array.isArray(d.resources) && (
        <Card className="p-5">
          <h2 className="mb-4 text-lg font-black">Resources</h2>
          <DrmTable empty="No resources recorded." columns={[
            { key: 'resourceId', label: 'Resource' },
            { key: 'kind', label: 'Kind' },
            { key: 'mimeType', label: 'Type' },
            { key: 'chunks', label: 'Chunks', render: (r) => Array.isArray(r.chunks) ? r.chunks.length : text(r.chunkCount) },
            { key: 'sizeBytes', label: 'Size', render: (r) => fmtBytes(r.sizeBytes ?? r.plaintextLength) },
          ]} rows={d.resources} />
        </Card>
      )}
      <ConfirmAction open={!!current} title={current?.title} body={current?.body} confirmLabel={current?.label} danger={current?.danger}
        busy={busy} onClose={() => setAction('')} onConfirm={run}>
        {action !== 'retry' && <FormField label="Reason" hint="Recorded in the audit trail."><textarea className={`${inputCls} min-h-24`} value={reason} onChange={(e) => setReason(e.target.value)} /></FormField>}
      </ConfirmAction>
    </DrmShell>
  );
}

export function PubDrmDevices() {
  const { can, loaded } = usePubAccess();
  const [filters, setFilters] = useState({ search: '', status: '', page: 1, limit: 20 });
  const rows = usePubLoad(() => drmAdminApi.devices(filters), [filters.search, filters.status, filters.page, filters.limit]);
  const [target, setTarget] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState('');
  if (loaded && !can.read) return <DrmNoAccess />;
  const m = meta(rows.data);

  const revoke = async () => {
    setBusy('Revoking…');
    try {
      await drmAdminApi.revokeDevice(target.deviceId || target.id, { reason: reason || 'Revoked by Publishing admin' });
      toast.success('Device revoked.');
      setTarget(null); setReason(''); rows.reload();
    } catch (e) { toast.error(apiErrorMessage(e)); }
    finally { setBusy(''); }
  };

  return (
    <DrmShell crumbs={[{ label: 'Devices' }]} eyebrow="Reader devices" title="DRM devices"
      desc="Registered reader devices, their key state, and revocation controls.">
      <Card className="p-5">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <DrmSearch value={filters.search} onChange={(v) => setFilters((f) => ({ ...f, search: v, page: 1 }))} placeholder="Search device ID, customer, or order…" />
          <Select value={filters.status} onChange={(v) => setFilters((f) => ({ ...f, status: v, page: 1 }))} placeholder="All states"
            options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'REVOKED', label: 'Revoked' }]} />
        </div>
        <ErrorLine>{rows.error}</ErrorLine>
        {rows.loading && !rows.data && <Loading />}
        <DrmTable empty="No devices match these filters." columns={[
          { key: 'deviceId', label: 'Device' },
          { key: 'customerName', label: 'Customer', render: (r) => text(r.customerName || r.customerEmail || r.orderToken) },
          { key: 'bookTitle', label: 'Book', render: (r) => text(r.bookTitle || r.title || r.packageId) },
          { key: 'status', label: 'Status', render: (r) => <DrmStatus value={r.status || (r.revokedAt ? 'REVOKED' : 'ACTIVE')} /> },
          { key: 'lastSeenAt', label: 'Last seen', render: (r) => fmtDate(r.lastSeenAt || r.updatedAt, true) },
          { key: 'actions', label: '', render: (r) => can.write && !(r.status === 'REVOKED' || r.revokedAt)
            ? <button type="button" onClick={() => setTarget(r)} className="cursor-pointer font-bold text-red-400 hover:text-red-300"><FiTrash2 className="mr-1 inline" /> Revoke</button> : null },
        ]} rows={list(rows.data)} />
        <DrmPager meta={m} page={filters.page} limit={filters.limit} onPage={(p) => setFilters((f) => ({ ...f, page: p }))} />
      </Card>
      <ConfirmAction open={!!target} title="Revoke this device" body="The device will lose access and must register again on its next protected session." confirmLabel="Revoke device" danger
        busy={busy} onClose={() => setTarget(null)} onConfirm={revoke}>
        <FormField label="Reason" hint="Recorded in the audit trail."><textarea className={`${inputCls} min-h-24`} value={reason} onChange={(e) => setReason(e.target.value)} /></FormField>
      </ConfirmAction>
    </DrmShell>
  );
}

export function PubDrmAudit() {
  const { can, loaded } = usePubAccess();
  const [filters, setFilters] = useState({ search: '', action: '', status: '', from: '', to: '', page: 1, limit: 20 });
  const rows = usePubLoad(() => drmAdminApi.audit(filters), [filters.search, filters.action, filters.status, filters.from, filters.to, filters.page, filters.limit]);
  if (loaded && !can.read) return <DrmNoAccess />;
  const m = meta(rows.data);
  return (
    <DrmShell crumbs={[{ label: 'Audit' }]} eyebrow="Accountability" title="DRM audit trail"
      desc="Protected session, grant, device, and build actions recorded by the API.">
      <Card className="p-5">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <DrmSearch value={filters.search} onChange={(v) => setFilters((f) => ({ ...f, search: v, page: 1 }))} placeholder="Search actor, device, or resource…" />
          <Select value={filters.action} onChange={(v) => setFilters((f) => ({ ...f, action: v, page: 1 }))} placeholder="All actions"
            options={['rebuild', 'retry', 'compromise', 'forceUpdate', 'session', 'grant', 'revokeDevice'].map((v) => ({ value: v, label: v }))} />
          <Select value={filters.status} onChange={(v) => setFilters((f) => ({ ...f, status: v, page: 1 }))} placeholder="All results"
            options={[{ value: 'SUCCESS', label: 'Success' }, { value: 'FAILURE', label: 'Failure' }]} />
          <input type="date" className={`${inputCls} sm:w-40`} value={filters.from} onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value, page: 1 }))} />
          <input type="date" className={`${inputCls} sm:w-40`} value={filters.to} onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value, page: 1 }))} />
        </div>
        <ErrorLine>{rows.error}</ErrorLine>
        {rows.loading && !rows.data && <Loading />}
        <DrmTable empty="No audit events match these filters." columns={[
          { key: 'createdAt', label: 'When', render: (r) => fmtDate(r.createdAt, true) },
          { key: 'action', label: 'Action' },
          { key: 'actor', label: 'Actor', render: (r) => text(r.actor || r.actorEmail || r.adminName) },
          { key: 'status', label: 'Result', render: (r) => <DrmStatus value={r.status} /> },
          { key: 'target', label: 'Target', render: (r) => text(r.target || r.resourceId || r.deviceId || r.packageVersionId) },
          { key: 'detail', label: 'Detail', render: (r) => <span className="line-clamp-2 text-white/50">{text(r.detail || r.message)}</span> },
        ]} rows={list(rows.data)} />
        <DrmPager meta={m} page={filters.page} limit={filters.limit} onPage={(p) => setFilters((f) => ({ ...f, page: p }))} />
      </Card>
    </DrmShell>
  );
}
