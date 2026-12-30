import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { academyApi } from '../../../api/academy';
import { Panel, Button, Badge, AField, inputCls, useAction } from '../talent/talentKit';
import { Select } from '../ui2';

const POLICY_LABELS = {
  reminderTimings: 'Reminder timings',
  rescheduleCancellationRefund: 'Reschedule / cancellation / refund',
  liveClassRecordingRetention: 'Live-class recording retention',
  liveClassCapacity: 'Live-class capacity',
  nonVideoResourceDelivery: 'Non-video resource delivery',
};

export default function AcademySettings() {
  const q = useLoad(() => academyApi.admin.settings.get(), []);
  const { isBusy, run } = useAction();
  const [form, setForm] = useState(null);

  useEffect(() => {
    if (!q.data) return;
    setForm({
      reminderOffsets: (q.data.reminderOffsetsMinutes || []).join(', '),
      defaultMaxParticipants: q.data.defaultMaxParticipants ?? '',
      defaultResourceViewOnly: q.data.defaultResourceViewOnly === null || q.data.defaultResourceViewOnly === undefined ? '' : String(q.data.defaultResourceViewOnly),
      certificateTemplate: q.data.certificateTemplate ? JSON.stringify(q.data.certificateTemplate, null, 2) : '',
    });
  }, [q.data?.reminderOffsetsMinutes, q.data?.defaultMaxParticipants, q.data?.defaultResourceViewOnly]);

  if (q.error) return <div className="space-y-6"><PageHeader eyebrow="Academy" title="Settings" /><p className="text-sm text-red-300">{q.error}</p></div>;
  if (!form) return <div className="space-y-6"><PageHeader eyebrow="Academy" title="Settings" /><p className="text-sm text-white/40">Loading...</p></div>;

  const save = () => {
    const offsets = form.reminderOffsets.split(',').map((value) => value.trim()).filter(Boolean).map(Number);
    if (offsets.some((value) => !Number.isInteger(value) || value < 0)) return toast.error('Reminder offsets must be whole, non-negative minutes.');
    let certificateTemplate = null;
    if (form.certificateTemplate.trim()) {
      try {
        certificateTemplate = JSON.parse(form.certificateTemplate);
      } catch {
        return toast.error('Certificate template must be valid JSON.');
      }
    }
    const body = {
      reminderOffsetsMinutes: offsets,
      defaultMaxParticipants: form.defaultMaxParticipants === '' ? null : Number(form.defaultMaxParticipants),
      defaultResourceViewOnly: form.defaultResourceViewOnly === '' ? null : form.defaultResourceViewOnly === 'true',
      certificateTemplate,
    };
    run('save', () => academyApi.admin.settings.update(body), 'Settings saved', q.reload);
  };

  const policies = q.data?.unresolvedPolicies || {};

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Academy" title="Settings" desc="Defaults for reminders, capacity, resources and certificates.">
        <Button busy={isBusy('save')} onClick={save}>Save settings</Button>
      </PageHeader>

      <Panel title="Live class reminders">
        <AField label="Reminder offsets (minutes before start, comma separated)">
          <input className={inputCls} value={form.reminderOffsets} onChange={(e) => setForm((prev) => ({ ...prev, reminderOffsets: e.target.value }))} placeholder="e.g. 1440, 60" />
        </AField>
        <p className="mt-1 text-[11px] text-white/35">Leave empty to keep reminder timings undecided. The scheduled reminder job will not send anything until offsets are configured.</p>
      </Panel>

      <Panel title="Live class capacity">
        <div className="max-w-xs">
          <AField label="Default maximum participants (blank = unset)">
            <input inputMode="numeric" className={inputCls} value={form.defaultMaxParticipants} onChange={(e) => setForm((prev) => ({ ...prev, defaultMaxParticipants: e.target.value }))} placeholder="Unset" />
          </AField>
        </div>
        <p className="mt-1 text-[11px] text-white/35">Used when an individual live class has no seat limit. Leave blank if no decision has been made; bookings are then accepted without a cap.</p>
      </Panel>

      <Panel title="Course resources">
        <div className="max-w-xs">
          <AField label="Default delivery for non-video resources">
            <Select
              value={form.defaultResourceViewOnly}
              onChange={(value) => setForm((prev) => ({ ...prev, defaultResourceViewOnly: value }))}
              options={[
                { value: '', label: 'Unset (business decision pending)' },
                { value: 'false', label: 'Downloadable' },
                { value: 'true', label: 'View only' },
              ]}
            />
          </AField>
        </div>
      </Panel>

      <Panel title="Certificate template">
        <AField label="Template (JSON, optional)">
          <textarea rows={10} className={`${inputCls} font-mono text-xs`} value={form.certificateTemplate} onChange={(e) => setForm((prev) => ({ ...prev, certificateTemplate: e.target.value }))} placeholder="{ }" />
        </AField>
        <p className="mt-1 text-[11px] text-white/35">Optional overrides for the generated PDF. Leave empty to use the built-in certificate layout.</p>
      </Panel>

      <Panel title="Unresolved policies">
        <p className="-mt-1 mb-3 text-xs text-white/45">These decisions are not configured. The platform keeps the related fields unset rather than inventing a policy.</p>
        <ul className="space-y-2">
          {Object.entries(POLICY_LABELS).map(([key, label]) => (
            <li key={key} className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] px-3 py-2 text-sm">
              <span className="text-white/70">{label}</span>
              {policies[key] ? <Badge tone="amber">Pending decision</Badge> : <Badge tone="green">Configured</Badge>}
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
