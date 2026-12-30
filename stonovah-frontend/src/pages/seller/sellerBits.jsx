import React from 'react';
import { Card, Pill, Eyebrow, mono } from '../../pages/admin/publishing/pubUi';

export const BOOK_STATUS = {
  DRAFT: { label: 'Draft', tone: 'grey' }, PENDING_REVIEW: { label: 'In review', tone: 'amber' }, NEEDS_CHANGES: { label: 'Needs changes', tone: 'red' },
  LIVE: { label: 'Live', tone: 'green' }, UNPUBLISHED: { label: 'Unpublished', tone: 'grey' }, REMOVED: { label: 'Removed', tone: 'red' },
};
export const KYC = {
  NOT_SUBMITTED: { label: 'Not submitted', tone: 'grey' }, PENDING: { label: 'Under review', tone: 'amber' },
  VERIFIED: { label: 'Verified', tone: 'green' }, REJECTED: { label: 'Rejected', tone: 'red' },
};
export const PAYOUT = {
  PENDING: { label: 'Waiting to be paid', tone: 'amber' }, PAID: { label: 'Paid', tone: 'green' },
  ON_HOLD: { label: 'On hold', tone: 'red' }, CANCELLED: { label: 'Cancelled', tone: 'grey' },
};

export function StatusPill({ map, value }) {
  const t = map[value] || { label: String(value ?? '—'), tone: 'grey' };
  return <Pill tone={t.tone}>{t.label}</Pill>;
}

export const PageTitle = ({ eyebrow, title, desc, children }) => (
  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
    <div className="space-y-2">
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h1 className="text-3xl font-black tracking-tight">{title}</h1>
      {desc && <p className="max-w-2xl text-sm leading-relaxed text-white/55">{desc}</p>}
    </div>
    {children && <div className="flex shrink-0 flex-wrap gap-2">{children}</div>}
  </div>
);

export const Stat = ({ label, value, sub }) => (
  <Card className="p-5">
    <p className={`${mono} text-white/40`}>{label}</p>
    <p className="mt-2 text-2xl font-black">{value}</p>
    {sub && <p className="mt-1 text-[11px] text-white/45">{sub}</p>}
  </Card>
);

export const Section = ({ title, desc, children }) => (
  <Card className="space-y-5 p-6">
    <div><h2 className="text-lg font-black">{title}</h2>{desc && <p className="mt-1 text-xs text-white/50">{desc}</p>}</div>
    {children}
  </Card>
);

// Commission is a fraction (0.05); the seller keeps the rest.
export const keepPct = (rate) => `${Math.round((1 - Number(rate)) * 10000) / 100}%`;