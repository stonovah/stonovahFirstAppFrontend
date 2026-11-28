import React from 'react';
import { Link } from 'react-router-dom';
import { FiCheckCircle, FiCircle } from 'react-icons/fi';
import { publishingSellerApi } from '../../api/publishingSeller';
import { usePubLoad, fmtKobo } from '../admin/publishing/pubLive';
import { Card, Loading, ErrorLine, LinkBtn, mono } from '../admin/publishing/pubUi';
import { PageTitle, Stat, keepPct } from './sellerBits';

function Checklist({ ob }) {
  const step = (k) => ob.steps.find((s) => s.key === k);
  const prof = step('profile');
  const done = prof?.state === 'DONE';
  const ch = prof?.checks || {};
  const kyc = done ? 'VERIFIED' : ch.kyc;
  const rev = step('review') || {};
  const items = [
    ['Add your legal name and bio', done || ch.profile, '/seller/profile'],
    ['Add your payout bank account', done || ch.payoutAccount, '/seller/profile'],
    [kyc === 'REJECTED' ? 'Your ID was rejected. Upload it again' : 'Upload your ID document', kyc === 'PENDING' || kyc === 'VERIFIED', '/seller/profile'],
    ['Accept the seller agreement', done || ch.termsNeedAcceptance === false, '/seller/terms'],
    ['Submit your first book for review', (rev.pending || 0) + (rev.live || 0) > 0, '/seller/books'],
  ];
  if (items.every(([, ok]) => ok)) return null;
  return (
    <Card className="p-6">
      <p className={`${mono} text-red-400`}>Get set up to sell</p>
      <ul className="mt-4 space-y-3">
        {items.map(([t, ok, to]) => (
          <li key={t} className="flex items-center gap-3 text-sm">
            {ok ? <FiCheckCircle className="shrink-0 text-emerald-400" /> : <FiCircle className="shrink-0 text-white/30" />}
            {ok ? <span className="text-white/45 line-through">{t}</span> : <Link to={to} className="font-semibold hover:text-red-400">{t} →</Link>}
          </li>
        ))}
      </ul>
    </Card>
  );
}

const DailyBars = ({ daily }) => {
  const max = Math.max(1, ...daily.map((d) => d.paidKobo));
  return (
    <div className="flex h-32 items-end gap-1">
      {daily.map((d) => <div key={d.date} title={`${d.date}: ${fmtKobo(d.paidKobo)} (${d.orders} sale${d.orders === 1 ? '' : 's'})`} className="flex-1 rounded-t bg-red-600/80" style={{ height: `${Math.max(3, (d.paidKobo / max) * 100)}%` }} />)}
    </div>
  );
};

export default function SellerDashboard() {
  const ov = usePubLoad(() => publishingSellerApi.overview(), []);
  const ob = usePubLoad(() => publishingSellerApi.onboarding(), []);
  const sales = usePubLoad(() => publishingSellerApi.salesSummary({ status: 'PAID', from: new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10) }), []);
  const o = ov.data;

  return (
    <>
      <PageTitle eyebrow="Seller dashboard" title={o ? `Welcome, ${o.seller.name || 'author'}` : 'Dashboard'} desc="Your sales, what you are owed and where your books stand.">
        <LinkBtn to="/seller/books">My books</LinkBtn>
      </PageTitle>
      <ErrorLine>{ov.error}</ErrorLine>
      {!o && ov.loading && <Loading />}
      {ob.data && <Checklist ob={ob.data} />}
      {o && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Owed to you" value={fmtKobo(o.sales.netKobo)} sub={`${o.sales.orderCount} sale${o.sales.orderCount === 1 ? '' : 's'} not yet in a statement${o.sales.clawbackKobo ? ` · ${fmtKobo(o.sales.clawbackKobo)} refund deduction` : ''}`} />
            <Stat label="In pending statements" value={fmtKobo(o.payouts.pendingKobo)} sub={`${o.payouts.pendingCount} statement${o.payouts.pendingCount === 1 ? '' : 's'} waiting to be paid`} />
            <Stat label="Paid to you" value={fmtKobo(o.payouts.paidKobo)} sub={`${o.payouts.paidCount} statement${o.payouts.paidCount === 1 ? '' : 's'}`} />
            <Stat label="You keep" value={keepPct(o.seller.commissionRate)} sub={o.seller.isCommissionOverride ? 'Your own rate' : 'Standard rate'} />
          </div>
          <p className="text-xs text-white/45">Statements are created by the Publishing team once your balance reaches {fmtKobo(o.minPayoutKobo)}. They are settled in batches and you are notified at each step.</p>
        </>
      )}
      {sales.data?.daily?.length > 0 && (
        <Card className="p-6">
          <p className={`${mono} text-white/45`}>Your earnings, last 30 days</p>
          <div className="mt-4"><DailyBars daily={sales.data.daily} /></div>
        </Card>
      )}
    </>
  );
}