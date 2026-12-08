// /admin/talent/settings — API: settings (get, section PUT, reset), email-templates, settings-changes, audit
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '../ui';
import { Toggle, Select } from '../ui2';
import { useLoad } from '../adminBits';
import { adminTalentApi as A } from '../../../api/adminTalent';
import { Panel, Button, Badge, Pager, Empty, FilterPills, AField, inputCls, mono, useAction, fmtDate } from './talentKit';
import { confirmDialog } from '../../../components/ConfirmDialog';
import toast from 'react-hot-toast';
import { settingsToForm, settingsFromForm, changedSettingsKeys } from '../../../utils/talentAdminForms';

// Each section is saved whole (the API validates every field of a section), so the forms cover every field.
const SECTIONS = {
  general: { title: 'General', desc: 'Turn the module and public discovery on or off.', fields: [
    { key: 'enabled', type: 'bool', label: 'Talent module enabled' },
    { key: 'publicDiscovery', type: 'bool', label: 'Public talent discovery', hint: 'When off, the public roster, search and filters return “unavailable”.' },
    { key: 'siteTitle', type: 'text', label: 'Site title', required: true },
    { key: 'supportEmail', type: 'text', label: 'Support email', inputType: 'email' },
  ] },
  discovery: { title: 'Discovery', desc: 'How the public roster behaves by default.', fields: [
    { key: 'defaultSort', type: 'select', label: 'Default sort', options: ['featured', 'newest', 'name'] },
    { key: 'perPage', type: 'number', label: 'Talent per page', int: true, min: 1, max: 100 },
  ] },
  compliance: { title: 'Compliance', desc: 'Age limits and guardian requirements for applications.', fields: [
    { key: 'minimumAge', type: 'number', label: 'Minimum age without a guardian', int: true, min: 1, max: 99 },
    { key: 'guardianConsentRequired', type: 'bool', label: 'Require guardian consent for minors' },
    { key: 'guardianNinRequired', type: 'bool', label: 'Require guardian NIN for minors' },
    { key: 'affidavitRequired', type: 'bool', label: 'Require guardian affidavit for minors' },
  ] },
  monetization: { title: 'Commission', desc: 'Agency commission and what you disclose publicly.', fields: [
    { key: 'domesticCommissionPct', type: 'number', label: 'Domestic commission (%)', min: 0, max: 100 },
    { key: 'retainerCommissionPct', type: 'number', label: 'Retainer commission (%)', min: 0, max: 100 },
    { key: 'disclosureEnabled', type: 'bool', label: 'Disclose commission publicly', hint: 'When off, clients never see commission amounts or rates.' },
    { key: 'disclosureText', type: 'textarea', label: 'Public disclosure text' },
  ] },
  estimates: { title: 'Estimates', desc: 'How booking estimates are calculated and worded.', fields: [
    { key: 'currency', type: 'select', label: 'Currency', options: ['NGN', 'USD', 'GBP'] },
    { key: 'processingFeePct', type: 'number', label: 'Processing fee (%)', min: 0, max: 100 },
    { key: 'showCommissionBreakdown', type: 'bool', label: 'Show commission breakdown in estimates' },
    { key: 'disclaimer', type: 'textarea', label: 'Estimate disclaimer' },
  ] },
  workflow: { title: 'Workflow', desc: 'Response times, shortlist size and hire request stages.', fields: [
    { key: 'slaHours', type: 'number', label: 'Response time (hours)', int: true, min: 1 },
    { key: 'shortlistLimit', type: 'number', label: 'Shortlist limit', int: true, min: 1, max: 8, hint: 'The API accepts at most 8 talent per shortlist.' },
    { key: 'requireAvailabilityConfirmation', type: 'bool', label: 'Require availability confirmation before invoicing' },
    { key: 'statuses', type: 'list', label: 'Hire request statuses', hint: 'One per line, in order. These fill the status filter on the Hire Requests screen.' },
  ] },
  dispatch: { title: 'Notifications', desc: 'Who is emailed about new applications.', fields: [
    { key: 'enabled', type: 'bool', label: 'Email new applications to the desk' },
    { key: 'recipients', type: 'list', label: 'Recipients', hint: 'One email per line.' },
  ] },
  scheduling: { title: 'Scheduling', desc: 'Meeting links, notice and buffers.', fields: [
    { key: 'provider', type: 'select', label: 'Scheduling provider', options: ['NONE', 'CALENDLY'] },
    { key: 'calendlyUrl', type: 'text', label: 'Calendly link', nullable: true, inputType: 'url' },
    { key: 'noticeHours', type: 'number', label: 'Minimum notice (hours)', int: true, min: 0 },
    { key: 'bufferMinutes', type: 'number', label: 'Buffer between calls (minutes)', int: true, min: 0 },
    { key: 'requireProviderConfirmation', type: 'bool', label: 'Require provider confirmation' },
  ] },
};
const TABS = [...Object.entries(SECTIONS).map(([k, v]) => [k, v.title]), ['emails', 'Email templates'], ['history', 'History']];

function SectionForm({ name, settings, onSaved }) {
  const def = SECTIONS[name];
  const original = settings[name] || {};
  const initial = settingsToForm(def.fields, original);
  const [form, setForm] = useState(initial);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const { busy, run } = useAction();
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  const save = async () => {
    const r = settingsFromForm(def.fields, form, original);
    if (r.error) { setError(r.error); return; }
    setError(''); setWarning('');

    const res = await run(() => A.settings.saveSection(name, r.value), null);
    if (res === undefined) return; // run() already showed the error toast

    // The API answers with the section as it stored it. If it differs from what we sent, say so
    // instead of silently reloading the old value.
    const kept = res[name] || res.settings || {};
    const lost = changedSettingsKeys(r.value, kept).filter((k) => def.fields.some((d) => d.key === k));
    if (lost.length) {
      setWarning(lost.map((k) => {
        const d = def.fields.find((x) => x.key === k);
        return `${d.label}: you sent ${JSON.stringify(r.value[k])}, the server kept ${JSON.stringify(kept[k] ?? null)}`;
      }).join(' • '));
      return; // keep what you typed so you can retry
    }
    toast.success(`${def.title} saved`);
    onSaved();
  };

  return (
    <Panel title={def.title} aside={<span className="text-xs text-white/40">{def.desc}</span>}>
      <div className="space-y-4">
        {def.fields.map((d) => (
          <div key={d.key}>
            {d.type === 'bool' ? (
              <div className="flex items-start justify-between gap-4 rounded-lg bg-black/30 p-3">
                <p className="text-sm text-white/80">{d.label}{d.hint && <span className="mt-0.5 block text-xs text-white/40">{d.hint}</span>}</p>
                <Toggle label={d.label} on={form[d.key]} onChange={(on) => setForm((p) => ({ ...p, [d.key]: on }))} />
              </div>
            ) : (
              <AField label={d.label}>
                {d.type === 'select' ? (
                  <Select className="w-full" value={form[d.key]} onChange={(v) => setForm((p) => ({ ...p, [d.key]: v }))} options={d.options.map((o) => ({ value: o, label: o }))} />
                ) : d.type === 'textarea' || d.type === 'list' ? (
                  <textarea rows={d.type === 'list' ? 4 : 3} className={inputCls} value={form[d.key]} onChange={(e) => setForm((p) => ({ ...p, [d.key]: e.target.value }))} />
                ) : (
                  <input type={d.inputType || 'text'} inputMode={d.type === 'number' ? 'decimal' : undefined} className={inputCls} value={form[d.key]} onChange={(e) => setForm((p) => ({ ...p, [d.key]: e.target.value }))} />
                )}
                {d.hint && <span className="mt-1 block text-xs text-white/35">{d.hint}</span>}
              </AField>
            )}
          </div>
        ))}
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-red-300">{error}</p>}
      {warning && (
        <p role="alert" className="mt-4 rounded-lg bg-amber-500/10 p-3 text-sm text-amber-300">
          The server accepted the request but didn’t keep everything. {warning}. This is a backend issue, not a form error.
        </p>
      )}
      <div className="mt-5"><Button busy={busy} disabled={!dirty} onClick={save}>{dirty ? 'Save changes' : 'Saved'}</Button></div>
    </Panel>
  );
}

function EmailTemplates() {
  const q = useLoad(() => A.emailTemplates.list(), []);
  const { busy, run } = useAction();
  const [edits, setEdits] = useState({});
  const templates = q.data?.templates || [];
  const defaults = q.data?.defaults || {};
  const val = (t) => edits[t.key] || { subject: t.subject, text: t.text };
  const patch = (t, k, v) => setEdits((p) => ({ ...p, [t.key]: { ...val(t), [k]: v } }));

  return (
    <div className="space-y-4">
      {q.error && <p className="text-sm text-red-300">{q.error}</p>}
      {templates.length === 0 && !q.loading && <Panel><Empty>No templates.</Empty></Panel>}
      {templates.map((t) => {
        const v = val(t);
        const vars = [...new Set((defaults[t.key]?.text || t.text).match(/\{\{\w+\}\}/g) || [])];
        const dirty = v.subject !== t.subject || v.text !== t.text;
        return (
          <Panel key={t.key} title={t.key.replaceAll('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase())} aside={t.modified ? <Badge tone="amber">Customised</Badge> : <Badge>Default</Badge>}>
            <div className="space-y-3">
              <AField label="Subject"><input className={inputCls} value={v.subject} onChange={(e) => patch(t, 'subject', e.target.value)} /></AField>
              <AField label="Message"><textarea rows={5} className={inputCls} value={v.text} onChange={(e) => patch(t, 'text', e.target.value)} /></AField>
              {vars.length > 0 && <p className="text-xs text-white/40">Placeholders you can use: {vars.join('  ')}</p>}
              <div className="flex flex-wrap gap-2">
                <Button busy={busy} disabled={!dirty || !v.subject.trim() || !v.text.trim()}
                  onClick={() => run(() => A.emailTemplates.save({ [t.key]: { subject: v.subject.trim(), text: v.text.trim() } }), 'Template saved', async () => { setEdits((p) => { const n = { ...p }; delete n[t.key]; return n; }); await q.reload(); })}>Save template</Button>
                {defaults[t.key] && <Button variant="ghost" onClick={() => setEdits((p) => ({ ...p, [t.key]: { ...defaults[t.key] } }))}>Restore default wording</Button>}
              </div>
            </div>
          </Panel>
        );
      })}
    </div>
  );
}

const changedKeys = (b = {}, a = {}) => [...new Set([...Object.keys(b || {}), ...Object.keys(a || {})])].filter((k) => JSON.stringify(b?.[k]) !== JSON.stringify(a?.[k]));

function History() {
  const [p1, setP1] = useState(1);
  const [p2, setP2] = useState(1);
  const changes = useLoad(() => A.settingsChanges({ page: p1, limit: 10 }), [p1]);
  const audit = useLoad(() => A.audit({ page: p2, limit: 10 }), [p2]);

  return (
    <div className="space-y-4">
      <Panel title="Settings changes">
        {changes.error && <p className="text-sm text-red-300">{changes.error}</p>}
        {(changes.data?.data || []).length === 0 && !changes.loading ? <Empty>No changes recorded.</Empty> : (
          <ul className="space-y-2">
            {(changes.data?.data || []).map((c) => (
              <li key={c.id} className="rounded-lg bg-black/30 p-3 text-sm">
                <p className="text-white/80">{c.section} <span className="text-white/40">• {c.action}</span> <span className={`${mono} ml-2 text-white/30`}>{fmtDate(c.createdAt)}</span></p>
                <p className="mt-1 text-xs text-white/45">Changed: {changedKeys(c.before, c.after).join(', ') || 'no fields'}</p>
                <details className="mt-1"><summary className="cursor-pointer text-xs text-[#e10613]">Before and after</summary>
                  <pre className="mt-2 max-h-48 overflow-auto text-[11px] text-white/55">{JSON.stringify({ before: c.before, after: c.after }, null, 2)}</pre>
                </details>
              </li>
            ))}
          </ul>
        )}
        <Pager meta={changes.data?.meta} onPage={setP1} />
      </Panel>
      <Panel title="Audit log">
        {audit.error && <p className="text-sm text-red-300">{audit.error}</p>}
        {(audit.data?.data || []).length === 0 && !audit.loading ? <Empty>Nothing logged yet.</Empty> : (
          <ul className="divide-y divide-white/[0.06] text-sm">
            {(audit.data?.data || []).map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="text-white/80">{a.action} <span className="text-white/40">• {a.entityType}</span></span>
                <span className="text-xs text-white/40">{a.actorEmail} • {fmtDate(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
        <Pager meta={audit.data?.meta} onPage={setP2} />
      </Panel>
    </div>
  );
}

export default function TalentSettings() {
  const [sp, setSp] = useSearchParams();
  const tab = TABS.some(([k]) => k === sp.get('tab')) ? sp.get('tab') : 'general';
  const q = useLoad(() => A.settings.get(), []);
  const { busy, run } = useAction();
  const s = q.data;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Talent management" title="Settings" desc="Policies, commission, workflow and the emails your clients and applicants receive.">
        <Button variant="danger" busy={busy}
          onClick={async () => { if (!(await confirmDialog({ title: 'Reset ALL talent settings to their defaults?', message: 'This replaces every section with the default values.', confirmLabel: 'Reset' }))) return; run(() => A.settings.reset(), 'Settings reset', q.reload); }}>Reset to defaults</Button>
      </PageHeader>
      <FilterPills options={TABS} value={tab} onChange={(v) => setSp({ tab: v }, { replace: true })} />
      {q.error && <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-300">{q.error}</p>}
      {!s && !q.error && <p className="text-sm text-white/40">Loading…</p>}
      {s && SECTIONS[tab] && <SectionForm key={`${tab}-${s.updatedAt}`} name={tab} settings={s.settings} onSaved={q.reload} />}
      {s && tab === 'emails' && <EmailTemplates />}
      {s && tab === 'history' && <History />}
      {s?.updatedAt && tab !== 'history' && <p className="text-xs text-white/35">Last changed {fmtDate(s.updatedAt)}</p>}
    </div>
  );
}