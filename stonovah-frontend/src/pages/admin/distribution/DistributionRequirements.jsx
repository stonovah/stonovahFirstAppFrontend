import { useState } from 'react';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { Toggle, Select } from '../ui2';
import { useLoad } from '../adminBits';
import { adminDistributionApi as A } from '../../../api/adminDistribution';
import { Panel, Button, Badge, Empty, Dialog, AField, inputCls, useAction } from '../talent/talentKit';
import { confirmDialog } from '../../../components/ConfirmDialog';

const blank = { workTypeId: '', label: '', description: '', required: true, sortOrder: '0' };

export default function DistributionRequirements() {
  const [filter, setFilter] = useState('');
  const typesQ = useLoad(() => A.workTypes.list(), []);
  const q = useLoad(() => A.requirements.list({ workTypeId: filter || undefined }), [filter]);
  const { isBusy, run } = useAction();
  const [editing, setEditing] = useState(null);
  const rows = q.data || [];
  const workTypes = typesQ.data || [];
  const typeName = (id) => workTypes.find((type) => type.id === id)?.name || 'All work types';

  const open = (row) => setEditing(row ? {
    id: row.id,
    workTypeId: row.workTypeId || '',
    label: row.label || '',
    description: row.description || '',
    required: row.required !== false,
    sortOrder: String(row.sortOrder ?? 0),
  } : { ...blank });

  const submit = () => {
    if (!editing.label.trim()) return toast.error('Add a requirement label.');
    const sortOrder = Number(editing.sortOrder);
    if (!Number.isInteger(sortOrder)) return toast.error('Sort order must be a whole number.');
    const body = {
      workTypeId: editing.workTypeId || null,
      label: editing.label.trim(),
      description: editing.description.trim() || null,
      required: editing.required,
      sortOrder,
    };
    run(() => (editing.id ? A.requirements.update(editing.id, body) : A.requirements.create(body)), editing.id ? 'Requirement saved' : 'Requirement created', async () => { setEditing(null); await q.reload(); });
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Distribution" title="Delivery requirements" desc="Checklists shown in the delivery step. A requirement with no work type applies to every submission.">
        <Button onClick={() => open(null)}>New requirement</Button>
      </PageHeader>

      <Panel title={`Requirements (${rows.length})`} aside={<Select value={filter} onChange={setFilter} options={[{ value: '', label: 'All work types' }, ...workTypes.map((type) => ({ value: type.id, label: type.name }))]} className="w-full max-w-[220px]" />}>
        {q.error && <p className="mb-3 text-sm text-red-300">{q.error}</p>}
        {!q.loading && rows.length === 0 && <Empty>No requirements yet.</Empty>}
        <ul className="divide-y divide-white/[0.06]">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0 max-w-2xl">
                <p className="text-sm font-bold text-white">{row.label} {row.required ? <Badge tone="amber">Required</Badge> : <Badge>Optional</Badge>} <span className="ml-1 font-mono text-[10px] text-white/30">{typeName(row.workTypeId)}</span></p>
                {row.description && <p className="mt-0.5 text-xs text-white/45">{row.description}</p>}
              </div>
              <div className="flex items-center gap-1.5">
                <Button variant="ghost" onClick={() => open(row)}>Edit</Button>
                <Button variant="danger" busy={isBusy('delete')} onClick={async () => { if (!(await confirmDialog({ title: 'Delete this requirement?', message: 'It disappears from the delivery step on the public form.', confirmLabel: 'Delete' }))) return; run('delete', () => A.requirements.remove(row.id), 'Requirement deleted', q.reload); }}>Delete</Button>
              </div>
            </li>
          ))}
        </ul>
      </Panel>

      {editing && (
        <Dialog title={editing.id ? 'Edit requirement' : 'New requirement'} onClose={() => setEditing(null)}>
          <div className="space-y-3">
            <AField label="Work type">
              <Select value={editing.workTypeId} onChange={(value) => setEditing((p) => ({ ...p, workTypeId: value }))} options={[{ value: '', label: 'All work types' }, ...workTypes.map((type) => ({ value: type.id, label: type.name }))]} className="w-full" />
            </AField>
            <AField label="Label"><input className={inputCls} value={editing.label} onChange={(e) => setEditing((p) => ({ ...p, label: e.target.value }))} placeholder="e.g. Final master files" /></AField>
            <AField label="Description (optional)"><textarea rows={3} className={inputCls} value={editing.description} onChange={(e) => setEditing((p) => ({ ...p, description: e.target.value }))} /></AField>
            <div className="grid gap-3 sm:grid-cols-2">
              <AField label="Sort order"><input inputMode="numeric" className={inputCls} value={editing.sortOrder} onChange={(e) => setEditing((p) => ({ ...p, sortOrder: e.target.value }))} /></AField>
              <div className="flex items-end"><div className="flex w-full items-center justify-between rounded-lg bg-black/30 p-3"><span className="text-sm text-white/70">Required</span><Toggle label="Required" on={editing.required} onChange={(on) => setEditing((p) => ({ ...p, required: on }))} /></div></div>
            </div>
            <Button busy={isBusy('save')} onClick={submit}>{editing.id ? 'Save requirement' : 'Create requirement'}</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
