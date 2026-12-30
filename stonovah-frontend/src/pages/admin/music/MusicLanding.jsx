import { useEffect, useState } from 'react';
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { adminMusicApi as A } from '../../../api/adminMusic';
import { Panel, Button, Badge, Empty, useAction, fmtDate } from '../talent/talentKit';
import { confirmDialog } from '../../../components/ConfirmDialog';
import { JsonField } from './musicAdminBits';

const KEYS = [
  ['hero', 'Hero', 'e.g. {"eyebrow":"Stonovah Music","title":"…","subtitle":"…","ctaLabel":"Explore services","ctaHref":"/music/services"}'],
  ['choiceCards', 'Choice cards', 'Array of {"title":"…","description":"…","to":"/music/…"}'],
  ['whoWeWorkWith', 'Who we work with', 'Array of strings or {"label":"…"}'],
  ['featuredWork', 'Featured work', 'Array of work ids or {"id":"…"} references (optional).'],
  ['crossLinks', 'Cross links', 'Array of {"label":"…","href":"…"}'],
];

export default function MusicLanding() {
  const q = useLoad(() => A.landing.get(), []);
  const { isBusy, run } = useAction();
  const [edit, setEdit] = useState(null);
  const d = q.data;

  useEffect(() => {
    if (!d) return;
    const view = { ...d, ...(d.draft || {}) };
    setEdit(Object.fromEntries(KEYS.map(([k]) => [k, view[k] ?? null])));
  }, [d]);

  const save = () => run('save', () => A.landing.patch(edit), 'Draft saved', q.reload);
  const publish = () => run('publish', () => A.landing.publish(), 'Landing published', q.reload);
  const discard = async () => {
    if (!(await confirmDialog({ title: 'Discard the unpublished draft?', message: 'The draft is replaced by the live version. This cannot be undone.', confirmLabel: 'Discard draft' }))) return;
    run('discard', () => A.landing.discard(), 'Draft discarded', q.reload);
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Music" title="Landing content" desc="Draft the public Music landing page, then publish when it is ready.">
        <Button variant="ghost" busy={isBusy('discard')} onClick={discard} disabled={!d?.hasUnpublishedChanges}>Discard draft</Button>
        <Button busy={isBusy('publish')} onClick={publish} disabled={!d?.hasUnpublishedChanges}>Publish</Button>
      </PageHeader>

      {q.error && <p className="text-sm text-red-300">{q.error}</p>}
      {!d && !q.error && <p className="text-sm text-white/40">Loading…</p>}
      {d && (
        <>
          <div className="flex flex-wrap items-center gap-3 text-sm text-white/55">
            <span>Version <span className="font-mono text-white">{d.version}</span></span>
            <span>Published {d.publishedAt ? fmtDate(d.publishedAt) : 'never'}</span>
            {d.hasUnpublishedChanges ? <Badge tone="amber">Unpublished changes</Badge> : <Badge tone="green">Up to date</Badge>}
          </div>

          {!edit ? <Empty>Loading editor…</Empty> : (
            <Panel title="Draft content" aside={<Button busy={isBusy('save')} onClick={save}>Save draft</Button>}>
              <p className="mb-4 text-xs text-white/45">These sections are JSON. Leave a section empty to omit it. Changes stay in draft until you publish.</p>
              <div className="space-y-5">
                {KEYS.map(([k, label, hint]) => (
                  <JsonField key={k} label={label} hint={hint} rows={k === 'hero' ? 8 : 6} value={edit[k]} onChange={(v) => setEdit((p) => ({ ...p, [k]: v }))} />
                ))}
              </div>
            </Panel>
          )}

          <Panel title="Currently live">
            <pre className="overflow-x-auto rounded-lg bg-black/40 p-3 font-mono text-[11px] text-white/60">{JSON.stringify(Object.fromEntries(KEYS.map(([k]) => [k, d[k] ?? null])), null, 2)}</pre>
          </Panel>
        </>
      )}
    </div>
  );
}
