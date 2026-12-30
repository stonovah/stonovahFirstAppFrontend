import { useState } from 'react';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { Toggle, Select } from '../ui2';
import { useLoad } from '../adminBits';
import { adminDistributionApi as A } from '../../../api/adminDistribution';
import { Panel, Button, Badge, Empty, Dialog, AField, inputCls, useAction } from '../talent/talentKit';
import { confirmDialog } from '../../../components/ConfirmDialog';

const blank = { name: '', slug: '', description: '', workTypeIds: [], sortOrder: '0', isVisible: true };

export default function DistributionChannels() {
  const q = useLoad(() => A.channels.list(), []);
  const typesQ = useLoad(() => A.workTypes.list(), []);
  const { isBusy, run } = useAction();
  const [editing, setEditing] = useState(null);
  const rows = q.data || [];
  const workTypes = typesQ.data || [];
  const typeOptions = workTypes.map((type) => ({ value: type.id, label: type.name }));
  const typeName = (id) => workTypes.find((type) => type.id === id)?.name || id;

  const open = (row) => setEditing(row ? {
    id: row.id,
    name: row.name || '',
    slug: row.slug || '',
    description: row.description || '',
    workTypeIds: Array.isArray(row.workTypeIds) ? row.workTypeIds : [],
    sortOrder: String(row.sortOrder ?? 0),
    isVisible: !!row.isVisible,
  } : { ...blank });

  const submit = () => {
    if (!editing.name.trim()) return toast.error('Add a channel name.');
    const sortOrder = Number(editing.sortOrder);
    if (!Number.isInteger(sortOrder)) return toast.error('Sort order must be a whole number.');
    const body = {
      name: editing.name.trim(),
      ...(editing.slug.trim() ? { slug: editing.slug.trim() } : {}),
      description: editing.description.trim() || null,
      workTypeIds: editing.workTypeIds,
      sortOrder,
      isVisible: editing.isVisible,
    };
    run(() => (editing.id ? A.channels.update(editing.id, body) : A.channels.create(body)), editing.id ? 'Channel saved' : 'Channel created', async () => { setEditing(null); await q.reload(); });
  };

  const toggleVisible = (row, on) => {
    q.setData((items) => items.map((item) => (item.id === row.id ? { ...item, isVisible: on } : item)));
    run('toggle', () => A.channels.update(row.id, { isVisible: on }), null, q.reload).then((result) => { if (result === undefined) q.reload(); });
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Distribution" title="Channels" desc="Where work can be placed. Channels are linked to work types and shown as context on the public page.">
        <Button onClick={() => open(null)}>New channel</Button>
      </PageHeader>

      <Panel title={`Channels (${rows.length})`}>
        {q.error && <p className="mb-3 text-sm text-red-300">{q.error}</p>}
        {!q.loading && rows.length === 0 && <Empty>No channels yet.</Empty>}
        <ul className="divide-y divide-white/[0.06]">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0 max-w-2xl">
                <p className="text-sm font-bold text-white">{row.name} <span className="font-mono text-[10px] text-white/30">/{row.slug}</span> {row.isVisible ? <Badge tone="green">Live</Badge> : <Badge>Hidden</Badge>}</p>
                {row.description && <p className="mt-0.5 text-xs text-white/45">{row.description}</p>}
                <p className="mt-1 text-[10px] text-white/35">Work types: {(row.workTypeIds || []).map(typeName).join(', ') || 'All'}</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Toggle label={`${row.name} visible`} on={!!row.isVisible} onChange={(on) => toggleVisible(row, on)} />
                <Button variant="ghost" onClick={() => open(row)}>Edit</Button>
                <Button variant="danger" busy={isBusy('delete')} onClick={async () => { if (!(await confirmDialog({ title: `Delete ${row.name}?`, message: 'The channel is removed from the public page. Submissions are not affected.', confirmLabel: 'Delete' }))) return; run('delete', () => A.channels.remove(row.id), 'Channel deleted', q.reload); }}>Delete</Button>
              </div>
            </li>
          ))}
        </ul>
      </Panel>

      {editing && (
        <Dialog title={editing.id ? 'Edit channel' : 'New channel'} onClose={() => setEditing(null)}>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <AField label="Name"><input className={inputCls} value={editing.name} onChange={(e) => setEditing((p) => ({ ...p, name: e.target.value }))} /></AField>
              <AField label="Slug (optional)"><input className={inputCls} value={editing.slug} onChange={(e) => setEditing((p) => ({ ...p, slug: e.target.value }))} placeholder="Generated from the name" /></AField>
            </div>
            <AField label="Description"><textarea rows={3} className={inputCls} value={editing.description} onChange={(e) => setEditing((p) => ({ ...p, description: e.target.value }))} /></AField>
            <AField label="Work types"><Select multiple value={editing.workTypeIds} onChange={(value) => setEditing((p) => ({ ...p, workTypeIds: value }))} options={typeOptions} placeholder="Choose work types" className="w-full" ariaLabel="Work types" /></AField>
            <div className="grid gap-3 sm:grid-cols-2">
              <AField label="Sort order"><input inputMode="numeric" className={inputCls} value={editing.sortOrder} onChange={(e) => setEditing((p) => ({ ...p, sortOrder: e.target.value }))} /></AField>
              <div className="flex items-end"><div className="flex w-full items-center justify-between rounded-lg bg-black/30 p-3"><span className="text-sm text-white/70">Visible</span><Toggle label="Visible" on={editing.isVisible} onChange={(on) => setEditing((p) => ({ ...p, isVisible: on }))} /></div></div>
            </div>
            <Button busy={isBusy('save')} onClick={submit}>{editing.id ? 'Save channel' : 'Create channel'}</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
