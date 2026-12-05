// /admin/talent-management — dashboard. API: GET /overview
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { adminTalentApi } from '../../../api/adminTalent';
import { formatKobo } from '../../../utils/talentMoney';
import { Panel, Stat, Badge, Empty, mono, fmtDate, statusTone } from './talentKit';

const COUNTS = [
  ['talent', 'Roster'], ['activeTalent', 'Active talent'], ['categories', 'Categories'],
  ['pendingApplications', 'Applications to review'], ['openHireRequests', 'Open hire requests'],
  ['outstandingInvoices', 'Outstanding invoices'], ['bookings', 'Bookings'], ['shortlists', 'Shortlists'],
];
const MONEY = [
  ['invoiceTotalKobo', 'Total invoiced'], ['paidInvoiceKobo', 'Collected'],
  ['outstandingInvoiceKobo', 'Outstanding'], ['bookingCommissionKobo', 'Booking commission'],
];

function Breakdown({ title, data }) {
  const rows = Object.entries(data || {});
  return (
    <Panel title={title}>
      {rows.length === 0 ? <Empty>No records yet.</Empty> : (
        <ul className="space-y-2">
          {rows.map(([status, n]) => (
            <li key={status} className="flex items-center justify-between text-sm">
              <Badge tone={statusTone(status)}>{status.replaceAll('_', ' ')}</Badge>
              <span className="font-mono text-white/70">{n}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export default function TalentOverview() {
  const q = useLoad(() => adminTalentApi.overview(), []);
  const o = q.data;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Talent management" title="Overview"
        desc="Roster, applications, hire requests and billing at a glance." />

      {q.error && <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-300">{q.error}</p>}
      {q.loading && !o && <p className="text-sm text-white/40">Loading…</p>}

      {o && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {COUNTS.map(([k, label]) => <Stat key={k} label={label} value={o.counts?.[k]} />)}
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {MONEY.map(([k, label]) => <Stat key={k} label={label} value={formatKobo(o.totalsKobo?.[k])} />)}
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Breakdown title="Applications" data={o.statusBreakdown?.applications} />
            <Breakdown title="Hire requests" data={o.statusBreakdown?.hireRequests} />
            <Breakdown title="Invoices" data={o.statusBreakdown?.invoices} />
            <Breakdown title="Bookings" data={o.statusBreakdown?.bookings} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Recent applications">
              {(o.recent?.applications || []).length === 0 ? <Empty>No applications yet.</Empty> : (
                <ul className="divide-y divide-white/[0.06]">
                  {o.recent.applications.map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <span className="min-w-0 truncate text-white">{a.fullName}<span className="ml-2 text-white/40">{a.category}</span></span>
                      <span className="flex shrink-0 items-center gap-2">
                        <Badge tone={statusTone(a.status)}>{a.status}</Badge>
                        <span className={`${mono} text-white/30`}>{fmtDate(a.createdAt)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel title="Recent hire requests">
              {(o.recent?.hireRequests || []).length === 0 ? <Empty>No hire requests yet.</Empty> : (
                <ul className="divide-y divide-white/[0.06]">
                  {o.recent.hireRequests.map((h) => (
                    <li key={h.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <span className="min-w-0 truncate text-white">{h.title || h.ref}<span className="ml-2 text-white/40">{h.clientEmail}</span></span>
                      <Badge tone={statusTone(h.status)}>{h.status.replaceAll('_', ' ')}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          {o.commission && (
            <p className="text-xs text-white/40">
              Commission in effect: {o.commission.domesticPct}% domestic, {o.commission.retainerPct}% retainer,
              {' '}{o.commission.processingFeePct}% processing fee ({o.commission.currency}).
            </p>
          )}
        </>
      )}
    </div>
  );
}