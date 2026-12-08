import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { adminMusicApi as A } from '../../../api/adminMusic';
import { Panel, Button, Empty, AField, inputCls, useAction, fmtDate } from '../talent/talentKit';
import { JsonField } from './musicAdminBits';

const JSON_KEYS = [
  ['socialLinks', 'Social links', 'Object or array, e.g. {"instagram":"https://…"}'],
  ['footerLinks', 'Footer links', 'Array of {"label":"…","href":"…"}'],
  ['crossLinks', 'Cross links', 'Array of {"label":"…","href":"…"}'],
  ['projectTypes', 'Project types', 'Array of strings or {"value":"…","label":"…"} used by the request builder.'],
  ['emailTemplates', 'Email templates', 'Object keyed by template name; overrides the neutral defaults.'],
];

const formFrom = (s) => ({
  contactEmail: s.contactEmail || '',
  contactPhone: s.contactPhone || '',
  reviewDays: s.reviewDays == null ? '' : String(s.reviewDays),
  notifyEmails: (s.notifyEmails || []).join('\n'),
  socialLinks: s.socialLinks ?? null,
  footerLinks: s.footerLinks ?? null,
  crossLinks: s.crossLinks ?? null,
  projectTypes: s.projectTypes ?? null,
  emailTemplates: s.emailTemplates ?? null,
});

export default function MusicSettings() {
  const q = useLoad(() => A.settings.get(), []);
  const { isBusy, run } = useAction();
  const [form, setForm] = useState(null);
  const s = q.data?.settings;
  const changes = q.data?.changes || [];

  useEffect(() => { if (s) setForm(formFrom(s)); }, [s]);

  if (q.error) return <div className="space-y-6"><PageHeader eyebrow="Music" title="Settings" /><p className="text-sm text-red-300">{q.error}</p></div>;
  if (!s || !form) return <div className="space-y-6"><PageHeader eyebrow="Music" title="Settings" /><p className="text-sm text-white/40">Loading…</p></div>;

  const base = formFrom(s);
  const dirty = JSON.stringify(form) !== JSON.stringify(base);

  const save = () => {
    const emails = form.notifyEmails.split(/[\n,]/).map((x) => x.trim()).filter(Boolean);
    if (emails.some((e) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))) return toast.error('One of the notification emails is invalid.');
    const reviewDays = form.reviewDays === '' ? null : Number(form.reviewDays);
    if (reviewDays !== null && (!Number.isInteger(reviewDays) || reviewDays < 0 || reviewDays > 365)) return toast.error('Review days must be a whole number between 0 and 365.');
    const body = {
      notifyEmails: emails,
      contactEmail: form.contactEmail.trim() || null,
      contactPhone: form.contactPhone.trim() || null,
      reviewDays,
      socialLinks: form.socialLinks,
      footerLinks: form.footerLinks,
      crossLinks: form.crossLinks,
      projectTypes: form.projectTypes,
      emailTemplates: form.emailTemplates,
    };
    run(() => A.settings.save(body), 'Settings saved', q.reload);
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Music" title="Settings" desc="Notification recipients, public contact details and builder options." />

      <Panel title="Contact and notifications" aside={<Button busy={isBusy('save')} disabled={!dirty} onClick={save}>{dirty ? 'Save settings' : 'Saved'}</Button>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <AField label="Contact email"><input className={inputCls} value={form.contactEmail} onChange={(e) => setForm((p) => ({ ...p, contactEmail: e.target.value }))} /></AField>
          <AField label="Contact phone"><input className={inputCls} value={form.contactPhone} onChange={(e) => setForm((p) => ({ ...p, contactPhone: e.target.value }))} /></AField>
          <AField label="Review days"><input className={inputCls} value={form.reviewDays} onChange={(e) => setForm((p) => ({ ...p, reviewDays: e.target.value }))} placeholder="e.g. 3 (optional)" /></AField>
        </div>
        <div className="mt-4">
          <AField label="Notification emails"><textarea rows={3} className={inputCls} value={form.notifyEmails} onChange={(e) => setForm((p) => ({ ...p, notifyEmails: e.target.value }))} placeholder="One email per line" /></AField>
        </div>
        <div className="mt-5 space-y-5">
          {JSON_KEYS.map(([k, label, hint]) => (
            <JsonField key={k} label={label} hint={hint} rows={5} value={form[k]} onChange={(v) => setForm((p) => ({ ...p, [k]: v }))} />
          ))}
        </div>
      </Panel>

      <Panel title={`Recent changes (${changes.length})`}>
        {changes.length === 0 ? <Empty>No changes recorded yet.</Empty> : (
          <ul className="divide-y divide-white/[0.06]">
            {changes.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <div><span className="font-bold text-white">{c.action}</span> <span className="font-mono text-[10px] text-white/30">{c.section}</span></div>
                <span className="text-xs text-white/40">{fmtDate(c.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
