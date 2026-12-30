import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiSearch } from 'react-icons/fi';
import { Card, PageHeader, Pill } from '../ui';
import { Select, inputCls } from '../ui2';
import { Bar } from '../ui';
import { useLoad, ErrorLine } from '../adminBits';
import { useDebounced } from '../adminLive';
import { adminPublishingApi as A } from '../../../api/adminPublishing';
import { mono, ngn, PROJECT_STAGE } from './pubAdmin';
import { Stat } from './pubAdminBits';

const ROUTE = { REQUEST: 'requests', QUOTE: 'quotes', PROJECT: 'projects', SELLER: 'sellers', BOOK: 'catalogue', ORDER: 'orders' };

export default function PubOverview() {
  const [days, setDays] = useState(30);
  const d = useLoad(() => A.overview(days), [days]);
  const [q, setQ] = useState('');
  const term = useDebounced(q.trim());
  const found = useLoad(() => (term.length >= 2 ? A.search(term) : Promise.resolve(null)), [term]);
  const o = d.data;
  const c = o?.cards;
  const chg = c?.requests.changePct;

  return (
    <>
      <PageHeader eyebrow="PUBLISHING DESK" title="Publishing overview" desc="Requests, quotes, projects, the ebook store and payouts at a glance.">
        <div className="w-44"><Select value={days} onChange={setDays} options={[{ value: 7, label: 'Last 7 days' }, { value: 30, label: 'Last 30 days' }, { value: 90, label: 'Last 90 days' }]} /></div>
      </PageHeader>

      <Card className="relative p-3">
        <FiSearch className="absolute left-6 top-1/2 -translate-y-1/2 text-white/40" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search requests, quotes, projects, sellers, books and orders…" className={`${inputCls} pl-9`} />
        {found.data && (
          <div className="mt-3 space-y-1">
            {found.data.results.length === 0 && <p className="p-3 text-xs text-white/45">Nothing found for “{found.data.query}”.</p>}
            {found.data.results.map((r) => (
              <Link key={`${r.type}${r.id}`} to={`/admin/publishing/${ROUTE[r.type]}/${r.id}`} className="flex items-center gap-3 rounded-lg px-3 py-2 text-xs hover:bg-white/5">
                <Pill>{r.type}</Pill><b className="min-w-0 flex-1 truncate">{r.title}</b><span className="truncate text-white/45">{r.subtitle}</span>{r.reference && <span className="font-mono text-white/35">{r.reference}</span>}<Pill tone="grey">{r.status}</Pill>
              </Link>
            ))}
          </div>
        )}
      </Card>
      <ErrorLine>{d.error || found.error}</ErrorLine>
      {!o && d.loading && <p className="font-mono text-xs font-bold">LOADING…</p>}

      {o && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Stat label="New requests" value={c.requests.open} to="/admin/publishing/requests" sub={`${c.requests.unassigned} unassigned · ${c.requests.inPeriod} in the last ${days} days${chg == null ? '' : ` (${chg > 0 ? '+' : ''}${chg}% vs the period before)`}`} />
            <Stat label="Quotes awaiting the client" value={c.quotes.awaiting} to="/admin/publishing/quotes" sub={`${ngn(c.quotes.awaitingKobo, true)} · ${c.quotes.accepted} accepted, ${c.quotes.expired} expired in the period`} />
            <Stat label="Active projects" value={c.projects.active} to="/admin/publishing/projects" sub={`${c.projects.onHold} on hold · ${c.projects.deliveredThisYear} delivered this year (${ngn(c.projects.contractKobo, true)})`} />
            <Stat label="Store sales" value={c.store.paidOrders} to="/admin/publishing/orders" sub={`${ngn(c.store.grossKobo, true)} gross · ${ngn(c.store.commissionKobo, true)} Stonovah · ${ngn(c.store.sellerShareKobo, true)} sellers`} />
            <Stat label="Active sellers" value={c.sellers.active} to="/admin/publishing/sellers" sub={`${c.sellers.pending} pending · ${c.sellers.suspended} suspended`} />
            <Stat label="Open payout statements" value={c.payouts.statements} to="/admin/publishing/payouts" sub={`${ngn(c.payouts.netKobo, true)} waiting to be paid`} />
          </div>

          <div className="grid gap-6 xl:grid-cols-3">
            <Card className="space-y-4 p-6 xl:col-span-2">
              <div className="flex items-center justify-between"><p className={`${mono} text-white/45`}>Open project pipeline</p><span className="text-xs text-white/45">{o.pipeline.total} project{o.pipeline.total === 1 ? '' : 's'}</span></div>
              {o.pipeline.stages.map((s) => (
                <div key={s.stage} className="space-y-1.5">
                  <div className="flex justify-between text-xs"><b>{PROJECT_STAGE[s.stage]}</b><span className="text-white/55">{s.count} · {s.sharePct}% · {ngn(s.contractKobo, true)}</span></div>
                  <Bar percent={s.sharePct} />
                </div>
              ))}
            </Card>
            <div className="space-y-6">
              <Card className="space-y-3 p-6">
                <p className={`${mono} text-white/45`}>Ebook catalogue</p>
                {[['Waiting for review', o.books.pendingReview, true], ['Live', o.books.live], ['Sent back for changes', o.books.needsChanges], ['Drafts', o.books.drafts]].map(([l, v, hot]) => (
                  <div key={l} className="flex justify-between text-sm"><span className="text-white/60">{l}</span><b className={hot && v > 0 ? 'text-red-400' : ''}>{v}</b></div>
                ))}
                <Link to="/admin/publishing/catalogue" className="block pt-1 text-[11px] font-bold uppercase tracking-wider text-red-400">Open catalogue →</Link>
              </Card>
              {o.topGenres.length > 0 && (
                <Card className="space-y-2 p-6">
                  <p className={`${mono} text-white/45`}>Top genres (live titles)</p>
                  {o.topGenres.map((g) => <div key={g.genre} className="flex justify-between text-sm"><span className="text-white/60">{g.genre}</span><b>{g.count}</b></div>)}
                </Card>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}