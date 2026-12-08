import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { adminDistributionApi as A } from '../../../api/adminDistribution';
import { Panel, Button, AField, inputCls, useAction, fmtDate } from '../talent/talentKit';
import { JsonField } from '../music/musicAdminBits';
import { fromLines, toLines } from './distributionAdminBits';

const TEMPLATE_KEYS = ['submissionReceived', 'meetingBooked', 'meetingRescheduled', 'meetingCancelled', 'statusChanged'];

export default function DistributionSettings() {
  const q = useLoad(() => A.settings.get(), []);
  const { isBusy, run } = useAction();
  const [form, setForm] = useState(null);

  useEffect(() => {
    if (!q.data) return;
    setForm({
      notifyEmails: toLines(q.data.notifyEmails),
      contactEmail: q.data.contactEmail || '',
      contactPhone: q.data.contactPhone || '',
      reviewDays: q.data.reviewDays === null || q.data.reviewDays === undefined ? '' : String(q.data.reviewDays),
      socialLinks: q.data.socialLinks || {},
      footerLinks: q.data.footerLinks || {},
      emailTemplates: q.data.emailTemplates || {},
    });
  }, [q.data?.updatedAt]);

  if (q.error) return <div className="space-y-6"><PageHeader eyebrow="Distribution" title="Settings" /><p className="text-sm text-red-300">{q.error}</p></div>;
  if (!form) return <div className="space-y-6"><PageHeader eyebrow="Distribution" title="Settings" /><p className="text-sm text-white/40">Loading...</p></div>;

  const save = () => {
    const emails = fromLines(form.notifyEmails);
    if (emails.some((email) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))) return toast.error('Every notification email must be valid.');
    if (form.contactEmail.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.contactEmail.trim())) return toast.error('Enter a valid public contact email.');
    const reviewDays = form.reviewDays.trim() === '' ? null : Number(form.reviewDays);
    if (reviewDays !== null && (!Number.isInteger(reviewDays) || reviewDays < 0 || reviewDays > 365)) return toast.error('Review days must be a whole number from 0 to 365.');
    const body = {
      notifyEmails: emails,
      contactEmail: form.contactEmail.trim() || null,
      contactPhone: form.contactPhone.trim() || null,
      reviewDays,
      socialLinks: form.socialLinks,
      footerLinks: form.footerLinks,
      emailTemplates: form.emailTemplates,
    };
    run('save', () => A.settings.save(body), 'Settings saved', q.reload);
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Distribution" title="Settings" desc="Notification recipients, public contact details, review time and email templates.">
        <Button busy={isBusy('save')} onClick={save}>Save settings</Button>
      </PageHeader>

      <Panel title="Notifications">
        <AField label="Notification emails (one per line)">
          <textarea rows={4} className={inputCls} value={form.notifyEmails} onChange={(e) => setForm((p) => ({ ...p, notifyEmails: e.target.value }))} placeholder="team@stonovah.com" />
        </AField>
        <p className="mt-1 text-[10px] text-white/35">These addresses receive a copy of every new submission. The submitter always receives the confirmation email.</p>
      </Panel>

      <Panel title="Public contact">
        <div className="grid gap-3 sm:grid-cols-2">
          <AField label="Contact email"><input className={inputCls} value={form.contactEmail} onChange={(e) => setForm((p) => ({ ...p, contactEmail: e.target.value }))} placeholder="distribution@stonovah.com" /></AField>
          <AField label="Contact phone"><input className={inputCls} value={form.contactPhone} onChange={(e) => setForm((p) => ({ ...p, contactPhone: e.target.value }))} placeholder="+234..." /></AField>
        </div>
        <div className="mt-3 max-w-xs"><AField label="Review time (days)"><input inputMode="numeric" className={inputCls} value={form.reviewDays} onChange={(e) => setForm((p) => ({ ...p, reviewDays: e.target.value }))} placeholder="e.g. 7" /></AField></div>
        <p className="mt-2 text-[10px] text-white/35">Shown to creators on the confirmation screen and in the received email. Leave blank to omit.</p>
      </Panel>

      <Panel title="Footer and social links">
        <div className="grid gap-4 lg:grid-cols-2">
          <JsonField label="Footer links" rows={10} value={form.footerLinks} onChange={(value) => setForm((p) => ({ ...p, footerLinks: value }))} hint='Object or array. Example: { "Submit work": "/distribution/submit" }.' />
          <JsonField label="Social links" rows={10} value={form.socialLinks} onChange={(value) => setForm((p) => ({ ...p, socialLinks: value }))} hint='Example: { "Instagram": "https://instagram.com/..." }.' />
        </div>
      </Panel>

      <Panel title="Email templates">
        <p className="-mt-1 mb-3 text-xs leading-relaxed text-white/45">
          Optional overrides keyed by <span className="font-mono text-white/60">{TEMPLATE_KEYS.join(', ')}</span>. Each entry needs a <span className="font-mono text-white/60">subject</span> and <span className="font-mono text-white/60">body</span>. Tokens: <span className="font-mono text-white/60">{'{{name}}, {{reference_code}}, {{title}}, {{work_type}}, {{status}}, {{meeting_time}}, {{review_days}}, {{review_suffix}}, {{contact_email}}, {{contact_phone}}'}</span>.
        </p>
        <JsonField label="Templates" rows={20} value={form.emailTemplates} onChange={(value) => setForm((p) => ({ ...p, emailTemplates: value }))} hint='Leave an entry out to use the built-in default.' />
      </Panel>

      <p className="text-xs text-white/35">Last updated: {q.data?.updatedAt ? fmtDate(q.data.updatedAt) : '-'}</p>
    </div>
  );
}
