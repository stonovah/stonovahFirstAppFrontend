// /admin/talent/categories — API: categories CRUD + publish, facets CRUD
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { Toggle, Select } from '../ui2';
import { useLoad } from '../adminBits';
import { adminTalentApi as A } from '../../../api/adminTalent';
import { Panel, Button, Badge, Pager, Empty, Dialog, AField, SplitView, inputCls, useDebounced, useAction, pretty } from './talentKit';
import { confirmDialog } from '../../../components/ConfirmDialog';

// ───────── facets ─────────
// Facet types: only "select" appears in the API docs. "text" is assumed: confirm with the backend.
const FACET_TYPES = ['select', 'text'];
const blankFacet = { key: '', label: '', type: 'select', options: '', required: false, active: true, sortOrder: '0' };

function FacetsPanel({ categoryId }) {
  const q = useLoad(() => A.facets.list({ categoryId, limit: 100 }), [categoryId]);
  const { isBusy, run } = useAction();
  const [editing, setEditing] = useState(null); // null | { id? , ...form }
  const rows = q.data?.data || [];

  const open = (fct) => setEditing(fct
    ? { id: fct.id, key: fct.key, label: fct.label, type: fct.type, options: (fct.options || []).join('\n'), required: !!fct.required, active: !!fct.active, sortOrder: String(fct.sortOrder ?? 0) }
    : { ...blankFacet });

  const submit = () => {
    const options = editing.options.split('\n').map((s) => s.trim()).filter(Boolean);
    const key = editing.key.trim();
    if (!key || /\s/.test(key)) { toast.error('The key is required and can’t contain spaces (for example “genre”).'); return; }
    if (!editing.label.trim()) { toast.error('Add a label.'); return; }
    if (editing.type === 'select' && options.length === 0) { toast.error('Add at least one option, one per line.'); return; }
    const sortOrder = Number(editing.sortOrder);
    if (!Number.isInteger(sortOrder)) { toast.error('Sort order must be a whole number.'); return; }
    const body = { key, label: editing.label.trim(), type: editing.type, options, required: editing.required, active: editing.active, sortOrder };
    run(
      () => (editing.id ? A.facets.update(editing.id, body) : A.facets.create({ categoryId, ...body })),
      editing.id ? 'Facet updated' : 'Facet added',
      async () => { setEditing(null); await q.reload(); },
    );
  };

  const toggleActive = (fct, active) => {
    const prev = q.data;
    q.setData((d) => ({ ...d, data: d.data.map((x) => (x.id === fct.id ? { ...x, active } : x)) }));
    run(`facet-${fct.id}`, () => A.facets.update(fct.id, { active }), null).then((r) => { if (r === undefined) q.setData(() => prev); });
  };

  return (
    <Panel title={`Filters and spec fields (${rows.length})`} aside={<Button onClick={() => open(null)}>Add facet</Button>}>
      <p className="mb-4 text-xs text-white/45">Facets become the filters on the public roster and the spec fields on each talent’s profile.</p>
      {q.error && <p className="mb-3 text-sm text-red-300">{q.error}</p>}
      {rows.length === 0 && !q.loading ? <Empty>No facets yet.</Empty> : (
        <ul className="divide-y divide-white/[0.06]">
          {rows.slice().sort((a, b) => a.sortOrder - b.sortOrder).map((x) => (
            <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-white">{x.label} <span className="font-mono text-[10px] text-white/30">{x.key}</span></p>
                <p className="truncate text-xs text-white/45">{pretty(x.type)}{x.options?.length ? ` • ${x.options.join(', ')}` : ''}{x.required ? ' • Required' : ''}</p>
              </div>
              <div className="flex items-center gap-3">
                <Toggle label={`${x.label} active`} on={x.active} onChange={(on) => toggleActive(x, on)} />
                <Button variant="ghost" onClick={() => open(x)}>Edit</Button>
                <Button variant="danger" busy={isBusy('action')} onClick={async () => { if (!(await confirmDialog({ title: `Delete the “${x.label}” facet?`, message: 'Talent values saved for this facet are removed.', confirmLabel: 'Delete' }))) return; run(() => A.facets.remove(x.id), 'Facet deleted', q.reload); }}>Delete</Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <Dialog title={editing.id ? 'Edit facet' : 'Add facet'} onClose={() => setEditing(null)}>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <AField label="Label"><input className={inputCls} value={editing.label} onChange={(e) => setEditing((p) => ({ ...p, label: e.target.value }))} placeholder="Genre" /></AField>
              <AField label="Key"><input className={inputCls} value={editing.key} onChange={(e) => setEditing((p) => ({ ...p, key: e.target.value }))} placeholder="genre" /></AField>
            </div>
            <AField label="Type"><Select className="w-full" value={editing.type} onChange={(v) => setEditing((p) => ({ ...p, type: v }))} options={FACET_TYPES.map((t) => ({ value: t, label: pretty(t) }))} /></AField>
            {editing.type === 'select' && <AField label="Options (one per line)"><textarea rows={5} className={inputCls} value={editing.options} onChange={(e) => setEditing((p) => ({ ...p, options: e.target.value }))} /></AField>}
            <AField label="Sort order"><input inputMode="numeric" className={inputCls} value={editing.sortOrder} onChange={(e) => setEditing((p) => ({ ...p, sortOrder: e.target.value }))} /></AField>
            <label className="flex items-center gap-2 text-sm text-white/70"><input type="checkbox" className="h-4 w-4 accent-[#e10613]" checked={editing.required} onChange={(e) => setEditing((p) => ({ ...p, required: e.target.checked }))} />Required on every profile</label>
            <label className="flex items-center gap-2 text-sm text-white/70"><input type="checkbox" className="h-4 w-4 accent-[#e10613]" checked={editing.active} onChange={(e) => setEditing((p) => ({ ...p, active: e.target.checked }))} />Active</label>
            <Button busy={isBusy('facet-save')} onClick={submit}>{editing.id ? 'Save facet' : 'Add facet'}</Button>
          </div>
        </Dialog>
      )}
    </Panel>
  );
}

// ───────── category editor ─────────
const formFromCategory = (c) => ({
  name: c.name || '', description: c.description || '', icon: c.icon || '',
  sortOrder: String(c.sortOrder ?? 0), active: !!c.active, featured: !!c.featured,
});

function CategoryEditor({ id, onChanged, onDeleted }) {
  const q = useLoad(() => A.categories.get(id), [id]);
  const { isBusy, run } = useAction();
  const [form, setForm] = useState(null);
  const c = q.data?.id === id ? q.data : null;
  useEffect(() => { if (c) setForm(formFromCategory(c)); }, [c]);

  if (q.error) return <Panel><p className="text-sm text-red-300">{q.error}</p></Panel>;
  if (!c || !form) return <Panel><p className="text-sm text-white/40">Loading…</p></Panel>;

  const base = formFromCategory(c);
  const dirty = JSON.stringify(form) !== JSON.stringify(base);
  const refresh = async () => { await q.reload(); onChanged(); };
  const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));

  const save = () => {
    if (!form.name.trim()) { toast.error('Name can’t be empty.'); return; }
    const sortOrder = Number(form.sortOrder);
    if (!Number.isInteger(sortOrder)) { toast.error('Sort order must be a whole number.'); return; }
    const patch = {};
    if (form.name !== base.name) patch.name = form.name.trim();
    if (form.description !== base.description) patch.description = form.description.trim() || null;
    if (form.icon !== base.icon) patch.icon = form.icon.trim() || null;
    if (form.sortOrder !== base.sortOrder) patch.sortOrder = sortOrder;
    if (form.active !== base.active) patch.active = form.active;
    if (form.featured !== base.featured) patch.featured = form.featured;
    run(() => A.categories.update(id, patch), 'Category saved', refresh);
  };

  return (
    <div className="space-y-4">
      <Panel title={c.name} aside={<span className="flex items-center gap-2">{c.active ? <Badge tone="green">Live</Badge> : <Badge>Inactive</Badge>}{c.featured && <Badge tone="amber">Featured</Badge>}<span className="font-mono text-[10px] text-white/30">/{c.slug}</span></span>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <AField label="Name"><input className={inputCls} value={form.name} onChange={set('name')} /></AField>
          <AField label="Icon"><input className={inputCls} value={form.icon} onChange={set('icon')} placeholder="mic" /></AField>
          <div className="sm:col-span-2"><AField label="Description (shown on the public site)"><textarea rows={3} className={inputCls} value={form.description} onChange={set('description')} /></AField></div>
          <AField label="Sort order"><input inputMode="numeric" className={inputCls} value={form.sortOrder} onChange={set('sortOrder')} /></AField>
        </div>
        <div className="mt-5 space-y-3">
          <div className="flex items-center justify-between rounded-lg bg-black/30 p-3"><span className="text-sm text-white/75">Active on the public site</span><Toggle label="Active" on={form.active} onChange={(on) => setForm((p) => ({ ...p, active: on }))} /></div>
          <div className="flex items-center justify-between rounded-lg bg-black/30 p-3"><span className="text-sm text-white/75">Featured</span><Toggle label="Featured" on={form.featured} onChange={(on) => setForm((p) => ({ ...p, featured: on }))} /></div>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button busy={isBusy('save')} disabled={!dirty} onClick={save}>{dirty ? 'Save changes' : 'Saved'}</Button>
          <Button variant="ghost" busy={isBusy('publish')} onClick={() => run('publish', () => A.categories.publish(id), 'Published', refresh)}>Publish</Button>
          <Button variant="danger" busy={isBusy('action')} onClick={async () => { if (!(await confirmDialog({ title: `Delete “${c.name}”?`, message: 'This cannot be undone.', confirmLabel: 'Delete' }))) return; run(() => A.categories.remove(id), 'Category deleted', onDeleted); }}>Delete</Button>
        </div>
      </Panel>
      <FacetsPanel categoryId={id} />
    </div>
  );
}

export default function TalentCategories() {
  const [sp, setSp] = useSearchParams();
  const id = sp.get('id') || '';
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);
  const [dlg, setDlg] = useState(false);
  const [n, setN] = useState({ name: '', slug: '', description: '' });
  const q = useDebounced(term);
  const list = useLoad(() => A.categories.list({ page, limit: 20, q }), [page, q]);
  const { isBusy, run } = useAction();
  const rows = list.data?.data || [];

  const create = () => {
    if (!n.name.trim()) { toast.error('Add a name.'); return; }
    run(
      () => A.categories.create({ name: n.name.trim(), ...(n.slug.trim() ? { slug: n.slug.trim() } : {}), ...(n.description.trim() ? { description: n.description.trim() } : {}), active: false }),
      'Category created (inactive until you switch it on)',
      (c) => { setDlg(false); setN({ name: '', slug: '', description: '' }); list.reload(); setSp({ id: c.id }, { replace: true }); },
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Talent management" title="Categories and filters" desc="The disciplines on your public site, and the filters and spec fields each one uses.">
        <Button onClick={() => setDlg(true)}>New category</Button>
      </PageHeader>
      <SplitView
        list={(
          <Panel>
            <input className={`${inputCls} mb-3`} placeholder="Search categories…" value={term} onChange={(e) => { setTerm(e.target.value); setPage(1); }} aria-label="Search categories" />
            {list.error && <p className="text-sm text-red-300">{list.error}</p>}
            <ul className="divide-y divide-white/[0.06]">
              {rows.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => setSp({ id: c.id }, { replace: true })} className={`w-full rounded-lg px-2 py-3 text-left hover:bg-white/5 ${id === c.id ? 'bg-white/[0.07]' : ''}`}>
                    <span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-bold text-white">{c.name}</span>{c.active ? <Badge tone="green">Live</Badge> : <Badge>Inactive</Badge>}</span>
                    <span className="mt-0.5 block text-xs text-white/45">/{c.slug}{c.featured ? ' • Featured' : ''}</span>
                  </button>
                </li>
              ))}
            </ul>
            {!list.loading && rows.length === 0 && <Empty>No categories yet.</Empty>}
            <Pager meta={list.data?.meta} onPage={setPage} />
          </Panel>
        )}
        detail={id ? <CategoryEditor key={id} id={id} onChanged={list.reload} onDeleted={() => { setSp({}, { replace: true }); list.reload(); }} /> : <Panel><Empty>Select a category to edit it and its filters.</Empty></Panel>}
      />
      {dlg && (
        <Dialog title="New category" onClose={() => setDlg(false)}>
          <div className="space-y-3">
            <AField label="Name"><input className={inputCls} value={n.name} onChange={(e) => setN((p) => ({ ...p, name: e.target.value }))} /></AField>
            <AField label="URL slug (can’t be changed later)"><input className={inputCls} value={n.slug} onChange={(e) => setN((p) => ({ ...p, slug: e.target.value }))} placeholder="Generated from the name if empty" /></AField>
            <AField label="Description"><textarea rows={3} className={inputCls} value={n.description} onChange={(e) => setN((p) => ({ ...p, description: e.target.value }))} /></AField>
            <Button busy={isBusy('create')} onClick={create}>Create category</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}