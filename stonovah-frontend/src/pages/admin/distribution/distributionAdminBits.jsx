// Shared constants and small helpers for the Distribution admin screens.
import { pretty } from '../talent/talentKit';

export const STATUSES = ['NEW', 'IN_REVIEW', 'MEETING_SCHEDULED', 'MET', 'ACCEPTED', 'DISTRIBUTING', 'DECLINED', 'CLOSED'];
export const MEETING_STATUSES = ['SCHEDULED', 'COMPLETED', 'CANCELLED'];
export const KINDS = ['DEMO', 'SCRIPT', 'ARTWORK', 'COVER', 'DOCUMENT', 'AUDIO', 'VIDEO', 'IMAGE', 'OTHER'];
export const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
export const DAY_LABELS = { SUN: 'Sunday', MON: 'Monday', TUE: 'Tuesday', WED: 'Wednesday', THU: 'Thursday', FRI: 'Friday', SAT: 'Saturday' };

export const statusTone = (s) =>
  ({ ACCEPTED: 'green', DISTRIBUTING: 'green', MET: 'green', NEW: 'amber', IN_REVIEW: 'amber', MEETING_SCHEDULED: 'amber', DECLINED: 'red', CLOSED: 'grey', SCHEDULED: 'amber', COMPLETED: 'green', CANCELLED: 'red' }[s] || 'grey');

export const statusOptions = [{ value: '', label: 'All statuses' }, ...STATUSES.map((s) => ({ value: s, label: pretty(s) }))];
export const meetingStatusOptions = [{ value: '', label: 'All meeting states' }, ...MEETING_STATUSES.map((s) => ({ value: s, label: pretty(s) }))];

export const fmtDateTime = (iso) => (iso ? new Date(iso).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' }) : '-');
export const fmtDay = (date) => (date ? new Date(`${date}T12:00:00Z`).toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' }) : '-');
export const fmtTime = (iso, timeZone) =>
  iso ? new Date(iso).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit', timeZone }) : '-';

export const toLines = (value) => (Array.isArray(value) ? value.join('\n') : '');
export const fromLines = (value) => String(value || '').split(/[\n,]/).map((x) => x.trim()).filter(Boolean);

export const dateInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const isoFromInput = (value) => (value ? new Date(value).toISOString() : '');

export function moved(rows, index, delta) {
  const next = [...rows];
  const target = index + delta;
  if (target < 0 || target >= next.length) return rows;
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export const reorderItems = (rows) => rows.map((row, i) => ({ id: row.id, sortOrder: (i + 1) * 10 }));

export const groupSlots = (slots = []) => {
  const map = new Map();
  for (const slot of slots) {
    if (!map.has(slot.date)) map.set(slot.date, []);
    map.get(slot.date).push(slot);
  }
  return [...map.entries()].map(([date, items]) => ({ date, items }));
};
