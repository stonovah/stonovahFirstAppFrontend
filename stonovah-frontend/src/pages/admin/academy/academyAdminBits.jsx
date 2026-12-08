export const statusTone = (status) =>
  ({
    PUBLISHED: 'green',
    ACTIVE: 'green',
    COMPLETED: 'green',
    PAID: 'green',
    LIVE: 'red',
    SCHEDULED: 'amber',
    DRAFT: 'grey',
    ARCHIVED: 'grey',
    CANCELLED: 'red',
    FAILED: 'red',
    PENDING: 'amber',
    REFUNDED: 'grey',
    EXPIRED: 'grey',
  })[status] || 'grey';

export const pretty = (value = '') =>
  String(value).replaceAll('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());

export const naira = (kobo) => `₦${((kobo || 0) / 100).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const toLocal = (iso) => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export const toIso = (local) => (local ? new Date(local).toISOString() : null);

export const decimalInput = (value) => (value === null || value === undefined ? '' : String(value));
