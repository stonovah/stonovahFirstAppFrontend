import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { Toggle } from '../ui2';
import { useLoad } from '../adminBits';
import { adminDistributionApi as A } from '../../../api/adminDistribution';
import { Panel, Button, Empty, AField, inputCls, useAction, fmtDate } from '../talent/talentKit';
import { confirmDialog } from '../../../components/ConfirmDialog';
import { DAYS, DAY_LABELS, fmtDay, fmtTime, groupSlots } from './distributionAdminBits';

const blankBlock = { start: '', end: '', reason: '' };

export default function DistributionAvailability() {
  const q = useLoad(() => A.availability.get(), []);
  const blockedQ = useLoad(() => A.blockedDates.list(), []);
  const { isBusy, run } = useAction();
  const [form, setForm] = useState(null);
  const [block, setBlock] = useState({ ...blankBlock });

  useEffect(() => {
    if (!q.data) return;
    setForm({
      timezone: q.data.timezone || 'Africa/Lagos',
      slotMinutes: String(q.data.slotMinutes ?? 30),
      workingHours: q.data.workingHours || {},
    });
  }, [q.data?.updatedAt]);

  if (q.error) return <div className="space-y-6"><PageHeader eyebrow="Distribution" title="Availability" /><p className="text-sm text-red-300">{q.error}</p></div>;
  if (!form) return <div className="space-y-6"><PageHeader eyebrow="Distribution" title="Availability" /><p className="text-sm text-white/40">Loading...</p></div>;

  const setDay = (day, key, value) => setForm((prev) => ({
    ...prev,
    workingHours: { ...prev.workingHours, [day]: { ...(prev.workingHours[day] || { enabled: false, start: '09:00', end: '17:00' }), [key]: value } },
  }));

  const save = () => {
    const slotMinutes = Number(form.slotMinutes);
    if (!Number.isInteger(slotMinutes) || slotMinutes < 15 || slotMinutes > 240) return toast.error('Slot length must be between 15 and 240 minutes.');
    for (const day of DAYS) {
      const hours = form.workingHours[day] || {};
      if (hours.enabled && (!hours.start || !hours.end || hours.start >= hours.end)) return toast.error(`${DAY_LABELS[day]} needs a valid start and end time.`);
    }
    run('save', () => A.availability.save({ timezone: form.timezone.trim(), slotMinutes, workingHours: form.workingHours }), 'Availability saved', q.reload);
  };

  const addBlock = () => {
    if (!block.start) return toast.error('Choose a start date.');
    if (block.end && block.end < block.start) return toast.error('The end date must be on or after the start date.');
    const endAt = block.end && block.end !== block.start ? block.end : `${block.start}T23:59:59.999Z`;
    run('block', () => A.blockedDates.create({ startAt: block.start, endAt, reason: block.reason.trim() || null }), 'Blocked date added', async () => { setBlock({ ...blankBlock }); await blockedQ.reload(); });
  };

  const removeBlock = async (entry) => {
    if (!(await confirmDialog({ title: 'Remove this blocked period?', message: 'Slots inside it become bookable again if the working hours allow them.', confirmLabel: 'Remove' }))) return;
    run('block-delete', () => A.blockedDates.remove(entry.id), 'Blocked date removed', blockedQ.reload);
  };

  const preview = groupSlots(q.data?.slots || []).slice(0, 8);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Distribution" title="Availability" desc="Working hours, meeting length and dates when no meetings can be booked. Times are calculated in the configured timezone.">
        <Button busy={isBusy('save')} onClick={save}>Save availability</Button>
      </PageHeader>

      <Panel title="Working hours">
        <div className="grid gap-3 sm:grid-cols-2">
          <AField label="Timezone"><input className={inputCls} value={form.timezone} onChange={(e) => setForm((p) => ({ ...p, timezone: e.target.value }))} placeholder="Africa/Lagos" /></AField>
          <AField label="Slot length (minutes)"><input inputMode="numeric" className={inputCls} value={form.slotMinutes} onChange={(e) => setForm((p) => ({ ...p, slotMinutes: e.target.value }))} /></AField>
        </div>
        <ul className="mt-4 divide-y divide-white/[0.06]">
          {DAYS.map((day) => {
            const hours = form.workingHours[day] || { enabled: false, start: '09:00', end: '17:00' };
            return (
              <li key={day} className="flex flex-wrap items-center gap-3 py-2.5">
                <span className="w-24 text-sm font-bold text-white">{DAY_LABELS[day]}</span>
                <Toggle label={`${DAY_LABELS[day]} enabled`} on={!!hours.enabled} onChange={(on) => setDay(day, 'enabled', on)} />
                <input type="time" className={`${inputCls} max-w-[9rem]`} value={hours.start} disabled={!hours.enabled} onChange={(e) => setDay(day, 'start', e.target.value)} aria-label={`${DAY_LABELS[day]} start`} />
                <span className="text-xs text-white/40">to</span>
                <input type="time" className={`${inputCls} max-w-[9rem]`} value={hours.end} disabled={!hours.enabled} onChange={(e) => setDay(day, 'end', e.target.value)} aria-label={`${DAY_LABELS[day]} end`} />
              </li>
            );
          })}
        </ul>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title={`Upcoming bookable slots (${preview.reduce((sum, group) => sum + group.items.length, 0)})`}>
          {preview.length === 0 ? <Empty>No bookable slots in the next three weeks.</Empty> : (
            <div className="space-y-3">
              {preview.map((group) => (
                <div key={group.date}>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-white/40">{fmtDay(group.date)}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {group.items.map((slot) => <span key={slot.start} className="rounded border border-white/10 bg-black/30 px-2 py-1 text-xs text-white/65">{fmtTime(slot.start, q.data?.timezone)}</span>)}
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="mt-4 text-[10px] text-white/35">Times shown in {q.data?.timezone}. The public form only offers future slots outside blocked dates and existing meetings.</p>
        </Panel>

        <Panel title="Blocked dates">
          <div className="grid gap-2 sm:grid-cols-2">
            <AField label="From date"><input type="date" className={inputCls} value={block.start} onChange={(e) => setBlock((p) => ({ ...p, start: e.target.value }))} /></AField>
            <AField label="To date (optional)"><input type="date" className={inputCls} value={block.end} onChange={(e) => setBlock((p) => ({ ...p, end: e.target.value }))} /></AField>
          </div>
          <div className="mt-2"><AField label="Reason (optional)"><input className={inputCls} value={block.reason} onChange={(e) => setBlock((p) => ({ ...p, reason: e.target.value }))} placeholder="e.g. Team offsite" /></AField></div>
          <div className="mt-3"><Button busy={isBusy('block')} onClick={addBlock}>Add blocked date</Button></div>

          <div className="mt-5">
            {(blockedQ.data || []).length === 0 ? <Empty>No blocked dates.</Empty> : (
              <ul className="divide-y divide-white/[0.06]">
                {(blockedQ.data || []).map((entry) => (
                  <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="text-sm font-bold text-white">{fmtDate(entry.startAt)} - {fmtDate(entry.endAt)}</p>
                      <p className="text-xs text-white/45">{entry.reason || 'No reason given'}</p>
                    </div>
                    <Button variant="danger" busy={isBusy('block-delete')} onClick={() => removeBlock(entry)}>Remove</Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}
