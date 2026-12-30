import { useState } from 'react';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { adminMusicApi as A } from '../../../api/adminMusic';
import { Panel, Button, Pager, Empty, AField, inputCls, useAction, fmtDate } from '../talent/talentKit';
import { Select, sizeLabel } from '../ui2';
import { confirmDialog } from '../../../components/ConfirmDialog';
import { MEDIA_KINDS } from './musicAdminBits';

export default function MusicMedia() {
  const [kind, setKind] = useState('');
  const [page, setPage] = useState(1);
  const [files, setFiles] = useState([]);
  const [title, setTitle] = useState('');
  const [uploadKind, setUploadKind] = useState('');
  const q = useLoad(() => A.media.list({ page, limit: 24, kind: kind || undefined }), [page, kind]);
  const { isBusy, run } = useAction();
  const rows = q.data?.data || [];
  const kindOptions = [{ value: '', label: 'Auto-detect' }, ...MEDIA_KINDS.map((k) => ({ value: k, label: k }))];
  const filterOptions = [{ value: '', label: 'All kinds' }, ...MEDIA_KINDS.map((k) => ({ value: k, label: k }))];

  const upload = () => {
    if (files.length === 0) return toast.error('Choose at least one file.');
    const body = {};
    if (title.trim()) body.title = title.trim();
    if (uploadKind) body.kind = uploadKind;
    run('upload', () => A.media.upload(files, body), 'Uploaded', async () => { setFiles([]); setTitle(''); await q.reload(); });
  };

  const copy = async (url) => {
    try { await navigator.clipboard.writeText(url); toast.success('URL copied'); } catch { toast.error('Could not copy'); }
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Music" title="Media library" desc="Public assets for service heroes, work covers and samples. Uploads go to public storage." />

      <Panel title="Upload files">
        <div className="grid gap-3 sm:grid-cols-3">
          <AField label="Title (optional)"><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} /></AField>
          <AField label="Kind"><Select value={uploadKind} onChange={setUploadKind} options={kindOptions} className="w-full" /></AField>
          <AField label="Files"><input type="file" multiple className="block w-full text-xs text-white/60" onChange={(e) => setFiles(Array.from(e.target.files || []))} accept="image/*,audio/*,video/*" /></AField>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <Button busy={isBusy('upload')} onClick={upload}>Upload</Button>
          {files.length > 0 && <span className="text-xs text-white/45">{files.length} file{files.length === 1 ? '' : 's'} selected</span>}
        </div>
      </Panel>

      <Panel
        title={`Files (${q.data?.meta?.total ?? rows.length})`}
        aside={<Select value={kind} onChange={(v) => { setKind(v); setPage(1); }} options={filterOptions} className="w-full max-w-[160px]" />}
      >
        {q.error && <p className="mb-3 text-sm text-red-300">{q.error}</p>}
        {!q.loading && rows.length === 0 && <Empty>No media yet.</Empty>}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((m) => (
            <div key={m.id} className="overflow-hidden rounded-lg border border-white/10 bg-black/30">
              {m.kind === 'IMAGE' ? <img src={m.url} alt={m.title || ''} className="h-36 w-full object-cover" loading="lazy" /> : (
                <div className="flex h-36 items-center justify-center bg-black/40 font-mono text-xs uppercase tracking-wider text-white/40">{m.kind}</div>
              )}
              <div className="space-y-1 p-3">
                <p className="truncate text-sm font-bold text-white">{m.title || 'Untitled'}</p>
                <p className="text-[10px] text-white/40">{m.kind} • {m.mimeType || 'unknown'}{m.sizeBytes ? ` • ${sizeLabel(m.sizeBytes)}` : ''}</p>
                <p className="text-[10px] text-white/30">{fmtDate(m.createdAt)}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  <Button variant="ghost" onClick={() => copy(m.url)}>Copy URL</Button>
                  <Button variant="ghost" onClick={() => window.open(m.url, '_blank', 'noopener')}>Open</Button>
                  <Button variant="danger" busy={isBusy('delete')} onClick={async () => { if (!(await confirmDialog({ title: 'Delete this media file?', message: 'Any page using this URL will show a broken asset.', confirmLabel: 'Delete' }))) return; run('delete', () => A.media.remove(m.id), 'Media deleted', q.reload); }}>Delete</Button>
                </div>
              </div>
            </div>
          ))}
        </div>
        <Pager meta={q.data?.meta} onPage={setPage} />
      </Panel>
    </div>
  );
}
