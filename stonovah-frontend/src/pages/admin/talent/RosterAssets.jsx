// Media, credits and availability panels for one talent. API: talent/:id/media | credits | availability
import { useState } from 'react';
import toast from 'react-hot-toast';
import { useLoad } from '../adminBits';
import { adminTalentApi as A } from '../../../api/adminTalent';
import { MEDIA_TYPES, validateFiles, toIso } from '../../../utils/talentForms';
import { Select } from '../ui2';
import { Panel, Button, Badge, Empty, AField, inputCls, useAction, fmtDate, statusTone, pretty, openSigned } from './talentKit';
import { confirmDialog } from '../../../components/ConfirmDialog';

const KINDS = ['PHOTO', 'VIDEO', 'AUDIO', 'DOCUMENT'];
const fileCls = 'text-sm text-white/60 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-xs file:font-bold file:text-white';

export function MediaPanel({ id, canImport = false }) {
  const q = useLoad(() => A.talent.media.list(id), [id]);
  const { isBusy, run } = useAction();
  const [files, setFiles] = useState([]);
  const [kind, setKind] = useState('PHOTO');
  const [title, setTitle] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const rows = q.data || [];

  const pick = (e) => {
    const next = Array.from(e.target.files || []);
    e.target.value = '';
    const problem = validateFiles(next, { types: MEDIA_TYPES, typeHelp: 'image, PDF, video or audio' });
    if (problem) { toast.error(problem); return; }
    setFiles(next);
  };
  const upload = () => run(
    () => A.talent.media.upload(id, files, { kind, title: title.trim() || undefined, isPrivate }),
    'Uploaded',
    async () => { setFiles([]); setTitle(''); await q.reload(); },
  );
  const importFromApplication = () => run(
    () => A.talent.media.importApplication(id),
    null,
    async (result) => {
      toast.success(result?.imported ? `Imported ${result.imported} application image(s)` : 'No new application images to import');
      await q.reload();
    },
  );

  return (
    <Panel title={`Media (${rows.length})`}>
      <p className="mb-4 text-sm text-white/50">Upload a public photo here to set the talent profile image. Private files stay behind signed links.</p>
      {canImport && (
        <div className="mb-4 rounded-lg border border-white/10 bg-black/20 p-3">
          <p className="text-sm text-white/70">This talent came from an application. Import the applicant&apos;s uploaded images into the public profile.</p>
          <Button variant="ghost" busy={isBusy('import')} onClick={importFromApplication}>Import application images</Button>
        </div>
      )}
      <div className="mb-3 grid gap-3 sm:grid-cols-[1fr_9rem_1fr]">
        <AField label="Files (up to 10, 15 MB each)">
          <input type="file" multiple accept="image/*,video/mp4,video/webm,audio/*,.pdf" onChange={pick} className={fileCls} />
        </AField>
        <AField label="Type">
          <Select value={kind} onChange={setKind} options={KINDS.map((k) => ({ value: k, label: pretty(k) }))} className="w-full" />
        </AField>
        <AField label="Title"><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Headshot, showreel…" /></AField>
      </div>
      <label className="mb-4 flex items-center gap-2 text-sm text-white/70">
        <input type="checkbox" className="h-4 w-4 accent-[#e10613]" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} />
        Private: only reachable through a short-lived signed link
      </label>
      <Button busy={isBusy('upload')} disabled={!files.length} onClick={upload}>{files.length ? `Upload ${files.length} file(s)` : 'Upload'}</Button>

      {q.error && <p className="mt-3 text-sm text-red-300">{q.error}</p>}
      {rows.length === 0 && !q.loading ? <div className="mt-5"><Empty>No media yet.</Empty></div> : (
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {rows.map((m) => (
            <li key={m.id} className="flex gap-3 rounded-lg bg-black/30 p-3">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded bg-black">
                {m.kind === 'PHOTO' && !m.isPrivate && <img src={m.url} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white">{m.title || pretty(m.kind)}</p>
                <p className="text-xs text-white/40">{pretty(m.kind)} • {Math.max(1, Math.round(m.sizeBytes / 1024))} KB {m.isPrivate && <Badge tone="amber">Private</Badge>}</p>
                <div className="mt-2 flex gap-2">
                  {m.isPrivate
                    ? <Button variant="ghost" onClick={() => openSigned(() => A.talent.media.download(id, m.id))}>Open</Button>
                    : <a className="rounded-lg bg-white/[0.06] px-3 py-2 text-[11px] font-bold uppercase tracking-[0.1em] text-white/80 hover:bg-white/[0.12]" href={m.url} target="_blank" rel="noopener noreferrer">Open</a>}
                  <Button variant="danger" busy={isBusy(`del-media-${m.id}`)} onClick={async () => { if (!(await confirmDialog({ title: 'Delete this file?', message: 'It is removed from the talent profile and any public links.', confirmLabel: 'Delete' }))) return; run(`del-media-${m.id}`, () => A.talent.media.remove(id, m.id), 'Deleted', q.reload); }}>Delete</Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function CreditsPanel({ id }) {
  const q = useLoad(() => A.talent.credits.list(id), [id]);
  const { isBusy, run } = useAction();
  const [f, setF] = useState({ title: '', role: '', year: '', verified: false });
  const rows = q.data || [];

  const add = () => {
    if (!f.title.trim()) { toast.error('Add a title.'); return; }
    const year = f.year ? Number(f.year) : undefined;
    if (f.year && (!Number.isInteger(year) || year < 1900 || year > 2100)) { toast.error('Enter a valid year.'); return; }
    run(
      () => A.talent.credits.add(id, { title: f.title.trim(), ...(f.role.trim() ? { role: f.role.trim() } : {}), ...(year ? { year } : {}), verified: f.verified }),
      'Credit added',
      async () => { setF({ title: '', role: '', year: '', verified: false }); await q.reload(); },
    );
  };

  return (
    <Panel title={`Credits (${rows.length})`}>
      <div className="mb-4 grid gap-3 sm:grid-cols-[1.5fr_1fr_6rem]">
        <AField label="Title"><input className={inputCls} value={f.title} onChange={(e) => setF((p) => ({ ...p, title: e.target.value }))} /></AField>
        <AField label="Role"><input className={inputCls} value={f.role} onChange={(e) => setF((p) => ({ ...p, role: e.target.value }))} /></AField>
        <AField label="Year"><input inputMode="numeric" className={inputCls} value={f.year} onChange={(e) => setF((p) => ({ ...p, year: e.target.value }))} /></AField>
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm text-white/70"><input type="checkbox" className="h-4 w-4 accent-[#e10613]" checked={f.verified} onChange={(e) => setF((p) => ({ ...p, verified: e.target.checked }))} />Verified</label>
        <Button busy={isBusy('add-credit')} onClick={add}>Add credit</Button>
      </div>
      {rows.length === 0 && !q.loading ? <Empty>No credits yet.</Empty> : (
        <ul className="divide-y divide-white/[0.06]">
          {rows.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
              <span className="text-white/80">{c.title}{c.role && <span className="text-white/40"> — {c.role}</span>}{c.year && <span className="text-white/40"> ({c.year})</span>}</span>
              <span className="flex items-center gap-2">
                {c.verified ? <Badge tone="green">Verified</Badge> : <Button variant="ghost" busy={isBusy(`verify-${c.id}`)} onClick={() => run(`verify-${c.id}`, () => A.talent.credits.verify(id, c.id), 'Verified', q.reload)}>Verify</Button>}
                <Button variant="danger" busy={isBusy(`del-credit-${c.id}`)} onClick={async () => { if (!(await confirmDialog({ title: 'Delete this credit?', message: 'It is removed from the talent profile.', confirmLabel: 'Delete' }))) return; run(`del-credit-${c.id}`, () => A.talent.credits.remove(id, c.id), 'Deleted', q.reload); }}>Delete</Button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

// Slot statuses seen in the API docs: AVAILABLE, BOOKED. Confirm the full enum with the backend.
const SLOT_STATUSES = ['AVAILABLE', 'BOOKED'];

export function AvailabilityPanel({ id }) {
  const q = useLoad(() => A.talent.availability.list(id), [id]);
  const { isBusy, run } = useAction();
  const [f, setF] = useState({ startsAt: '', endsAt: '', status: 'AVAILABLE' });
  const rows = (q.data || []).slice().sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));

  const add = () => {
    const startsAt = toIso(f.startsAt); const endsAt = toIso(f.endsAt);
    if (!startsAt || !endsAt || new Date(endsAt) <= new Date(startsAt)) { toast.error('Choose a start and an end after it.'); return; }
    run(() => A.talent.availability.add(id, { startsAt, endsAt, status: f.status }), 'Slot added', async () => { setF((p) => ({ ...p, startsAt: '', endsAt: '' })); await q.reload(); });
  };

  return (
    <Panel title={`Availability (${rows.length})`}>
      <div className="mb-5 grid items-end gap-3 sm:grid-cols-[1fr_1fr_9rem_auto]">
        <AField label="From"><input type="datetime-local" className={inputCls} value={f.startsAt} onChange={(e) => setF((p) => ({ ...p, startsAt: e.target.value }))} /></AField>
        <AField label="To"><input type="datetime-local" className={inputCls} value={f.endsAt} onChange={(e) => setF((p) => ({ ...p, endsAt: e.target.value }))} /></AField>
        <AField label="Status"><Select value={f.status} onChange={(v) => setF((p) => ({ ...p, status: v }))} options={SLOT_STATUSES.map((s) => ({ value: s, label: pretty(s) }))} className="w-full" /></AField>
        <Button busy={isBusy('add-slot')} onClick={add}>Add slot</Button>
      </div>
      {rows.length === 0 && !q.loading ? <Empty>No slots. Public profiles show open dates only.</Empty> : (
        <ul className="divide-y divide-white/[0.06]">
          {rows.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
              <span className="text-white/80">{fmtDate(s.startsAt)} – {fmtDate(s.endsAt)}</span>
              <span className="flex items-center gap-2">
                <Badge tone={statusTone(s.status === 'AVAILABLE' ? 'ACTIVE' : s.status)}>{pretty(s.status)}</Badge>
                <Button variant="danger" busy={isBusy(`del-slot-${s.id}`)} onClick={() => run(`del-slot-${s.id}`, () => A.talent.availability.remove(id, s.id), 'Removed', q.reload)}>Remove</Button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}