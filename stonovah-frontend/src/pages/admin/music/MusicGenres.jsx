import { useState } from 'react';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { Toggle } from '../ui2';
import { useLoad } from '../adminBits';
import { adminMusicApi as A } from '../../../api/adminMusic';
import { Panel, Button, Badge, Pager, Empty, Dialog, AField, inputCls, useDebounced, useAction } from '../talent/talentKit';
import { confirmDialog } from '../../../components/ConfirmDialog';

const blank = { name: '', slug: '', sortOrder: '0', active: true };

export default function MusicGenres() {
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);
  const qterm = useDebounced(term);
  const q = useLoad(() => A.genres.list({ page, limit: 20, q: qterm }), [page, qterm]);
  const { isBusy, run } = useAction();
  const [editing, setEditing] = useState(null);
  const rows = q.data?.data || [];

  const open = (g) => setEditing(g ? { id: g.id, name: g.name || '', slug: g.slug || '', sortOrder: String(g.sortOrder ?? 0), active: !!g.active } : { ...blank });

  const submit = () => {
    if (!editing.name.trim()) return toast.error('Add a genre name.');
    const sortOrder = Number(editing.sortOrder);
    if (!Number.isInteger(sortOrder)) return toast.error('Sort order must be a whole number.');
    const body = { name: editing.name.trim(), ...(editing.slug.trim() ? { slug: editing.slug.trim() } : {}), sortOrder, active: editing.active };
    run(() => (editing.id ? A.genres.update(editing.id, body) : A.genres.create(body)), editing.id ? 'Genre saved' : 'Genre created', async () => { setEditing(null); await q.reload(); });
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Music" title="Genres" desc="Genres used to classify catalogue work and filter the public portfolio.">
        <Button onClick={() => open(null)}>New genre</Button>
      </PageHeader>

      <Panel>
        <input className={`${inputCls} mb-3`} placeholder="Search genres…" value={term} onChange={(e) => { setTerm(e.target.value); setPage(1); }} />
        {q.error && <p className="mb-3 text-sm text-red-300">{q.error}</p>}
        {!q.loading && rows.length === 0 && <Empty>No genres yet.</Empty>}
        <ul className="divide-y divide-white/[0.06]">
          {rows.map((g) => (
            <li key={g.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="text-sm font-bold text-white">{g.name} <span className="font-mono text-[10px] text-white/30">/{g.slug}</span></p>
                <p className="text-xs text-white/45">{g.workCount != null ? `${g.workCount} work` : 'No work count'}</p>
              </div>
              <div className="flex items-center gap-3">
                <Badge tone={g.active ? 'green' : 'grey'}>{g.active ? 'Active' : 'Inactive'}</Badge>
                <Toggle label={`${g.name} active`} on={!!g.active} onChange={(on) => {
                  const prev = q.data;
                  q.setData((d) => ({ ...d, data: d.data.map((x) => (x.id === g.id ? { ...x, active: on } : x)) }));
                  run('toggle', () => A.genres.update(g.id, { active: on }), null, q.reload).then((r) => { if (r === undefined) q.setData(prev); });
                }} />
                <Button variant="ghost" onClick={() => open(g)}>Edit</Button>
                <Button variant="danger" busy={isBusy('delete')} onClick={async () => { if (!(await confirmDialog({ title: `Delete “${g.name}”?`, message: 'Work already tagged with this genre is not changed.', confirmLabel: 'Delete' }))) return; run('delete', () => A.genres.remove(g.id), 'Genre deleted', q.reload); }}>Delete</Button>
              </div>
            </li>
          ))}
        </ul>
        <Pager meta={q.data?.meta} onPage={setPage} />
      </Panel>

      {editing && (
        <Dialog title={editing.id ? 'Edit genre' : 'New genre'} onClose={() => setEditing(null)}>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <AField label="Name"><input className={inputCls} value={editing.name} onChange={(e) => setEditing((p) => ({ ...p, name: e.target.value }))} /></AField>
              <AField label="Slug (optional)"><input className={inputCls} value={editing.slug} onChange={(e) => setEditing((p) => ({ ...p, slug: e.target.value }))} placeholder="Generated from the name" /></AField>
            </div>
            <AField label="Sort order"><input inputMode="numeric" className={inputCls} value={editing.sortOrder} onChange={(e) => setEditing((p) => ({ ...p, sortOrder: e.target.value }))} /></AField>
            <div className="flex items-center justify-between rounded-lg bg-black/30 p-3"><span className="text-sm text-white/70">Active</span><Toggle label="Active" on={editing.active} onChange={(on) => setEditing((p) => ({ ...p, active: on }))} /></div>
            <Button busy={isBusy('save')} onClick={submit}>{editing.id ? 'Save genre' : 'Create genre'}</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
