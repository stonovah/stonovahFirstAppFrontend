import { useState } from 'react';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { Toggle } from '../ui2';
import { useLoad } from '../adminBits';
import { adminMusicApi as A } from '../../../api/adminMusic';
import { Panel, Button, Badge, Empty, Dialog, AField, inputCls, useAction } from '../talent/talentKit';
import { confirmDialog } from '../../../components/ConfirmDialog';

const blank = { name: '', slug: '', description: '', imageUrl: '', sortOrder: '0', isPublished: false };

function toForm(s) {
  return { name: s.name || '', slug: s.slug || '', description: s.description || '', imageUrl: s.imageUrl || '', sortOrder: String(s.sortOrder ?? 0), isPublished: !!s.isPublished };
}

export default function MusicStages() {
  const q = useLoad(() => A.stages.list(), []);
  const { isBusy, run } = useAction();
  const [editing, setEditing] = useState(null);
  const rows = (q.data || []).slice().sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));

  const open = (s) => setEditing(s ? { id: s.id, ...toForm(s) } : { ...blank });

  const submit = () => {
    if (!editing.name.trim()) return toast.error('Add a stage name.');
    const sortOrder = Number(editing.sortOrder);
    if (!Number.isInteger(sortOrder)) return toast.error('Sort order must be a whole number.');
    const body = {
      name: editing.name.trim(),
      ...(editing.slug.trim() ? { slug: editing.slug.trim() } : {}),
      description: editing.description.trim() || null,
      imageUrl: editing.imageUrl.trim() || null,
      sortOrder,
      isPublished: editing.isPublished,
    };
    run(() => (editing.id ? A.stages.update(editing.id, body) : A.stages.create(body)), editing.id ? 'Stage saved' : 'Stage created', async () => { setEditing(null); await q.reload(); });
  };

  const move = (index, dir) => {
    const next = [...rows];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    run('reorder', () => A.stages.reorder(next.map((x) => x.id)), 'Order saved', q.reload);
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Music" title="Stages" desc="The customer journey stages shown on the public site and in the package builder.">
        <Button onClick={() => open(null)}>New stage</Button>
      </PageHeader>

      <Panel title={`Stages (${rows.length})`}>
        {q.error && <p className="mb-3 text-sm text-red-300">{q.error}</p>}
        {!q.loading && rows.length === 0 && <Empty>No stages yet. Add one to group services.</Empty>}
        <ul className="divide-y divide-white/[0.06]">
          {rows.map((s, i) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-white">{s.name}{' '}
                  <span className="font-mono text-[10px] text-white/30">/{s.slug}</span>
                  {' '}{s.isPublished ? <Badge tone="green">Live</Badge> : <Badge>Draft</Badge>}
                </p>
                <p className="truncate text-xs text-white/45">{s.description || 'No description'}{s.serviceCount != null ? ` • ${s.serviceCount} services` : ''}</p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" disabled={i === 0} onClick={() => move(i, -1)}>↑</Button>
                <Button variant="ghost" disabled={i === rows.length - 1} onClick={() => move(i, 1)}>↓</Button>
                <Toggle label={`${s.name} published`} on={!!s.isPublished} onChange={(on) => {
                  const prev = q.data;
                  q.setData((rows) => rows.map((x) => (x.id === s.id ? { ...x, isPublished: on } : x)));
                  run('toggle', () => A.stages.update(s.id, { isPublished: on }), on ? 'Published' : 'Unpublished', q.reload).then((r) => { if (r === undefined) q.setData(prev); });
                }} />
                <Button variant="ghost" onClick={() => open(s)}>Edit</Button>
                <Button variant="danger" busy={isBusy('delete')} onClick={async () => { if (!(await confirmDialog({ title: `Delete “${s.name}”?`, message: 'Services in this stage keep their content but lose the stage grouping.', confirmLabel: 'Delete' }))) return; run('delete', () => A.stages.remove(s.id), 'Stage deleted', q.reload); }}>Delete</Button>
              </div>
            </li>
          ))}
        </ul>
      </Panel>

      {editing && (
        <Dialog title={editing.id ? 'Edit stage' : 'New stage'} onClose={() => setEditing(null)}>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <AField label="Name"><input className={inputCls} value={editing.name} onChange={(e) => setEditing((p) => ({ ...p, name: e.target.value }))} /></AField>
              <AField label="Slug (optional)"><input className={inputCls} value={editing.slug} onChange={(e) => setEditing((p) => ({ ...p, slug: e.target.value }))} placeholder="Generated from the name" /></AField>
            </div>
            <AField label="Description"><textarea rows={3} className={inputCls} value={editing.description} onChange={(e) => setEditing((p) => ({ ...p, description: e.target.value }))} /></AField>
            <AField label="Image URL"><input className={inputCls} value={editing.imageUrl} onChange={(e) => setEditing((p) => ({ ...p, imageUrl: e.target.value }))} placeholder="https://…" /></AField>
            <div className="grid gap-3 sm:grid-cols-2">
              <AField label="Sort order"><input inputMode="numeric" className={inputCls} value={editing.sortOrder} onChange={(e) => setEditing((p) => ({ ...p, sortOrder: e.target.value }))} /></AField>
              <div className="flex items-end justify-between rounded-lg bg-black/30 p-3"><span className="text-sm text-white/70">Published</span><Toggle label="Published" on={editing.isPublished} onChange={(on) => setEditing((p) => ({ ...p, isPublished: on }))} /></div>
            </div>
            <Button busy={isBusy('save')} onClick={submit}>{editing.id ? 'Save stage' : 'Create stage'}</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
