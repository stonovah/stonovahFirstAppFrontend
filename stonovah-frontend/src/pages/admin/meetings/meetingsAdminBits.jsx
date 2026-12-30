// Shared helpers for the independent Meetings admin section.
export const MEETING_STATUSES = ['SCHEDULED', 'ACTIVE', 'ENDED', 'CANCELLED'];

export const statusTone = (status) =>
  ({
    SCHEDULED: 'amber',
    ACTIVE: 'green',
    ENDED: 'grey',
    CANCELLED: 'red',
    WAITING: 'amber',
    INVITED: 'amber',
    JOINED: 'green',
    LEFT: 'grey',
    REMOVED: 'red',
    REJECTED: 'red',
    PENDING: 'amber',
    ACCEPTED: 'green',
    REVOKED: 'grey',
  })[status] || 'grey';

export const pretty = (value = '') =>
  String(value).replaceAll('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());

export const toLocal = (iso) => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export const toIso = (local) => (local ? new Date(local).toISOString() : null);

export const joinLink = (room) =>
  room?.code ? `${window.location.origin}/meet/${room.code}` : '';

export const copyText = async (text) => {
  if (!text) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};
