import { useState } from 'react';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { Toggle, Select } from '../ui2';
import { useLoad } from '../adminBits';
import { adminMusicApi as A } from '../../../api/adminMusic';
import { Panel, Button, Badge, Pager, Empty, Dialog, AField, inputCls, useDebounced, useAction, statusTone, pretty } from '../talent/talentKit';
import { WORK_MEDIA_TYPES } from './musicAdminBits';
import { confirmDialog } from '../../../components/ConfirmDialog';

const blank = { title: '', slug: '', description: '', genreId: '', serviceId: '', coverImageUrl: '', mediaType: 'AUDIO', mediaUrl: '', isFeatured: false, sortOrder: '0' };

export default function MusicWork() {
  const [term, setTerm] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const qterm = useDebounced(term);
  const q = useLoad(() => A.work.list({ page, limit: 20, q: qterm, status: status || undefined }), [page, qterm, status]);
  const genres = useLoad(() => A.genres.list({ limit: 100 }), []);
  const services = useLoad(() => A.services.list({ limit: 100 }), []);
  const { isBusy, run } = useAction();
  const [editing, setEditing] = useState(null);
  const rows = q.data?.data || [];

  const open = (w) => setEditing(w ? {
    id: w.id, title: w.title || '', slug: w.slug || '', description: w.description || '',
    genreId: w.genre?.id || '', serviceId: w.service?.id || '', coverImageUrl: w.coverImageUrl || '',
    mediaType: w.mediaType || 'AUDIO', mediaUrl: w.mediaUrl || '', isFeatured: !!w.isFeatured, sortOrder: String(w.sortOrder ?? 0),
  } : { ...blank });

  const submit = () => {
    if (!editing.title.trim()) return toast.error('Add a title.');
    if (!editing.mediaUrl.trim()) return toast.error('Add a media URL.');
    const sortOrder = Number(editing.sortOrder);
    if (!Number.isInteger(sortOrder)) return toast.error('Sort order must be a whole number.');
    const body = {
      title: editing.title.trim(),
      ...(editing.slug.trim() ? { slug: editing.slug.trim() } : {}),
      description: editing.description.trim() || null,
      genreId: editing.genreId || null,
      serviceId: editing.serviceId || null,
      coverImageUrl: editing.coverImageUrl.trim() || null,
      mediaType: editing.mediaType,
      mediaUrl: editing.mediaUrl.trim(),
      isFeatured: editing.isFeatured,
      sortOrder,
    };
    run(() => (editing.id ? A.work.update(editing.id, body) : A.work.create(body)), editing.id ? 'Work saved' : 'Work created', async () => { setEditing(null); await q.reload(); });
  };

  const genreOptions = genres.data?.data || [];
  const serviceOptions = services.data?.data || [];

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Music" title="Catalogue work" desc="Audio and video pieces shown on the public portfolio and service pages.">
        <Button onClick={() => open(null)}>New work</Button>
      </PageHeader>

      <Panel>
        <div className="mb-3 flex flex-wrap gap-2">
          <input className={`${inputCls} max-w-xs`} placeholder="Search work…" value={term} onChange={(e) => { setTerm(e.target.value); setPage(1); }} />
          <Select value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: '', label: 'All statuses' }, ...['DRAFT', 'PUBLISHED', 'ARCHIVED'].map((s) => ({ value: s, label: pretty(s) }))]} className="w-full max-w-[180px]" />
        </div>
        {q.error && <p className="mb-3 text-sm text-red-300">{q.error}</p>}
        {!q.loading && rows.length === 0 && <Empty>No work yet.</Empty>}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="font-mono text-[10px] uppercase tracking-wider text-white/35">
              <tr><th className="py-2 pr-3">Title</th><th className="py-2 pr-3">Genre</th><th className="py-2 pr-3">Service</th><th className="py-2 pr-3">Type</th><th className="py-2 pr-3">Status</th><th className="py-2 text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {rows.map((w) => (
                <tr key={w.id} className="text-white/70">
                  <td className="py-2.5 pr-3"><span className="font-bold text-white">{w.title}</span>{w.isFeatured && <span className="ml-2 font-mono text-[9px] uppercase text-[#e10613]">Featured</span>}<span className="block font-mono text-[10px] text-white/30">/{w.slug}</span></td>
                  <td className="py-2.5 pr-3 text-xs">{w.genre?.name || '—'}</td>
                  <td className="py-2.5 pr-3 text-xs">{w.service?.name || '—'}</td>
                  <td className="py-2.5 pr-3 font-mono text-[10px]">{w.mediaType}</td>
                  <td className="py-2.5 pr-3"><Badge tone={statusTone(w.status)}>{pretty(w.status)}</Badge></td>
                  <td className="py-2.5 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1">
                      {w.status !== 'PUBLISHED' && <Button variant="ghost" onClick={() => run(`p-${w.id}`, () => A.work.publish(w.id), 'Published', q.reload)}>Publish</Button>}
                      {w.status !== 'DRAFT' && <Button variant="ghost" onClick={() => run(`d-${w.id}`, () => A.work.draft(w.id), 'Moved to draft', q.reload)}>Draft</Button>}
                      {w.status !== 'ARCHIVED' && <Button variant="ghost" onClick={() => run(`a-${w.id}`, () => A.work.archive(w.id), 'Archived', q.reload)}>Archive</Button>}
                      <Button variant="ghost" onClick={() => open(w)}>Edit</Button>
                      <Button variant="danger" busy={isBusy('delete')} onClick={async () => { if (!(await confirmDialog({ title: `Delete “${w.title}”?`, message: 'This removes it from the public portfolio.', confirmLabel: 'Delete' }))) return; run('delete', () => A.work.remove(w.id), 'Work deleted', q.reload); }}>Delete</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager meta={q.data?.meta} onPage={setPage} />
      </Panel>

      {editing && (
        <Dialog title={editing.id ? 'Edit work' : 'New work'} onClose={() => setEditing(null)}>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <AField label="Title"><input className={inputCls} value={editing.title} onChange={(e) => setEditing((p) => ({ ...p, title: e.target.value }))} /></AField>
              <AField label="Slug (optional)"><input className={inputCls} value={editing.slug} onChange={(e) => setEditing((p) => ({ ...p, slug: e.target.value }))} placeholder="Generated from the title" /></AField>
              <AField label="Genre"><Select value={editing.genreId} onChange={(v) => setEditing((p) => ({ ...p, genreId: v }))} options={[{ value: '', label: 'None' }, ...genreOptions.map((g) => ({ value: g.id, label: g.name }))]} className="w-full" /></AField>
              <AField label="Service"><Select value={editing.serviceId} onChange={(v) => setEditing((p) => ({ ...p, serviceId: v }))} options={[{ value: '', label: 'None' }, ...serviceOptions.map((s) => ({ value: s.id, label: s.name }))]} className="w-full" /></AField>
            </div>
            <AField label="Description"><textarea rows={3} className={inputCls} value={editing.description} onChange={(e) => setEditing((p) => ({ ...p, description: e.target.value }))} /></AField>
            <AField label="Cover image URL"><input className={inputCls} value={editing.coverImageUrl} onChange={(e) => setEditing((p) => ({ ...p, coverImageUrl: e.target.value }))} placeholder="https://…" /></AField>
            <div className="grid gap-3 sm:grid-cols-2">
              <AField label="Media type"><Select value={editing.mediaType} onChange={(v) => setEditing((p) => ({ ...p, mediaType: v }))} options={WORK_MEDIA_TYPES.map((t) => ({ value: t, label: pretty(t) }))} className="w-full" /></AField>
              <AField label="Sort order"><input inputMode="numeric" className={inputCls} value={editing.sortOrder} onChange={(e) => setEditing((p) => ({ ...p, sortOrder: e.target.value }))} /></AField>
            </div>
            <AField label="Media URL"><input className={inputCls} value={editing.mediaUrl} onChange={(e) => setEditing((p) => ({ ...p, mediaUrl: e.target.value }))} placeholder="https://… (audio or video)" /></AField>
            <div className="flex items-center justify-between rounded-lg bg-black/30 p-3"><span className="text-sm text-white/70">Featured on the landing page</span><Toggle label="Featured" on={editing.isFeatured} onChange={(on) => setEditing((p) => ({ ...p, isFeatured: on }))} /></div>
            <Button busy={isBusy('save')} onClick={submit}>{editing.id ? 'Save work' : 'Create work'}</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
