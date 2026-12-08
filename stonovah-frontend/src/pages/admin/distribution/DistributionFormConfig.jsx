import { useEffect, useState } from 'react';
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { adminDistributionApi as A } from '../../../api/adminDistribution';
import { Panel, Button, AField, useAction, fmtDate } from '../talent/talentKit';
import { JsonField } from '../music/musicAdminBits';

export default function DistributionFormConfig() {
  const q = useLoad(() => A.formConfig.get(), []);
  const { isBusy, run } = useAction();
  const [form, setForm] = useState(null);

  useEffect(() => {
    if (!q.data) return;
    setForm({
      phases: q.data.phases || [],
      regions: q.data.regions || [],
      fields: q.data.fields || {},
    });
  }, [q.data?.updatedAt]);

  if (q.error) return <div className="space-y-6"><PageHeader eyebrow="Distribution" title="Form config" /><p className="text-sm text-red-300">{q.error}</p></div>;
  if (!form) return <div className="space-y-6"><PageHeader eyebrow="Distribution" title="Form config" /><p className="text-sm text-white/40">Loading...</p></div>;

  const save = () => run('save', () => A.formConfig.save(form), 'Form config saved', q.reload);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Distribution" title="Form config" desc="Phases, regions and the extra questions shown for each work type.">
        <Button busy={isBusy('save')} onClick={save}>Save config</Button>
      </PageHeader>

      <Panel title="Options">
        <div className="grid gap-4 lg:grid-cols-2">
          <JsonField label="Phases" rows={10} value={form.phases} onChange={(value) => setForm((prev) => ({ ...prev, phases: value }))} hint='Array of { "value": "in-production", "label": "In production" }.' />
          <JsonField label="Regions" rows={10} value={form.regions} onChange={(value) => setForm((prev) => ({ ...prev, regions: value }))} hint='Array of { "value": "africa", "label": "Africa" }.' />
        </div>
      </Panel>

      <Panel title="Work type fields">
        <p className="-mt-1 mb-3 text-xs leading-relaxed text-white/45">
          Object keyed by work type slug. Each entry is an array of fields with <span className="font-mono text-white/60">key</span>, <span className="font-mono text-white/60">label</span>, <span className="font-mono text-white/60">type</span> (text, textarea, select, number, url), optional <span className="font-mono text-white/60">required</span>, <span className="font-mono text-white/60">options</span> and <span className="font-mono text-white/60">placeholder</span>.
        </p>
        <JsonField label="Fields" rows={24} value={form.fields} onChange={(value) => setForm((prev) => ({ ...prev, fields: value }))} hint='Example: { "film": [{ "key": "runtime", "label": "Runtime (minutes)", "type": "number" }] }' />
      </Panel>

      <Panel title="Reference">
        <AField label="Current work type slugs">
          <div className="text-xs text-white/50">The keys you use above should match the work type slugs configured in Work types.</div>
        </AField>
        <p className="text-xs text-white/35">Last updated: {q.data?.updatedAt ? fmtDate(q.data.updatedAt) : 'using built-in defaults'}</p>
      </Panel>
    </div>
  );
}
