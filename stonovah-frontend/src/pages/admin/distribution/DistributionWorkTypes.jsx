import { useState } from 'react';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { Toggle } from '../ui2';
import { useLoad } from '../adminBits';
import { adminDistributionApi as A } from '../../../api/adminDistribution';
import { Panel, Button, Badge, Empty, Dialog, AField, inputCls, useAction } from '../talent/talentKit';
import { confirmDialog } from '../../../components/ConfirmDialog';
import { moved, reorderItems, toLines, fromLines } from './distributionAdminBits';

const blank = { name: '', slug: '', description: '', imageUrl: '', formats: '', destinations: '', sortOrder: '0', isVisible: true, imagePublicId: '' };

export default function DistributionWorkTypes() {
  const q = useLoad(() => A.workTypes.list(), []);
  const { isBusy, run } = useAction();
  const [editing, setEditing] = useState(null);
  const rows = q.data || [];

  const open = (row) => setEditing(row ? {
    id: row.id,
    name: row.name || '',
    slug: row.slug || '',
    description: row.description || '',
    imageUrl: row.imageUrl || '',
    formats: toLines(row.formats),
    destinations: toLines(row.destinations),
    sortOrder: String(row.sortOrder ?? 0),
    isVisible: !!row.isVisible,
    imagePublicId: row.imagePublicId || '',
  } : { ...blank });

  const submit = () => {
    if (!editing.name.trim()) return toast.error('Add a work type name.');
    const sortOrder = Number(editing.sortOrder);
    if (!Number.isInteger(sortOrder)) return toast.error('Sort order must be a whole number.');
    const body = {
      name: editing.name.trim(),
      ...(editing.slug.trim() ? { slug: editing.slug.trim() } : {}),
      description: editing.description.trim() || null,
      imageUrl: editing.imageUrl.trim() || null,
      formats: fromLines(editing.formats),
      destinations: fromLines(editing.destinations),
      sortOrder,
      isVisible: editing.isVisible,
      ...(editing.id && editing.imagePublicId ? { imagePublicId: editing.imagePublicId } : {}),
    };
    run(() => (editing.id ? A.workTypes.update(editing.id, body) : A.workTypes.create(body)), editing.id ? 'Work type saved' : 'Work type created', async () => { setEditing(null); await q.reload(); });
  };

  const move = (index, delta) => {
    const next = moved(rows, index, delta);
    if (next === rows) return;
    run('reorder', () => A.workTypes.reorder(reorderItems(next)), 'Order saved', q.reload);
  };

  const toggleVisible = (row, on) => {
    q.setData((items) => items.map((item) => (item.id === row.id ? { ...item, isVisible: on } : item)));
    run('toggle', () => A.workTypes.update(row.id, { isVisible: on }), null, q.reload).then((result) => { if (result === undefined) q.reload(); });
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Distribution" title="Work types" desc="The categories creators choose from on the public form. Hidden types are removed from the form.">
        <Button onClick={() => open(null)}>New work type</Button>
      </PageHeader>

      <Panel title={`Work types (${rows.length})`}>
        {q.error && <p className="mb-3 text-sm text-red-300">{q.error}</p>}
        {!q.loading && rows.length === 0 && <Empty>No work types yet.</Empty>}
        <ul className="divide-y divide-white/[0.06]">
          {rows.map((row, index) => (
            <li key={row.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0 max-w-2xl">
                <p className="text-sm font-bold text-white">{row.name} <span className="font-mono text-[10px] text-white/30">/{row.slug}</span> {row.isVisible ? <Badge tone="green">Live</Badge> : <Badge>Hidden</Badge>}</p>
                {row.description && <p className="mt-0.5 text-xs text-white/45">{row.description}</p>}
                <p className="mt-1 text-[10px] text-white/35">Formats: {(row.formats || []).join(', ') || '-'} | Destinations: {(row.destinations || []).join(', ') || '-'}</p>
                {(row.channels || []).length > 0 && <p className="mt-0.5 text-[10px] text-white/35">Channels: {row.channels.map((channel) => channel.name).join(', ')}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button variant="ghost" disabled={index === 0} onClick={() => move(index, -1)}>Up</Button>
                <Button variant="ghost" disabled={index === rows.length - 1} onClick={() => move(index, 1)}>Down</Button>
                <Toggle label={`${row.name} visible`} on={!!row.isVisible} onChange={(on) => toggleVisible(row, on)} />
                <Button variant="ghost" onClick={() => open(row)}>Edit</Button>
                <Button variant="danger" busy={isBusy('delete')} onClick={async () => { if (!(await confirmDialog({ title: `Delete ${row.name}?`, message: 'Work types with submissions cannot be deleted. Hide them instead.', confirmLabel: 'Delete' }))) return; run('delete', () => A.workTypes.remove(row.id), 'Work type deleted', q.reload); }}>Delete</Button>
              </div>
            </li>
          ))}
        </ul>
      </Panel>

      {editing && (
        <Dialog title={editing.id ? 'Edit work type' : 'New work type'} onClose={() => setEditing(null)}>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <AField label="Name"><input className={inputCls} value={editing.name} onChange={(e) => setEditing((p) => ({ ...p, name: e.target.value }))} /></AField>
              <AField label="Slug (optional)"><input className={inputCls} value={editing.slug} onChange={(e) => setEditing((p) => ({ ...p, slug: e.target.value }))} placeholder="Generated from the name" /></AField>
            </div>
            <AField label="Description"><textarea rows={3} className={inputCls} value={editing.description} onChange={(e) => setEditing((p) => ({ ...p, description: e.target.value }))} /></AField>
            <AField label="Image URL (optional)"><input className={inputCls} value={editing.imageUrl} onChange={(e) => setEditing((p) => ({ ...p, imageUrl: e.target.value }))} placeholder="Upload in the media library, then paste the URL" /></AField>
            <div className="grid gap-3 sm:grid-cols-2">
              <AField label="Formats (one per line)"><textarea rows={4} className={inputCls} value={editing.formats} onChange={(e) => setEditing((p) => ({ ...p, formats: e.target.value }))} /></AField>
              <AField label="Destinations (one per line)"><textarea rows={4} className={inputCls} value={editing.destinations} onChange={(e) => setEditing((p) => ({ ...p, destinations: e.target.value }))} /></AField>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <AField label="Sort order"><input inputMode="numeric" className={inputCls} value={editing.sortOrder} onChange={(e) => setEditing((p) => ({ ...p, sortOrder: e.target.value }))} /></AField>
              <div className="flex items-end"><div className="flex w-full items-center justify-between rounded-lg bg-black/30 p-3"><span className="text-sm text-white/70">Visible on the public form</span><Toggle label="Visible" on={editing.isVisible} onChange={(on) => setEditing((p) => ({ ...p, isVisible: on }))} /></div></div>
            </div>
            <Button busy={isBusy('save')} onClick={submit}>{editing.id ? 'Save work type' : 'Create work type'}</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
