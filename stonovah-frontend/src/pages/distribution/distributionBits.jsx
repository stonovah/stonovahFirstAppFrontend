import { Link } from 'react-router-dom';

export const asArray = (value) => (Array.isArray(value) ? value : []);

export function SmartLink({ href, className, children }) {
  if (!href) return null;
  if (href.startsWith('/')) return <Link to={href} className={className}>{children}</Link>;
  return <a href={href} className={className} target="_blank" rel="noreferrer">{children}</a>;
}

export const asLinks = (value) => {
  const rows = Array.isArray(value)
    ? value
    : value && typeof value === 'object'
      ? Object.entries(value).map(([label, v]) => (typeof v === 'string' ? { label, href: v } : { label: v?.label ?? label, href: v?.href ?? v?.url }))
      : [];
  return rows
    .map((item) => (typeof item === 'string'
      ? { label: item, href: item }
      : { label: item?.label ?? item?.name ?? item?.title ?? '', href: item?.href ?? item?.url ?? item?.to ?? '' }))
    .filter((item) => item.label && item.href);
};

export const fmtDay = (date) =>
  date ? new Date(`${date}T12:00:00Z`).toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long' }) : '-';

export const fmtTime = (iso, timeZone) =>
  iso ? new Date(iso).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit', timeZone }) : '-';

export const SIZE_MAX_MB = 20;

export const sizeLabel = (bytes) => {
  if (!bytes && bytes !== 0) return '';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

export const isEmail = (value) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(value || '').trim());
