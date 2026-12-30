import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  FiActivity, FiAward, FiBookmark, FiBookOpen, FiCalendar, FiCreditCard, FiFileText, FiMenu, FiPlayCircle, FiRefreshCw, FiVideo,
} from 'react-icons/fi';
import { MobileDrawer } from '../../components/Sidebar/Sidebar';
import { talentApi } from '../../api/talent';
import { formatKobo } from '../../utils/talentMoney';
import { usePubLoad, fmtDate } from '../admin/publishing/pubLive';
import { Btn, Card, ErrorLine, Eyebrow, Heading, LinkBtn, Loading, Pill, mono } from '../admin/publishing/pubUi';
import { EmptyState } from './pubBits';
import CustomerLibrary from './CustomerLibrary';
import LearnerDashboard from '../academy/LearnerDashboard';
import LearnerLiveClasses from '../academy/LearnerLiveClasses';
import LearnerCertificates from '../academy/LearnerCertificates';

const PAGE_SIZE = 12;

const TABS = [
  { key: 'library', label: 'My Library', icon: FiBookOpen, countKey: 'library' },
  { key: 'learning', label: 'My Learning', icon: FiPlayCircle },
  { key: 'live', label: 'Live Classes', icon: FiVideo },
  { key: 'certificates', label: 'My Certificates', icon: FiAward },
  { key: 'shortlists', label: 'My Shortlisted Talents', icon: FiBookmark, countKey: 'shortlists' },
  { key: 'hire-requests', label: 'My Hire Requests', icon: FiFileText, countKey: 'hireRequests' },
  { key: 'bookings', label: 'My Bookings', icon: FiCalendar, countKey: 'bookings' },
  { key: 'invoices', label: 'My Invoices', icon: FiCreditCard, countKey: 'invoices' },
  { key: 'activity', label: 'My Activity', icon: FiActivity },
];

const ACTIVITY_META = {
  SHORTLIST: { label: 'Shortlist', icon: FiBookmark },
  HIRE_REQUEST: { label: 'Hire request', icon: FiFileText },
  BOOKING: { label: 'Booking', icon: FiCalendar },
  INVOICE: { label: 'Invoice', icon: FiCreditCard },
  LIBRARY_PURCHASE: { label: 'Library purchase', icon: FiBookOpen },
};

const money = (value, currency = 'NGN') => formatKobo(value, { currency });
const dateTime = (value) => (value ? fmtDate(value, true) : '—');
const titleOf = (value) => String(value || '').replaceAll('_', ' ').toLowerCase().replace(/^./, (char) => char.toUpperCase()) || 'Unknown';

function statusTone(value) {
  const status = String(value || '').toUpperCase();
  if (['ACTIVE', 'CONFIRMED', 'COMPLETED', 'PAID', 'APPROVED'].includes(status)) return 'green';
  if (['OVERDUE', 'DECLINED', 'CANCELLED', 'REVOKED', 'REFUNDED', 'EXPIRED', 'FAILED'].includes(status)) return 'red';
  if (['REQUESTED', 'PENDING', 'DRAFT', 'SENT', 'IN_REVIEW', 'INVOICED', 'AVAILABILITY_CONFIRMED'].includes(status)) return 'amber';
  return 'grey';
}

function StatusPill({ status }) {
  return <Pill tone={statusTone(status)}>{titleOf(status)}</Pill>;
}

function Info({ label, value }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] px-3 py-2">
      <p className={`${mono} text-white/30`}>{label}</p>
      <p className="mt-1 text-sm font-bold text-white/85">{value}</p>
    </div>
  );
}

function TalentInline({ talent, meta }) {
  const photo = talent?.media?.find((item) => item.kind === 'PHOTO')?.url;
  const name = talent?.stageName || talent?.name || 'Talent';
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-xl border border-white/[0.08] bg-black/40 text-sm font-black text-white/50">
        {photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : name.slice(0, 1)}
      </span>
      <span className="min-w-0">
        {talent?.slug ? (
          <Link to={`/talent/profile/${talent.slug}`} className="block truncate text-sm font-bold text-white hover:text-red-300">{name}</Link>
        ) : (
          <span className="block truncate text-sm font-bold text-white">{name}</span>
        )}
        {meta && <span className="mt-0.5 block truncate text-xs text-white/40">{meta}</span>}
      </span>
    </div>
  );
}

function Pager({ meta, onPage }) {
  if (!meta || meta.pages <= 1) return null;
  return (
    <nav className="flex flex-wrap items-center justify-center gap-3 pt-2" aria-label="Pagination">
      <Btn type="button" variant="soft" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>Previous</Btn>
      <span className="text-xs text-white/45">Page {meta.page} of {meta.pages} · {meta.total} total</span>
      <Btn type="button" variant="soft" disabled={meta.page >= meta.pages} onClick={() => onPage(meta.page + 1)}>Next</Btn>
    </nav>
  );
}

function TabHeader({ title, description, onRefresh, loading, children }) {
  return (
    <div className="flex flex-col gap-4 border-b border-white/[0.07] pb-5 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <h2 className="text-2xl font-black tracking-tight">{title}</h2>
        {description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/50">{description}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {children}
        {onRefresh && (
          <Btn type="button" variant="soft" onClick={onRefresh} disabled={loading}>
            <FiRefreshCw className={loading ? 'animate-spin' : ''} /> {loading ? 'Refreshing' : 'Refresh'}
          </Btn>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, hint }) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={`${mono} text-white/35`}>{label}</p>
          <p className="mt-2 text-2xl font-black tracking-tight">{value ?? '—'}</p>
          {hint && <p className="mt-1 text-[11px] text-white/35">{hint}</p>}
        </div>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-red-500/20 bg-red-500/10 text-red-300"><Icon /></span>
      </div>
    </Card>
  );
}

function ShortlistCard({ row }) {
  const items = Array.isArray(row.items) ? row.items : [];
  return (
    <Card className="flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-lg font-black">{row.name || 'Shortlist'}</p>
          <p className={`${mono} mt-1 text-white/30`}>Updated {dateTime(row.updatedAt || row.createdAt)}</p>
        </div>
        <StatusPill status={row.status || 'ACTIVE'} />
      </div>
      <div className="mt-4 space-y-3">
        {items.slice(0, 3).map((item, index) => (
          <TalentInline
            key={item.talentId || item.id || index}
            talent={item.talent}
            meta={[item.role, item.days ? `${item.days} day${Number(item.days) === 1 ? '' : 's'}` : '', item.sessions ? `${item.sessions} session${Number(item.sessions) === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ')}
          />
        ))}
        {items.length === 0 && <p className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-3 text-xs text-white/45">No talent added yet.</p>}
        {items.length > 3 && <p className="text-xs text-white/40">+{items.length - 3} more talent in this shortlist</p>}
      </div>
      <div className="mt-auto flex items-center justify-between gap-3 border-t border-white/[0.06] pt-4 text-xs text-white/40">
        <span>{items.length} talent</span>
        <Link to="/talent/browse" className="font-bold text-red-400 hover:text-red-300">Browse talent</Link>
      </div>
    </Card>
  );
}

function HireRequestCard({ row }) {
  const dates = Array.isArray(row.dates) ? row.dates : [];
  const items = Array.isArray(row.items) ? row.items : [];
  return (
    <Card className="flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`${mono} text-white/35`}>{row.ref}</p>
          <p className="mt-1 truncate text-lg font-black">{row.title || 'Talent hire request'}</p>
        </div>
        <StatusPill status={row.status} />
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <Info label="Estimated total" value={money(row.totals?.totalKobo, row.currency)} />
        <Info label="Talent requested" value={`${items.length || (row.talentId ? 1 : 0)}`} />
      </div>
      {dates.length > 0 && (
        <div className="mt-3 space-y-1.5">
          {dates.slice(0, 3).map((range, index) => (
            <p key={`${range.startsAt}-${index}`} className="rounded-lg border border-white/[0.06] bg-black/20 px-3 py-2 text-xs text-white/60">
              {dateTime(range.startsAt)} <span className="text-white/25">to</span> {dateTime(range.endsAt)}
              {range.label && <span className="ml-2 text-white/35">{range.label}</span>}
            </p>
          ))}
        </div>
      )}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-4 text-[11px] text-white/35">
        <span>Created {dateTime(row.createdAt)}</span>
        <span>Updated {dateTime(row.updatedAt)}</span>
      </div>
    </Card>
  );
}

function BookingCard({ row }) {
  return (
    <Card className="flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`${mono} text-white/35`}>{row.reference}</p>
          <p className="mt-1 text-lg font-black">Booking</p>
        </div>
        <StatusPill status={row.status} />
      </div>
      <div className="mt-4">
        <TalentInline talent={row.talent} meta={row.talent?.category} />
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <Info label="Starts" value={dateTime(row.startsAt)} />
        <Info label="Ends" value={dateTime(row.endsAt)} />
        <Info label="Amount" value={money(row.amountKobo, row.currency)} />
        <Info label="Confirmed" value={row.confirmedAt ? dateTime(row.confirmedAt) : 'Not yet'} />
        <Info label="Invoice" value={row.invoice ? `${row.invoice.number} - ${titleOf(row.invoice.status)}` : 'Not linked'} />
        <Info
          label="Paid"
          value={row.invoice?.status === 'PAID'
            ? `${money(row.invoice.totalKobo, row.invoice.currency)} - ${titleOf(row.invoice.paymentMethod || 'PAID')}`
            : 'Not paid'}
        />
      </div>
    </Card>
  );
}

function InvoiceCard({ row }) {
  const lineItems = Array.isArray(row.lineItems) ? row.lineItems : [];
  return (
    <Card className="flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`${mono} text-white/35`}>{row.number}</p>
          <p className="mt-1 text-lg font-black">Invoice</p>
        </div>
        <StatusPill status={row.status} />
      </div>
      <div className="mt-4">
        <TalentInline talent={row.talent} meta={row.talent?.category || 'Talent invoice'} />
      </div>
      {lineItems.length > 0 && (
        <ul className="mt-4 divide-y divide-white/[0.06] rounded-xl border border-white/[0.06] bg-black/20 px-3">
          {lineItems.slice(0, 3).map((line, index) => (
            <li key={`${line.description}-${index}`} className="flex items-center justify-between gap-3 py-2 text-xs">
              <span className="min-w-0 truncate text-white/60">{line.description}</span>
              <span className="shrink-0 font-bold text-white/80">{money(line.amountKobo, row.currency)}</span>
            </li>
          ))}
          {lineItems.length > 3 && <li className="py-2 text-[11px] text-white/35">+{lineItems.length - 3} more line item{lineItems.length - 3 === 1 ? '' : 's'}</li>}
        </ul>
      )}
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <Info label="Total" value={money(row.totalKobo, row.currency)} />
        <Info label="Subtotal" value={money(row.subtotalKobo, row.currency)} />
        <Info label="Due" value={row.dueAt ? dateTime(row.dueAt) : 'Not set'} />
        <Info label="Paid" value={row.paidAt ? dateTime(row.paidAt) : 'Not paid'} />
        <Info label="Payment method" value={row.paymentMethod ? titleOf(row.paymentMethod) : 'Not paid'} />
        <Info label="Reference" value={row.paymentReference || '-'} />
      </div>
    </Card>
  );
}

function ActivityRow({ row }) {
  const meta = ACTIVITY_META[row.type] || { label: titleOf(row.type), icon: FiActivity };
  const Icon = meta.icon;
  return (
    <li className="flex gap-4 py-4">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-red-300"><Icon /></span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className={`${mono} text-white/35`}>{meta.label}</p>
          <StatusPill status={row.status} />
        </div>
        <p className="mt-1 truncate text-sm font-bold text-white">{row.label || row.id}</p>
        <p className="mt-1 text-[11px] text-white/35">{dateTime(row.occurredAt)}</p>
      </div>
      {row.amountKobo !== null && row.amountKobo !== undefined && (
        <p className="shrink-0 text-sm font-black text-white/85">{money(row.amountKobo, row.currency || 'NGN')}</p>
      )}
    </li>
  );
}

function ShortlistsTab() {
  const [page, setPage] = useState(1);
  const state = usePubLoad(() => talentApi.customer.shortlists({ page, limit: PAGE_SIZE }), [page]);
  const rows = state.data?.data || [];
  const meta = state.data?.pagination || state.data?.meta;
  return (
    <div className="space-y-5">
      <TabHeader
        title="My shortlisted talents"
        description="Talent you have saved while browsing. Open a talent profile to keep exploring or start a new booking request."
        onRefresh={state.reload}
        loading={state.loading}
      >
        <LinkBtn to="/talent/browse" variant="outline">Explore talent</LinkBtn>
      </TabHeader>
      <ErrorLine>{state.error}</ErrorLine>
      {state.loading && !state.data && <Loading label="Loading shortlists..." />}
      {!state.error && state.data && rows.length === 0 && (
        <EmptyState
          title="No shortlisted talent yet"
          message="Save talent as you browse and they will appear here with their booking details."
          action={<LinkBtn to="/talent/browse">Explore talent</LinkBtn>}
        />
      )}
      {rows.length > 0 && <div className="grid gap-4 lg:grid-cols-2">{rows.map((row) => <ShortlistCard key={row.id} row={row} />)}</div>}
      <Pager meta={meta} onPage={setPage} />
    </div>
  );
}

function HireRequestsTab() {
  const [page, setPage] = useState(1);
  const state = usePubLoad(() => talentApi.customer.hireRequests({ page, limit: PAGE_SIZE }), [page]);
  const rows = state.data?.data || [];
  const meta = state.data?.pagination || state.data?.meta;
  return (
    <div className="space-y-5">
      <TabHeader
        title="My hire requests"
        description="Requests linked to this customer account. Status updates, schedules, and totals come from the Stonovah team."
        onRefresh={state.reload}
        loading={state.loading}
      >
        <LinkBtn to="/talent/hire" variant="outline">New hire request</LinkBtn>
      </TabHeader>
      <ErrorLine>{state.error}</ErrorLine>
      {state.loading && !state.data && <Loading label="Loading hire requests..." />}
      {!state.error && state.data && rows.length === 0 && (
        <EmptyState
          title="No hire requests yet"
          message="When you request talent while signed in, the request will appear here."
          action={<LinkBtn to="/talent/hire">Request talent</LinkBtn>}
        />
      )}
      {rows.length > 0 && <div className="grid gap-4 lg:grid-cols-2">{rows.map((row) => <HireRequestCard key={row.id} row={row} />)}</div>}
      <Pager meta={meta} onPage={setPage} />
    </div>
  );
}

function BookingsTab() {
  const [page, setPage] = useState(1);
  const state = usePubLoad(() => talentApi.customer.bookings({ page, limit: PAGE_SIZE }), [page]);
  const rows = state.data?.data || [];
  const meta = state.data?.pagination || state.data?.meta;
  return (
    <div className="space-y-5">
      <TabHeader
        title="My bookings"
        description="Confirmed engagements linked to your hire requests, with schedules and agreed amounts."
        onRefresh={state.reload}
        loading={state.loading}
      />
      <ErrorLine>{state.error}</ErrorLine>
      {state.loading && !state.data && <Loading label="Loading bookings..." />}
      {!state.error && state.data && rows.length === 0 && (
        <EmptyState
          title="No bookings yet"
          message="Once the Stonovah team confirms a hire request, the booking will appear here."
          action={<LinkBtn to="/talent/browse">Browse talent</LinkBtn>}
        />
      )}
      {rows.length > 0 && <div className="grid gap-4 lg:grid-cols-2">{rows.map((row) => <BookingCard key={row.id} row={row} />)}</div>}
      <Pager meta={meta} onPage={setPage} />
    </div>
  );
}

function InvoicesTab() {
  const [page, setPage] = useState(1);
  const state = usePubLoad(() => talentApi.customer.invoices({ page, limit: PAGE_SIZE }), [page]);
  const rows = state.data?.data || [];
  const meta = state.data?.pagination || state.data?.meta;
  return (
    <div className="space-y-5">
      <TabHeader
        title="My invoices"
        description="Invoices owned by this account or linked to your hire requests. Payment status is updated by the Stonovah team."
        onRefresh={state.reload}
        loading={state.loading}
      />
      <ErrorLine>{state.error}</ErrorLine>
      {state.loading && !state.data && <Loading label="Loading invoices..." />}
      {!state.error && state.data && rows.length === 0 && (
        <EmptyState
          title="No invoices yet"
          message="When an invoice is prepared for a hire request or booking, it will appear here."
          action={<LinkBtn to="/talent/browse">Browse talent</LinkBtn>}
        />
      )}
      {rows.length > 0 && <div className="grid gap-4 lg:grid-cols-2">{rows.map((row) => <InvoiceCard key={row.id} row={row} />)}</div>}
      <Pager meta={meta} onPage={setPage} />
    </div>
  );
}

function ActivityTab() {
  const [page, setPage] = useState(1);
  const state = usePubLoad(() => talentApi.customer.activity({ page, limit: PAGE_SIZE }), [page]);
  const rows = state.data?.data || [];
  const meta = state.data?.pagination || state.data?.meta;
  return (
    <div className="space-y-5">
      <TabHeader
        title="My activity"
        description="A recent history of your shortlists, hire requests, bookings, invoices, and library purchases."
        onRefresh={state.reload}
        loading={state.loading}
      />
      <ErrorLine>{state.error}</ErrorLine>
      {state.loading && !state.data && <Loading label="Loading activity..." />}
      {!state.error && state.data && rows.length === 0 && (
        <EmptyState
          title="No activity yet"
          message="Your customer activity will appear here as you shortlist talent, request bookings, and buy books."
          action={<LinkBtn to="/talent/browse">Browse talent</LinkBtn>}
        />
      )}
      {rows.length > 0 && (
        <Card className="divide-y divide-white/[0.06] px-5">
          <ul>{rows.map((row) => <ActivityRow key={`${row.type}-${row.id}-${row.occurredAt}`} row={row} />)}</ul>
        </Card>
      )}
      <Pager meta={meta} onPage={setPage} />
    </div>
  );
}

export default function CustomerDashboard() {
  const [sp, setSp] = useSearchParams();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const requested = sp.get('tab');
  const active = TABS.some((tab) => tab.key === requested) ? requested : 'library';
  const overview = usePubLoad(() => talentApi.customer.overview(), []);
  const data = overview.data || {};
  const currency = data.currency || 'NGN';

  const setTab = (key) => {
    const next = new URLSearchParams(sp);
    if (key === 'library') next.delete('tab');
    else next.set('tab', key);
    setSp(next, { replace: true });
    setMobileNavOpen(false);
  };

  const stats = [
    { icon: FiBookmark, label: 'Shortlists', value: data.shortlists, hint: 'Saved talent lists' },
    { icon: FiFileText, label: 'Active requests', value: data.activeHireRequests, hint: `${data.hireRequests ?? 0} total hire requests` },
    { icon: FiCalendar, label: 'Bookings', value: data.bookings, hint: 'Scheduled engagements' },
    { icon: FiCreditCard, label: 'Open invoices', value: data.openInvoices, hint: `${data.invoices ?? 0} total invoices` },
    { icon: FiBookOpen, label: 'Library books', value: data.library, hint: 'Books owned by this account' },
  ];

  const portalNav = (onNavigate) => (
    <>
      <div className="mb-5 px-2">
        <span className={`${mono} text-[9px] uppercase tracking-widest text-white/35`}>Customer portal</span>
      </div>
      <nav className="space-y-1" aria-label="Customer dashboard sections">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = active === tab.key;
          const count = tab.countKey ? data[tab.countKey] : null;
          return (
            <button
              key={tab.key}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => setTab(tab.key)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[11px] font-bold uppercase tracking-[0.1em] transition-colors ${isActive ? 'bg-[#e10613] text-white' : 'text-white/60 hover:bg-white/[0.05] hover:text-white'}`}
            >
              <Icon className="shrink-0" />
              <span className="min-w-0 flex-1 truncate">{tab.label}</span>
              {typeof count === 'number' && (
                <span className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] ${isActive ? 'bg-black/20 text-white' : 'bg-white/[0.06] text-white/40'}`}>{count}</span>
              )}
            </button>
          );
        })}
      </nav>
      <div className="mt-6 space-y-2 border-t border-white/10 pt-4">
        <Link to="/talent/browse" onClick={onNavigate} className="block px-3 text-[10px] font-bold uppercase tracking-wider text-white/40 hover:text-white">Browse talent →</Link>
        <Link to="/publishing/store" onClick={onNavigate} className="block px-3 text-[10px] font-bold uppercase tracking-wider text-white/40 hover:text-white">Publishing store →</Link>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-brand-black font-sans text-white antialiased selection:bg-red-600">
      <MobileDrawer open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} title="Customer portal">
        {portalNav(() => setMobileNavOpen(false))}
      </MobileDrawer>
      <div className="flex">
        <aside className="sticky top-14.25 hidden max-h-[calc(100vh-57px)] min-h-[calc(100vh-57px)] w-64 shrink-0 self-start overflow-y-auto border-r border-white/5 bg-[#0d0d0d] p-4 lg:block">
          {portalNav()}
        </aside>

        <main className="min-w-0 flex-1 bg-[radial-gradient(ellipse_at_top_left,rgba(225,6,19,0.10),transparent_50%)] p-4 md:p-8">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <button type="button" aria-label="Open navigation" aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen(true)} className="cursor-pointer rounded-lg border border-white/10 bg-white/5 p-2 text-white transition-colors hover:bg-white/10"><FiMenu /></button>
            <span className={`${mono} text-[9px] uppercase tracking-widest text-white/35`}>Customer portal</span>
          </div>

          <div className="mx-auto w-full max-w-7xl space-y-8">
            <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
              <div className="max-w-3xl">
                <Eyebrow>Customer account</Eyebrow>
                <Heading className="mt-3 text-4xl! md:text-5xl!">Your dashboard</Heading>
                <p className="mt-4 text-sm leading-relaxed text-white/55">
                  Your library, shortlisted talent, hire requests, bookings, invoices, and activity in one place.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <LinkBtn to="/talent/browse" variant="outline">Browse talent</LinkBtn>
                <LinkBtn to="/publishing/store" variant="outline">Browse store</LinkBtn>
                <Btn type="button" variant="soft" onClick={overview.reload} disabled={overview.loading}>
                  <FiRefreshCw className={overview.loading ? 'animate-spin' : ''} /> {overview.loading ? 'Refreshing' : 'Refresh'}
                </Btn>
              </div>
            </div>

            <ErrorLine>{overview.error}</ErrorLine>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {stats.map((stat) => <StatCard key={stat.label} {...stat} />)}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-white/[0.07] bg-[#161616] px-4 py-3">
                <p className={`${mono} text-white/30`}>Projected talent value</p>
                <p className="mt-1 text-xl font-black">{money(data.projectedKobo, currency)}</p>
              </div>
              <div className="rounded-xl border border-white/[0.07] bg-[#161616] px-4 py-3">
                <p className={`${mono} text-white/30`}>Outstanding invoices</p>
                <p className="mt-1 text-xl font-black">{money(data.outstandingKobo, currency)}</p>
              </div>
            </div>

            <div>
              {active === 'library' && <CustomerLibrary embedded />}
              {active === 'learning' && <LearnerDashboard embedded />}
              {active === 'live' && <LearnerLiveClasses embedded />}
              {active === 'certificates' && <LearnerCertificates embedded />}
              {active === 'shortlists' && <ShortlistsTab />}
              {active === 'hire-requests' && <HireRequestsTab />}
              {active === 'bookings' && <BookingsTab />}
              {active === 'invoices' && <InvoicesTab />}
              {active === 'activity' && <ActivityTab />}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
