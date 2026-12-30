import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { Toggle, Select } from '../ui2';
import { useLoad } from '../adminBits';
import { adminMusicApi as A } from '../../../api/adminMusic';
import { Panel, Button, Badge, Pager, Empty, Dialog, AField, SplitView, inputCls, useDebounced, useAction, pretty, statusTone } from '../talent/talentKit';
import { JsonField, NairaField } from './musicAdminBits';
import { confirmDialog } from '../../../components/ConfirmDialog';

const formFrom = (s) => ({
  stageId: s.stage?.id || s.stageId || '',
  name: s.name || '', slug: s.slug || '', summary: s.summary || '', description: s.description || '',
  heroImageUrl: s.heroImageUrl || '', revisionInfo: s.revisionInfo || '',
  revisionRounds: s.revisionRounds == null ? '' : String(s.revisionRounds), rightsRoyalties: s.rightsRoyalties || '',
  whatYouGet: s.whatYouGet ?? null, productionSteps: s.productionSteps ?? null,
  customerRequirements: s.customerRequirements ?? null, samples: s.samples ?? null,
  isFullPackage: !!s.isFullPackage, isPinned: !!s.isPinned, featured: !!s.featured,
  sortOrder: String(s.sortOrder ?? 0), relatedServiceIds: s.relatedServiceIds || [],
});

function OptionsPanel({ serviceId }) {
  const q = useLoad(() => A.services.options.list(serviceId), [serviceId]);
  const { isBusy, run } = useAction();
  const [editing, setEditing] = useState(null);
  const rows = q.data || [];
  const blank = { key: '', name: '', description: '', priceKobo: null, sortOrder: '0', active: true };
  const open = (o) => setEditing(o ? { id: o.id, key: o.key || '', name: o.name || '', description: o.description || '', priceKobo: o.priceKobo ?? null, sortOrder: String(o.sortOrder ?? 0), active: !!o.active } : { ...blank });

  const submit = () => {
    if (!editing.key.trim() || !editing.name.trim()) return toast.error('Add an option key and name.');
    const sortOrder = Number(editing.sortOrder);
    if (!Number.isInteger(sortOrder)) return toast.error('Sort order must be a whole number.');
    const body = { key: editing.key.trim(), name: editing.name.trim(), description: editing.description.trim() || null, priceKobo: editing.priceKobo, sortOrder, active: editing.active };
    run(() => (editing.id ? A.services.options.update(serviceId, editing.id, body) : A.services.options.create(serviceId, body)), editing.id ? 'Option saved' : 'Option added', async () => { setEditing(null); await q.reload(); });
  };

  const move = (index, dir) => {
    const next = [...rows];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    run('reorder', () => A.services.options.reorder(serviceId, next.map((x) => x.id)), 'Order saved', q.reload);
  };

  return (
    <Panel title={`Options (${rows.length})`} aside={<Button onClick={() => open(null)}>Add option</Button>}>
      <p className="mb-3 text-xs text-white/45">Options are the selectable add-ons shown inside this service in the package builder.</p>
      {q.error && <p className="mb-2 text-sm text-red-300">{q.error}</p>}
      {rows.length === 0 && !q.loading && <Empty>No options yet.</Empty>}
      <ul className="divide-y divide-white/[0.06]">
        {rows.map((o, i) => (
          <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-white">{o.name} <span className="font-mono text-[10px] text-white/30">{o.key}</span> {o.active ? null : <Badge>Inactive</Badge>}</p>
              <p className="text-xs text-white/45">{o.description || 'No description'}{o.priceKobo ? ` • ₦${(Number(o.priceKobo) / 100).toLocaleString()}` : ''}</p>
            </div>
            <div className="flex items-center gap-1">
              <Button variant="ghost" disabled={i === 0} onClick={() => move(i, -1)}>↑</Button>
              <Button variant="ghost" disabled={i === rows.length - 1} onClick={() => move(i, 1)}>↓</Button>
              <Button variant="ghost" onClick={() => open(o)}>Edit</Button>
              <Button variant="danger" busy={isBusy('delete')} onClick={async () => { if (!(await confirmDialog({ title: `Delete “${o.name}”?`, message: 'This option is removed from the service in the package builder.', confirmLabel: 'Delete' }))) return; run('delete', () => A.services.options.remove(serviceId, o.id), 'Option deleted', q.reload); }}>Delete</Button>
            </div>
          </li>
        ))}
      </ul>
      {editing && (
        <Dialog title={editing.id ? 'Edit option' : 'Add option'} onClose={() => setEditing(null)}>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <AField label="Key"><input className={inputCls} value={editing.key} onChange={(e) => setEditing((p) => ({ ...p, key: e.target.value }))} placeholder="e.g. mix" /></AField>
              <AField label="Name"><input className={inputCls} value={editing.name} onChange={(e) => setEditing((p) => ({ ...p, name: e.target.value }))} /></AField>
            </div>
            <AField label="Description"><textarea rows={2} className={inputCls} value={editing.description} onChange={(e) => setEditing((p) => ({ ...p, description: e.target.value }))} /></AField>
            <div className="grid gap-3 sm:grid-cols-2">
              <NairaField label="Price" valueKobo={editing.priceKobo} onChange={(v) => setEditing((p) => ({ ...p, priceKobo: v }))} hint="Leave empty if pricing is confirmed later." />
              <AField label="Sort order"><input inputMode="numeric" className={inputCls} value={editing.sortOrder} onChange={(e) => setEditing((p) => ({ ...p, sortOrder: e.target.value }))} /></AField>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-black/30 p-3"><span className="text-sm text-white/70">Active</span><Toggle label="Active" on={editing.active} onChange={(on) => setEditing((p) => ({ ...p, active: on }))} /></div>
            <Button busy={isBusy('save')} onClick={submit}>{editing.id ? 'Save option' : 'Add option'}</Button>
          </div>
        </Dialog>
      )}
    </Panel>
  );
}

function ServiceEditor({ id, stages, allServices, onChanged, onDeleted }) {
  const q = useLoad(() => A.services.get(id), [id]);
  const { isBusy, run } = useAction();
  const [form, setForm] = useState(null);
  const s = q.data?.id === id ? q.data : null;
  useEffect(() => { if (s) setForm(formFrom(s)); }, [s]);

  if (q.error) return <Panel><p className="text-sm text-red-300">{q.error}</p></Panel>;
  if (!s || !form) return <Panel><p className="text-sm text-white/40">Loading…</p></Panel>;

  const base = formFrom(s);
  const dirty = JSON.stringify(form) !== JSON.stringify(base);
  const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));
  const setVal = (k) => (v) => setForm((p) => ({ ...p, [k]: v }));
  const refresh = async () => { await q.reload(); onChanged(); };

  const save = () => {
    if (!form.name.trim()) return toast.error('Add a service name.');
    if (!form.stageId) return toast.error('Choose a stage.');
    const sortOrder = Number(form.sortOrder);
    if (!Number.isInteger(sortOrder)) return toast.error('Sort order must be a whole number.');
    const revisionRounds = form.revisionRounds === '' ? null : Number(form.revisionRounds);
    if (revisionRounds !== null && (!Number.isInteger(revisionRounds) || revisionRounds < 0)) return toast.error('Revision rounds must be a whole number.');
    const body = {
      stageId: form.stageId,
      name: form.name.trim(),
      ...(form.slug.trim() ? { slug: form.slug.trim() } : {}),
      summary: form.summary.trim() || null,
      description: form.description.trim() || null,
      heroImageUrl: form.heroImageUrl.trim() || null,
      whatYouGet: form.whatYouGet, productionSteps: form.productionSteps,
      customerRequirements: form.customerRequirements, samples: form.samples,
      revisionInfo: form.revisionInfo.trim() || null,
      revisionRounds,
      rightsRoyalties: form.rightsRoyalties.trim() || null,
      isFullPackage: form.isFullPackage, isPinned: form.isPinned, featured: form.featured,
      sortOrder,
      relatedServiceIds: form.relatedServiceIds,
    };
    run(() => A.services.update(id, body), 'Service saved', refresh);
  };

  return (
    <div className="space-y-4">
      <Panel title={s.name} aside={<span className="flex items-center gap-2"><Badge tone={statusTone(s.status)}>{pretty(s.status)}</Badge><span className="font-mono text-[10px] text-white/30">/{s.slug}</span></span>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <AField label="Stage *"><Select value={form.stageId} onChange={setVal('stageId')} options={stages.map((st) => ({ value: st.id, label: st.name }))} className="w-full" /></AField>
          <AField label="Name *"><input className={inputCls} value={form.name} onChange={set('name')} /></AField>
          <AField label="Slug"><input className={inputCls} value={form.slug} onChange={set('slug')} placeholder="Generated from name if empty" /></AField>
          <AField label="Sort order"><input inputMode="numeric" className={inputCls} value={form.sortOrder} onChange={set('sortOrder')} /></AField>
          <div className="sm:col-span-2"><AField label="Summary"><textarea rows={2} className={inputCls} value={form.summary} onChange={set('summary')} /></AField></div>
          <div className="sm:col-span-2"><AField label="Description"><textarea rows={5} className={inputCls} value={form.description} onChange={set('description')} /></AField></div>
          <div className="sm:col-span-2"><AField label="Hero image URL"><input className={inputCls} value={form.heroImageUrl} onChange={set('heroImageUrl')} placeholder="https://…" /></AField></div>
          <AField label="Revision info"><input className={inputCls} value={form.revisionInfo} onChange={set('revisionInfo')} /></AField>
          <AField label="Revision rounds"><input className={inputCls} value={form.revisionRounds} onChange={set('revisionRounds')} placeholder="e.g. 2" /></AField>
          <div className="sm:col-span-2"><AField label="Rights and royalties"><textarea rows={4} className={inputCls} value={form.rightsRoyalties} onChange={set('rightsRoyalties')} /></AField></div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <JsonField label="What you get (JSON)" value={form.whatYouGet} onChange={setVal('whatYouGet')} rows={5} hint={'Array of strings, e.g. ["Original score"]'} />
          <JsonField label="How it works / steps (JSON)" value={form.productionSteps} onChange={setVal('productionSteps')} rows={5} hint="Array of strings." />
          <JsonField label="What we need from you (JSON)" value={form.customerRequirements} onChange={setVal('customerRequirements')} rows={5} hint="Array of strings." />
          <JsonField label="Samples (JSON)" value={form.samples} onChange={setVal('samples')} rows={5} hint='Array of {"name":"…","url":"https://…"} or URLs.' />
        </div>

        <div className="mt-5 space-y-2">
          <div className="flex items-center justify-between rounded-lg bg-black/30 p-3"><span className="text-sm text-white/75">Full package</span><Toggle label="Full package" on={form.isFullPackage} onChange={(v) => setForm((p) => ({ ...p, isFullPackage: v }))} /></div>
          <div className="flex items-center justify-between rounded-lg bg-black/30 p-3"><span className="text-sm text-white/75">Pinned</span><Toggle label="Pinned" on={form.isPinned} onChange={(v) => setForm((p) => ({ ...p, isPinned: v }))} /></div>
          <div className="flex items-center justify-between rounded-lg bg-black/30 p-3"><span className="text-sm text-white/75">Featured</span><Toggle label="Featured" on={form.featured} onChange={(v) => setForm((p) => ({ ...p, featured: v }))} /></div>
        </div>

        <div className="mt-5">
          <AField label="Related services">
            <Select
              multiple
              value={form.relatedServiceIds.map(String)}
              onChange={(ids) => setForm((p) => ({ ...p, relatedServiceIds: ids }))}
              options={allServices.filter((x) => x.id !== id).map((x) => ({ value: x.id, label: x.name }))}
              placeholder="Select related services…"
              className="w-full"
            />
          </AField>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <Button busy={isBusy('save')} disabled={!dirty} onClick={save}>{dirty ? 'Save changes' : 'Saved'}</Button>
          <Button variant="ghost" busy={isBusy('publish')} onClick={() => run('publish', () => A.services.publish(id), 'Published', refresh)}>Publish</Button>
          <Button variant="ghost" busy={isBusy('draft')} onClick={() => run('draft', () => A.services.draft(id), 'Moved to draft', refresh)}>Draft</Button>
          <Button variant="ghost" busy={isBusy('archive')} onClick={() => run('archive', () => A.services.archive(id), 'Archived', refresh)}>Archive</Button>
          <Button variant="danger" busy={isBusy('delete')} onClick={async () => { if (!(await confirmDialog({ title: `Delete “${s.name}”?`, message: 'The service and its options are removed from the public site and package builder.', confirmLabel: 'Delete' }))) return; run('delete', () => A.services.remove(id), 'Service deleted', onDeleted); }}>Delete</Button>
        </div>
      </Panel>
      <OptionsPanel serviceId={id} />
    </div>
  );
}

export default function MusicServices() {
  const [sp, setSp] = useSearchParams();
  const id = sp.get('id') || '';
  const [term, setTerm] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const qterm = useDebounced(term);
  const q = useLoad(() => A.services.list({ page, limit: 20, q: qterm, status: status || undefined }), [page, qterm, status]);
  const stages = useLoad(() => A.stages.list(), []);
  const all = useLoad(() => A.services.list({ limit: 100 }), []);
  const { isBusy, run } = useAction();
  const [dlg, setDlg] = useState(false);
  const [n, setN] = useState({ stageId: '', name: '', slug: '', summary: '' });
  const rows = q.data?.data || [];
  const stageRows = stages.data || [];
  const allRows = all.data?.data || [];

  const create = () => {
    if (!n.name.trim()) return toast.error('Add a name.');
    if (!n.stageId) return toast.error('Choose a stage.');
    run(
      () => A.services.create({ stageId: n.stageId, name: n.name.trim(), ...(n.slug.trim() ? { slug: n.slug.trim() } : {}), ...(n.summary.trim() ? { summary: n.summary.trim() } : {}), status: 'DRAFT' }),
      'Service created (draft)',
      (s) => { setDlg(false); setN({ stageId: '', name: '', slug: '', summary: '' }); q.reload(); setSp({ id: s.id }, { replace: true }); },
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Music" title="Services" desc="Services, packages and options shown on the public site and used by the builder.">
        <Button onClick={() => setDlg(true)}>New service</Button>
      </PageHeader>
      <SplitView
        list={(
          <Panel>
            <input className={`${inputCls} mb-2`} placeholder="Search services…" value={term} onChange={(e) => { setTerm(e.target.value); setPage(1); }} />
            <Select value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: '', label: 'All statuses' }, ...['DRAFT', 'PUBLISHED', 'ARCHIVED'].map((s) => ({ value: s, label: pretty(s) }))]} className="mb-3 w-full" />
            {q.error && <p className="mb-2 text-sm text-red-300">{q.error}</p>}
            <ul className="divide-y divide-white/[0.06]">
              {rows.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => setSp({ id: s.id }, { replace: true })} className={`w-full rounded-lg px-2 py-3 text-left hover:bg-white/5 ${id === s.id ? 'bg-white/[0.07]' : ''}`}>
                    <span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-bold text-white">{s.name}</span><Badge tone={statusTone(s.status)}>{pretty(s.status)}</Badge></span>
                    <span className="mt-0.5 block truncate text-xs text-white/45">{s.stage?.name || 'No stage'} • /{s.slug}{s.isFullPackage ? ' • Full package' : ''}</span>
                  </button>
                </li>
              ))}
            </ul>
            {!q.loading && rows.length === 0 && <Empty>No services yet.</Empty>}
            <Pager meta={q.data?.meta} onPage={setPage} />
          </Panel>
        )}
        detail={id
          ? <ServiceEditor key={id} id={id} stages={stageRows} allServices={allRows} onChanged={q.reload} onDeleted={() => { setSp({}, { replace: true }); q.reload(); }} />
          : <Panel><Empty>Select a service to edit it and its options.</Empty></Panel>}
      />

      {dlg && (
        <Dialog title="New service" onClose={() => setDlg(false)}>
          <div className="space-y-3">
            <AField label="Stage *"><Select value={n.stageId} onChange={(v) => setN((p) => ({ ...p, stageId: v }))} options={[{ value: '', label: 'Select…' }, ...stageRows.map((s) => ({ value: s.id, label: s.name }))]} className="w-full" /></AField>
            <AField label="Name *"><input className={inputCls} value={n.name} onChange={(e) => setN((p) => ({ ...p, name: e.target.value }))} /></AField>
            <AField label="Slug (optional)"><input className={inputCls} value={n.slug} onChange={(e) => setN((p) => ({ ...p, slug: e.target.value }))} placeholder="Generated from the name" /></AField>
            <AField label="Summary"><textarea rows={2} className={inputCls} value={n.summary} onChange={(e) => setN((p) => ({ ...p, summary: e.target.value }))} /></AField>
            <Button busy={isBusy('create')} onClick={create}>Create service</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
