import { useState } from 'react';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { Toggle } from '../ui2';
import { useLoad } from '../adminBits';
import { adminDistributionApi as A } from '../../../api/adminDistribution';
import { Panel, Button, Badge, Empty, Dialog, AField, inputCls, useAction } from '../talent/talentKit';
import { confirmDialog } from '../../../components/ConfirmDialog';

const blank = { name: '', logoUrl: '', url: '', sortOrder: '0', isVisible: true, logoPublicId: '' };

export default function DistributionPartners() {
  const q = useLoad(() => A.partners.list(), []);
  const { isBusy, run } = useAction();
  const [editing, setEditing] = useState(null);
  const rows = (q.data || []).slice().sort((a, b) => a.sortOrder - b.sortOrder);

  const open = (row) => setEditing(row ? {
    id: row.id,
    name: row.name || '',
    logoUrl: row.logoUrl || '',
    url: row.url || '',
    sortOrder: String(row.sortOrder ?? 0),
    isVisible: !!row.isVisible,
    logoPublicId: row.logoPublicId || '',
  } : { ...blank });

  const submit = () => {
    if (!editing.name.trim()) return toast.error('Add a partner name.');
    const sortOrder = Number(editing.sortOrder);
    if (!Number.isInteger(sortOrder)) return toast.error('Sort order must be a whole number.');
    const body = {
      name: editing.name.trim(),
      logoUrl: editing.logoUrl.trim() || null,
      url: editing.url.trim() || null,
      sortOrder,
      isVisible: editing.isVisible,
      ...(editing.id && editing.logoPublicId ? { logoPublicId: editing.logoPublicId } : {}),
    };
    run(() => (editing.id ? A.partners.update(editing.id, body) : A.partners.create(body)), editing.id ? 'Partner saved' : 'Partner created', async () => { setEditing(null); await q.reload(); });
  };

  const toggleVisible = (row, on) => {
    q.setData((items) => items.map((item) => (item.id === row.id ? { ...item, isVisible: on } : item)));
    run('toggle', () => A.partners.update(row.id, { isVisible: on }), null, q.reload).then((result) => { if (result === undefined) q.reload(); });
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Distribution" title="Partners" desc="Logos shown on the public Distribution page. Upload a logo in the media library first, then paste its URL.">
        <Button onClick={() => open(null)}>New partner</Button>
      </PageHeader>

      <Panel title={`Partners (${rows.length})`}>
        {q.error && <p className="mb-3 text-sm text-red-300">{q.error}</p>}
        {!q.loading && rows.length === 0 && <Empty>No partners yet.</Empty>}
        <ul className="divide-y divide-white/[0.06]">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="flex min-w-0 items-center gap-3">
                {row.logoUrl && <img src={row.logoUrl} alt={`${row.name} logo`} className="h-10 w-10 rounded-lg border border-white/10 object-contain" />}
                <div className="min-w-0">
                  <p className="text-sm font-bold text-white">{row.name} {row.isVisible ? <Badge tone="green">Live</Badge> : <Badge>Hidden</Badge>}</p>
                  {row.url && <p className="mt-0.5 truncate font-mono text-[10px] text-white/35">{row.url}</p>}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Toggle label={`${row.name} visible`} on={!!row.isVisible} onChange={(on) => toggleVisible(row, on)} />
                <Button variant="ghost" onClick={() => open(row)}>Edit</Button>
                <Button variant="danger" busy={isBusy('delete')} onClick={async () => { if (!(await confirmDialog({ title: `Delete ${row.name}?`, message: 'The partner logo is removed from the public page.', confirmLabel: 'Delete' }))) return; run('delete', () => A.partners.remove(row.id), 'Partner deleted', q.reload); }}>Delete</Button>
              </div>
            </li>
          ))}
        </ul>
      </Panel>

      {editing && (
        <Dialog title={editing.id ? 'Edit partner' : 'New partner'} onClose={() => setEditing(null)}>
          <div className="space-y-3">
            <AField label="Name"><input className={inputCls} value={editing.name} onChange={(e) => setEditing((p) => ({ ...p, name: e.target.value }))} /></AField>
            <AField label="Logo URL (optional)"><input className={inputCls} value={editing.logoUrl} onChange={(e) => setEditing((p) => ({ ...p, logoUrl: e.target.value }))} placeholder="https://..." /></AField>
            <AField label="Website URL (optional)"><input className={inputCls} value={editing.url} onChange={(e) => setEditing((p) => ({ ...p, url: e.target.value }))} placeholder="https://..." /></AField>
            <div className="grid gap-3 sm:grid-cols-2">
              <AField label="Sort order"><input inputMode="numeric" className={inputCls} value={editing.sortOrder} onChange={(e) => setEditing((p) => ({ ...p, sortOrder: e.target.value }))} /></AField>
              <div className="flex items-end"><div className="flex w-full items-center justify-between rounded-lg bg-black/30 p-3"><span className="text-sm text-white/70">Visible</span><Toggle label="Visible" on={editing.isVisible} onChange={(on) => setEditing((p) => ({ ...p, isVisible: on }))} /></div></div>
            </div>
            <Button busy={isBusy('save')} onClick={submit}>{editing.id ? 'Save partner' : 'Create partner'}</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
