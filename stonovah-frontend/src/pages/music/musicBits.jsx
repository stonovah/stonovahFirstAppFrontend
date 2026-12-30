import { Link } from 'react-router-dom';
import { formatKobo } from '../../utils/talentMoney';

export const asArray = (v) => (Array.isArray(v) ? v : []);
export const asStrings = (v) =>
  asArray(v)
    .map((item) => (typeof item === 'string' ? item : item?.text ?? item?.label ?? item?.name ?? item?.title ?? ''))
    .filter(Boolean);
export const asLinks = (v) => {
  const rows = Array.isArray(v)
    ? v
    : v && typeof v === 'object'
      ? Object.entries(v).map(([label, value]) =>
          typeof value === 'string' ? { label, href: value } : { label: value?.label ?? label, href: value?.href ?? value?.url },
        )
      : [];
  return rows
    .map((item) =>
      typeof item === 'string'
        ? { label: item, href: item }
        : { label: item?.label ?? item?.name ?? item?.title ?? '', href: item?.href ?? item?.url ?? item?.to ?? '' },
    )
    .filter((item) => item.label && item.href);
};
export const money = (v) => (v === null || v === undefined || v === '' ? null : formatKobo(v));

export function SmartLink({ href, className, children }) {
  if (!href) return null;
  if (href.startsWith('/')) return <Link to={href} className={className}>{children}</Link>;
  return <a href={href} className={className} target="_blank" rel="noreferrer">{children}</a>;
}

export const when = (iso) => (iso ? new Date(iso).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' }) : '-');

export const pretty = (s = '') => String(s).replaceAll('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());

export function MediaPlayer({ work }) {
  if (!work?.mediaUrl) return null;
  if (work.mediaType === 'VIDEO') {
    return <video src={work.mediaUrl} controls preload="metadata" className="w-full rounded-lg border border-white/10" />;
  }
  return <audio src={work.mediaUrl} controls preload="metadata" className="w-full" />;
}

export function Chip({ children }) {
  return <span className="rounded border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white/60">{children}</span>;
}
