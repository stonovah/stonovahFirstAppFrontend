import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { Select } from '../ui2';
import { useLoad } from '../adminBits';
import { adminDistributionApi as A } from '../../../api/adminDistribution';
import { Panel, Button, Empty, Pager, AField, inputCls, useAction, fmtDate } from '../talent/talentKit';
import { confirmDialog } from '../../../components/ConfirmDialog';
import { SIZE_MAX_MB, sizeLabel } from '../../distribution/distributionBits';

const MAX_FILES = 10;

export default function DistributionMedia() {
  const [kind, setKind] = useState('');
  const [page, setPage] = useState(1);
  const q = useLoad(() => A.media.list({ page, limit: 24, kind: kind || undefined }), [page, kind]);
  const { isBusy, run } = useAction();
  const fileRef = useRef(null);
  const [files, setFiles] = useState([]);
  const [title, setTitle] = useState('');
  const [uploadKind, setUploadKind] = useState('');
  const rows = q.data?.data || [];

  const pick = (event) => {
    const selected = [...(event.target.files || [])];
    if (selected.length > MAX_FILES) { toast.error(`Choose up to ${MAX_FILES} files at a time.`); event.target.value = ''; return; }
    const tooBig = selected.find((file) => file.size > SIZE_MAX_MB * 1024 * 1024);
    if (tooBig) { toast.error(`${tooBig.name} is larger than ${SIZE_MAX_MB} MB.`); event.target.value = ''; return; }
    setFiles(selected);
    if (selected.length === 1) setTitle(selected[0].name.replace(/\.[^.]+$/, ''));
  };

  const upload = () => {
    if (!files.length) return toast.error('Choose at least one file.');
    run('upload', () => A.media.upload(files, { ...(uploadKind ? { kind: uploadKind } : {}), ...(files.length === 1 && title.trim() ? { title: title.trim() } : {}) }), 'Media uploaded', async () => {
      setFiles([]); setTitle('');
      if (fileRef.current) fileRef.current.value = '';
      await q.reload();
    });
  };

  const copy = async (url) => {
    try { await navigator.clipboard.writeText(url); toast.success('URL copied'); }
    catch { toast.error('Could not copy the URL. Select it manually.'); }
  };

  const remove = async (row) => {
    if (!(await confirmDialog({ title: 'Delete this media file?', message: 'Any page still using the URL will show a broken asset.', confirmLabel: 'Delete' }))) return;
    run('delete', () => A.media.remove(row.id), 'Media deleted', q.reload);
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Distribution" title="Media" desc="Shared image, audio and video uploads for page images, work types and partner logos. Paste a copied URL into the relevant field." />
      <Panel title="Upload media">
        <div className="grid gap-3 lg:grid-cols-[1.4fr_1fr_1fr_auto] lg:items-end">
          <AField label="Files">
            <input ref={fileRef} type="file" multiple accept="image/*,audio/*,video/*" onChange={pick} className="block w-full text-sm text-white/60 file:mr-3 file:rounded-lg file:border-0 file:bg-white file:px-3 file:py-2 file:text-xs file:font-bold file:text-black" />
          </AField>
          <AField label="Title (single file only)"><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} disabled={files.length !== 1} placeholder="Automatically from filename" /></AField>
          <AField label="Kind">
            <Select value={uploadKind} onChange={setUploadKind} options={[{ value: '', label: 'Detect automatically' }, { value: 'IMAGE', label: 'Image' }, { value: 'AUDIO', label: 'Audio' }, { value: 'VIDEO', label: 'Video' }]} className="w-full" />
          </AField>
          <Button busy={isBusy('upload')} onClick={upload}>Upload</Button>
        </div>
        <p className="mt-2 text-[10px] text-white/35">Up to {MAX_FILES} files, {SIZE_MAX_MB} MB each. {files.length > 0 ? `${files.length} selected.` : ''}</p>
      </Panel>

      <Panel title={`Library (${q.data?.meta?.total ?? rows.length})`} aside={<Select value={kind} onChange={(value) => { setKind(value); setPage(1); }} options={[{ value: '', label: 'All media' }, { value: 'IMAGE', label: 'Images' }, { value: 'AUDIO', label: 'Audio' }, { value: 'VIDEO', label: 'Video' }]} className="w-full max-w-[180px]" />}>
        {q.error && <p className="mb-3 text-sm text-red-300">{q.error}</p>}
        {!q.loading && rows.length === 0 && <Empty>No media uploaded yet.</Empty>}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((row) => (
            <div key={row.id} className="flex gap-3 rounded-xl border border-white/10 bg-black/30 p-3">
              <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-lg border border-white/10 bg-black/40 text-[10px] font-bold uppercase tracking-wider text-white/40">
                {row.kind === 'IMAGE' ? <img src={row.url} alt={row.title || 'Media'} className="h-full w-full object-cover" /> : row.kind}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white">{row.title || 'Untitled'}</p>
                <p className="mt-0.5 truncate font-mono text-[10px] text-white/35">{row.mimeType}</p>
                <p className="text-[10px] text-white/35">{sizeLabel(row.sizeBytes)} | {fmtDate(row.createdAt)}</p>
                <div className="mt-1.5 flex gap-1.5">
                  <Button variant="ghost" onClick={() => copy(row.url)}>Copy URL</Button>
                  <Button variant="danger" busy={isBusy('delete')} onClick={() => remove(row)}>Delete</Button>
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
