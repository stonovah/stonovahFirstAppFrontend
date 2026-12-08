import { useEffect, useState } from 'react';
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { adminDistributionApi as A } from '../../../api/adminDistribution';
import { Panel, Button, AField, inputCls, useAction, fmtDate } from '../talent/talentKit';

const emptyCta = () => ({ label: '', href: '' });
const emptyPage = () => ({
  hero: { eyebrow: '', title: '', description: '', primaryCta: emptyCta(), secondaryCta: emptyCta(), imageUrl: '' },
  howItWorks: { title: '', steps: [{ title: '', description: '' }] },
  unfinished: { title: '', body: '', items: [] },
  closingCta: { title: '', body: '', primaryCta: emptyCta(), secondaryCta: emptyCta() },
});

const fromPage = (data) => {
  if (!data) return emptyPage();
  const base = emptyPage();
  return {
    hero: { ...base.hero, ...(data.hero || {}), primaryCta: { ...base.hero.primaryCta, ...(data.hero?.primaryCta || {}) }, secondaryCta: { ...base.hero.secondaryCta, ...(data.hero?.secondaryCta || {}) }, imageUrl: data.hero?.imageUrl || '' },
    howItWorks: { ...base.howItWorks, ...(data.howItWorks || {}), steps: Array.isArray(data.howItWorks?.steps) ? data.howItWorks.steps : [] },
    unfinished: { ...base.unfinished, ...(data.unfinished || {}), items: Array.isArray(data.unfinished?.items) ? data.unfinished.items : [] },
    closingCta: { ...base.closingCta, ...(data.closingCta || {}), primaryCta: { ...base.closingCta.primaryCta, ...(data.closingCta?.primaryCta || {}) }, secondaryCta: { ...base.closingCta.secondaryCta, ...(data.closingCta?.secondaryCta || {}) } },
  };
};

function CtaFields({ label, value, onChange }) {
  return (
    <div className="rounded-lg border border-white/10 bg-black/30 p-3">
      <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-white/40">{label}</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <AField label="Label"><input className={inputCls} value={value.label || ''} onChange={(e) => onChange({ ...value, label: e.target.value })} /></AField>
        <AField label="Link"><input className={inputCls} value={value.href || ''} onChange={(e) => onChange({ ...value, href: e.target.value })} placeholder="/distribution/submit" /></AField>
      </div>
    </div>
  );
}

export default function DistributionPage() {
  const q = useLoad(() => A.page.get(), []);
  const { isBusy, run } = useAction();
  const [form, setForm] = useState(null);

  useEffect(() => { if (q.data) setForm(fromPage(q.data)); }, [q.data?.updatedAt]);

  if (q.error) return <div className="space-y-6"><PageHeader eyebrow="Distribution" title="Page content" /><p className="text-sm text-red-300">{q.error}</p></div>;
  if (!form) return <div className="space-y-6"><PageHeader eyebrow="Distribution" title="Page content" /><p className="text-sm text-white/40">Loading...</p></div>;

  const save = () => run('save', () => A.page.save(form), 'Page content saved', q.reload);

  const setHero = (key, value) => setForm((prev) => ({ ...prev, hero: { ...prev.hero, [key]: value } }));
  const setClosing = (key, value) => setForm((prev) => ({ ...prev, closingCta: { ...prev.closingCta, [key]: value } }));
  const setStep = (index, key, value) => setForm((prev) => ({ ...prev, howItWorks: { ...prev.howItWorks, steps: prev.howItWorks.steps.map((step, i) => (i === index ? { ...step, [key]: value } : step)) } }));
  const addStep = () => setForm((prev) => ({ ...prev, howItWorks: { ...prev.howItWorks, steps: [...prev.howItWorks.steps, { title: '', description: '' }] } }));
  const removeStep = (index) => setForm((prev) => ({ ...prev, howItWorks: { ...prev.howItWorks, steps: prev.howItWorks.steps.filter((_, i) => i !== index) } }));

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Distribution" title="Page content" desc="The public Distribution landing page. Empty fields fall back to the built-in neutral content.">
        <Button busy={isBusy('save')} onClick={save}>Save page</Button>
      </PageHeader>

      <Panel title="Hero">
        <div className="grid gap-3 sm:grid-cols-2">
          <AField label="Eyebrow"><input className={inputCls} value={form.hero.eyebrow} onChange={(e) => setHero('eyebrow', e.target.value)} /></AField>
          <AField label="Image URL (optional)"><input className={inputCls} value={form.hero.imageUrl} onChange={(e) => setHero('imageUrl', e.target.value)} placeholder="https://..." /></AField>
        </div>
        <div className="mt-3"><AField label="Title"><input className={inputCls} value={form.hero.title} onChange={(e) => setHero('title', e.target.value)} /></AField></div>
        <div className="mt-3"><AField label="Description"><textarea rows={3} className={inputCls} value={form.hero.description} onChange={(e) => setHero('description', e.target.value)} /></AField></div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <CtaFields label="Primary button" value={form.hero.primaryCta} onChange={(cta) => setHero('primaryCta', cta)} />
          <CtaFields label="Secondary button" value={form.hero.secondaryCta} onChange={(cta) => setHero('secondaryCta', cta)} />
        </div>
      </Panel>

      <Panel title="How it works" aside={<Button variant="ghost" onClick={addStep}>Add step</Button>}>
        <AField label="Section title"><input className={inputCls} value={form.howItWorks.title} onChange={(e) => setForm((prev) => ({ ...prev, howItWorks: { ...prev.howItWorks, title: e.target.value } }))} /></AField>
        <div className="mt-3 space-y-3">
          {form.howItWorks.steps.map((step, index) => (
            <div key={index} className="rounded-lg border border-white/10 bg-black/30 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[10px] uppercase tracking-wider text-white/40">Step {index + 1}</p>
                <Button variant="danger" onClick={() => removeStep(index)}>Remove</Button>
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <AField label="Title"><input className={inputCls} value={step.title || ''} onChange={(e) => setStep(index, 'title', e.target.value)} /></AField>
                <AField label="Description"><input className={inputCls} value={step.description || ''} onChange={(e) => setStep(index, 'description', e.target.value)} /></AField>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Work in progress">
        <div className="grid gap-3 sm:grid-cols-2">
          <AField label="Title"><input className={inputCls} value={form.unfinished.title} onChange={(e) => setForm((prev) => ({ ...prev, unfinished: { ...prev.unfinished, title: e.target.value } }))} /></AField>
          <AField label="Items (one per line)"><textarea rows={4} className={inputCls} value={(form.unfinished.items || []).join('\n')} onChange={(e) => setForm((prev) => ({ ...prev, unfinished: { ...prev.unfinished, items: e.target.value.split('\n') } }))} /></AField>
        </div>
        <div className="mt-3"><AField label="Body"><textarea rows={3} className={inputCls} value={form.unfinished.body} onChange={(e) => setForm((prev) => ({ ...prev, unfinished: { ...prev.unfinished, body: e.target.value } }))} /></AField></div>
      </Panel>

      <Panel title="Closing section">
        <div className="grid gap-3 sm:grid-cols-2">
          <AField label="Title"><input className={inputCls} value={form.closingCta.title} onChange={(e) => setClosing('title', e.target.value)} /></AField>
          <AField label="Body"><input className={inputCls} value={form.closingCta.body} onChange={(e) => setClosing('body', e.target.value)} /></AField>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <CtaFields label="Primary button" value={form.closingCta.primaryCta} onChange={(cta) => setClosing('primaryCta', cta)} />
          <CtaFields label="Secondary button" value={form.closingCta.secondaryCta} onChange={(cta) => setClosing('secondaryCta', cta)} />
        </div>
      </Panel>

      <p className="text-xs text-white/35">Last updated: {q.data?.updatedAt ? fmtDate(q.data.updatedAt) : 'using built-in content'}</p>
    </div>
  );
}
