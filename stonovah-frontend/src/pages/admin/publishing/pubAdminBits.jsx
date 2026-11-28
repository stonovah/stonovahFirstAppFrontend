import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pill, Card } from '../ui';
import { useAuth } from '../../../context/AuthContext';
import { adminPublishingApi as A } from '../../../api/adminPublishing';
import { humanize } from '../adminBits';
import { labelOf } from './pubLive';
import { mono, tag } from './pubAdmin';

export const Tag = ({ map, value }) => { const t = tag(map, value); return <Pill tone={t.tone}>{t.label}</Pill>; };

export function Stat({ label, value, sub, to }) {
  const body = (
    <Card className={`p-5 ${to ? 'transition-colors hover:border-white/25' : ''}`}>
      <p className={`${mono} text-[9px] text-white/40`}>{label}</p>
      <p className="mt-2 text-3xl font-black">{value}</p>
      {sub && <p className="mt-1 text-[11px] leading-relaxed text-white/45">{sub}</p>}
    </Card>
  );
  return to ? <Link to={to}>{body}</Link> : body;
}

export const QpTabs = ({ active }) => (
  <div className="flex gap-2">
    {[['quotes', 'Quotes', '/admin/publishing/quotes'], ['projects', 'Projects', '/admin/publishing/projects']].map(([k, l, to]) => (
      <Link key={k} to={to} className={`rounded-md px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-wider ${active === k ? 'bg-[#e10613] text-white' : 'bg-white/[0.05] text-white/60 hover:text-white'}`}>{l}</Link>
    ))}
  </div>
);

// Only a Lead can read the staff list (GET /staff). Everyone else can still assign to themselves.
let staffCache = null;
export function useStaffOptions() {
  const { user } = useAuth();
  const [rows, setRows] = useState(staffCache);
  useEffect(() => {
    if (staffCache) return;
    A.staff().then((s) => { staffCache = s.filter((x) => x.isActive); setRows(staffCache); }).catch(() => setRows([]));
  }, []);
  const full = !!rows?.length;
  const list = full ? rows : user?.id ? [{ userId: user.id, email: `${user.email} (you)` }] : [];
  return { full, options: list.map((x) => ({ value: x.userId, label: x.email })) };
}

const MAP = { bookType: 'bookTypes', stage: 'manuscriptStages', finishedForm: 'finishedForms', tier: 'editingTiers', scope: 'designScopes', format: 'designFormats', selectedServices: 'incubationServices' };
const NAMES = {
  bookType: 'Type of book', expectedLength: 'Expected length', stage: 'Manuscript stage', genre: 'Genre', finishedForm: 'Finished form', printedCopies: 'Printed copies',
  selectedServices: 'Services requested', tier: 'Editing tier', turnaround: 'Turnaround', scope: 'Design scope', format: 'Format', authorDisplayName: 'Author name on cover',
  subtitle: 'Subtitle', trimSize: 'Trim size', pageCount: 'Page count', backCoverCopy: 'Back cover copy',
};
export function detailRows(details, intake) {
  return Object.entries(details || {}).filter(([, v]) => v !== '' && v != null && !(Array.isArray(v) && !v.length)).map(([k, v]) => {
    const list = intake?.[MAP[k]];
    return [NAMES[k] || humanize(k), Array.isArray(v) ? v.map((x) => labelOf(list, x)).join(', ') : list ? labelOf(list, v) : String(v)];
  });
}