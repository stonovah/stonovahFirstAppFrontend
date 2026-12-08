// Editor for one talent: profile, specs (driven by the category's facets), rates, media, credits, availability.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLoad } from '../adminBits';
import { Toggle, Select } from '../ui2';
import { adminTalentApi as A } from '../../../api/adminTalent';
import { applicationSourceFromFlags, buildTalentPatch, formFromTalent } from '../../../utils/talentAdminForms';
import { Panel, Button, Badge, AField, FilterPills, inputCls, mono, useAction, statusTone, pretty } from './talentKit';
import { confirmDialog } from '../../../components/ConfirmDialog';
import { MediaPanel, CreditsPanel, AvailabilityPanel } from './RosterAssets';

const CURRENCIES = ['NGN', 'USD', 'GBP'];
const TABS = [['profile', 'Profile'], ['media', 'Media'], ['credits', 'Credits'], ['availability', 'Availability']];

export default function RosterEditor({ id, categories, onChanged, onDeleted }) {
  const q = useLoad(() => A.talent.get(id), [id]);
  const { isBusy, run } = useAction();
  const [tab, setTab] = useState('profile');
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const t = q.data?.id === id ? q.data : null;
  const sourceApplication = t ? applicationSourceFromFlags(t.flags) : null;

  useEffect(() => { if (t) { setForm(formFromTalent(t)); setError(''); } }, [t]);

  const cat = categories.find((c) => c.name === form?.category);
  const facets = useLoad(() => (cat ? A.facets.list({ categoryId: cat.id, limit: 100 }) : Promise.resolve(null)), [cat?.id]);

  if (q.error) return <Panel><p className="text-sm text-red-300">{q.error}</p></Panel>;
  if (!t || !form) return <Panel><p className="text-sm text-white/40">Loading…</p></Panel>;

  const dirty = JSON.stringify(form) !== JSON.stringify(formFromTalent(t));
  const refresh = async () => { await q.reload(); onChanged(); };
  const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));
  const setSpec = (k, v) => setForm((p) => ({ ...p, specs: { ...p.specs, [k]: v } }));
  const activeFacets = (facets.data?.data || []).filter((x) => x.active);

  const save = () => {
    const { patch, error: e } = buildTalentPatch(t, form);
    if (e) { setError(e); return; }
    if (!Object.keys(patch).length) return;
    setError('');
    run(() => A.talent.update(id, patch), 'Saved', refresh);
  };

  const catNames = [...new Set([...categories.map((c) => c.name), form.category].filter(Boolean))];

  return (
    <div className="space-y-4">
      <Panel
        title={t.stageName || t.name}
        aside={(
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={statusTone(t.status)}>{pretty(t.status)}</Badge>
            {t.featured && <Badge tone="amber">Featured</Badge>}
            {t.hidden && <Badge tone="red">Hidden</Badge>}
            <span className={`${mono} text-white/30`}>{t.reference}</span>
          </span>
        )}>
        <div className="flex flex-wrap gap-2">
          <Button busy={isBusy('save')} disabled={!dirty} onClick={save}>{dirty ? 'Save changes' : 'Saved'}</Button>
          <Button variant="ghost" busy={isBusy('publish')} disabled={t.status === 'ACTIVE'} onClick={() => run('publish', () => A.talent.publish(id), 'Published', refresh)}>Publish</Button>
          <Button variant="ghost" busy={isBusy('feature')} onClick={() => run('feature', () => A.talent.feature(id, !t.featured), t.featured ? 'Unfeatured' : 'Featured', refresh)}>{t.featured ? 'Unfeature' : 'Feature'}</Button>
          <Button variant="ghost" busy={isBusy('hide')} onClick={() => run('hide', () => A.talent.hide(id, !t.hidden), t.hidden ? 'Visible again' : 'Hidden', refresh)}>{t.hidden ? 'Unhide' : 'Hide'}</Button>
          <Button variant="ghost" busy={isBusy('archive')} disabled={t.status === 'ARCHIVED'} onClick={() => run('archive', () => A.talent.archive(id), 'Archived', refresh)}>Archive</Button>
          <Button variant="danger" busy={isBusy('delete')}
            onClick={async () => { if (!(await confirmDialog({ title: `Delete ${t.name} permanently?`, message: 'This cannot be undone.', confirmLabel: 'Delete' }))) return; run(() => A.talent.remove(id), 'Deleted', onDeleted); }}>Delete</Button>
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
        {t.status !== 'ACTIVE' && <p className="mt-3 text-xs text-white/40">Only active, non-hidden talent appears on the public site.</p>}
      </Panel>

      {sourceApplication && (
        <Panel title="Source application">
          <p className="text-sm text-white/70">
            This profile was created by accepting application <span className={`${mono} text-white`}>{sourceApplication.ref || sourceApplication.id}</span>.
          </p>
          <Link
            className="mt-3 inline-block text-sm font-bold text-[#e10613] hover:underline"
            to={sourceApplication.id
              ? `/admin/talent/applications?id=${encodeURIComponent(sourceApplication.id)}`
              : `/admin/talent/applications?q=${encodeURIComponent(sourceApplication.ref)}`}>
            Open application record
          </Link>
        </Panel>
      )}

      <FilterPills options={TABS} value={tab} onChange={setTab} />

      {tab === 'profile' && (
        <>
          <Panel title="Profile">
            <div className="grid gap-4 sm:grid-cols-2">
              <AField label="Legal name"><input className={inputCls} value={form.name} onChange={set('name')} /></AField>
              <AField label="Stage name"><input className={inputCls} value={form.stageName} onChange={set('stageName')} /></AField>
              <AField label="Profile URL slug"><input className={inputCls} value={form.slug} onChange={set('slug')} /></AField>
              <AField label="Category">
                <Select className="w-full" value={form.category} onChange={(v) => setForm((p) => ({ ...p, category: v }))} options={catNames.map((n) => ({ value: n, label: n }))} />
              </AField>
              <AField label="Location"><input className={inputCls} value={form.location} onChange={set('location')} /></AField>
              <AField label="Nationality"><input className={inputCls} value={form.nationality} onChange={set('nationality')} /></AField>
              <AField label="Guild"><input className={inputCls} value={form.guild} onChange={set('guild')} placeholder="SAG-AFTRA, AMAA…" /></AField>
              <AField label="Date of birth"><input type="date" className={inputCls} value={form.dateOfBirth} onChange={set('dateOfBirth')} /></AField>
              <div className="sm:col-span-2"><AField label="Languages (comma separated)"><input className={inputCls} value={form.languages} onChange={set('languages')} /></AField></div>
              <div className="sm:col-span-2"><AField label="Biography"><textarea rows={5} className={inputCls} value={form.bio} onChange={set('bio')} /></AField></div>
            </div>
          </Panel>

          <Panel title="Specs" aside={<span className="text-xs text-white/40">Fields come from the “{form.category || 'category'}” facets</span>}>
            {!cat ? <p className="text-sm text-white/45">Choose a category to see its spec fields.</p>
              : activeFacets.length === 0 ? <p className="text-sm text-white/45">This category has no active facets. Add some under Categories & Filters.</p> : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {activeFacets.map((x) => {
                    const val = form.specs[x.key] ?? '';
                    const opts = x.options?.length ? [...new Set([...x.options, ...(val ? [String(val)] : [])])] : null;
                    return (
                      <AField key={x.id} label={x.label}>
                        {opts
                          ? <Select className="w-full" value={val} onChange={(v) => setSpec(x.key, v)} options={[{ value: '', label: 'Not set' }, ...opts.map((o) => ({ value: o, label: o }))]} />
                          : <input className={inputCls} value={val} onChange={(e) => setSpec(x.key, e.target.value)} />}
                      </AField>
                    );
                  })}
                </div>
              )}
          </Panel>

          <Panel title="Rates and commission">
            <div className="grid gap-4 sm:grid-cols-3">
              <AField label="Day rate"><input inputMode="decimal" className={inputCls} value={form.dayRate} onChange={set('dayRate')} placeholder="850,000" /></AField>
              <AField label="Currency"><Select value={form.rateCurrency} onChange={(v) => setForm((p) => ({ ...p, rateCurrency: v }))} options={CURRENCIES.map((c) => ({ value: c, label: c }))} className="w-full" /></AField>
              <AField label="Minimum call days"><input inputMode="numeric" className={inputCls} value={form.minCallDays} onChange={set('minCallDays')} /></AField>
              <AField label="Commission override (%)"><input inputMode="decimal" className={inputCls} value={form.commissionRate} onChange={set('commissionRate')} placeholder="Site default" /></AField>
              <div className="sm:col-span-2"><AField label="Commission note"><input className={inputCls} value={form.commissionNote} onChange={set('commissionNote')} /></AField></div>
            </div>
            <div className="mt-5 flex items-center justify-between gap-4 rounded-lg bg-black/30 p-3">
              <p className="text-sm text-white/75">Show this rate on the public site <span className="block text-xs text-white/40">The global policy and any override on Rates & Visibility can still hide it.</span></p>
              <Toggle label="Show rate publicly" on={form.rateVisible} onChange={(on) => setForm((p) => ({ ...p, rateVisible: on }))} />
            </div>
          </Panel>
        </>
      )}
      {tab === 'media' && <MediaPanel id={id} canImport={Boolean(sourceApplication)} />}
      {tab === 'credits' && <CreditsPanel id={id} />}
      {tab === 'availability' && <AvailabilityPanel id={id} />}
    </div>
  );
}