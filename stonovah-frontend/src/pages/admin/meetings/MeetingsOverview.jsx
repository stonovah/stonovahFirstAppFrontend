import { Link } from 'react-router-dom';
import { FiArrowRight, FiCalendar, FiClock, FiPlus, FiVideo } from 'react-icons/fi';
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { meetingAdminApi } from '../../../api/academy';
import { Panel, Stat, Empty, fmtDate } from '../talent/talentKit';
import { pretty } from './meetingsAdminBits';

export default function MeetingsOverview() {
  const q = useLoad(() => meetingAdminApi.overview(), []);
  const recentQ = useLoad(() => meetingAdminApi.list({ limit: 6 }), []);
  const data = q.data;
  const recent = recentQ.data?.data || [];

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Meetings" title="Overview" desc="Create, schedule and run Stonovah meetings for any team or client.">
        <Link to="/admin/meetings/new" className="inline-flex items-center gap-2 rounded-lg bg-[#e10613] px-3 py-2 text-[11px] font-bold uppercase tracking-[0.1em] text-white hover:bg-[#c40510]"><FiPlus /> New meeting</Link>
      </PageHeader>

      {q.error && <p className="text-sm text-red-300">{q.error}</p>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Upcoming" value={data?.upcoming ?? '-'} hint="Scheduled in the future" />
        <Stat label="Active now" value={data?.active ?? '-'} hint="In progress" />
        <Stat label="Waiting room" value={data?.waiting ?? '-'} hint="Guests waiting to be admitted" />
        <Stat label="Completed" value={data?.ended ?? '-'} hint={`${data?.cancelled ?? 0} cancelled`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Recent meetings" aside={<Link to="/admin/meetings" className="text-[11px] font-bold uppercase tracking-wider text-[#e10613]">All meetings</Link>}>
          {!recentQ.loading && recent.length === 0 && <Empty>No meetings yet.</Empty>}
          <ul className="divide-y divide-white/[0.06]">
            {recent.map((room) => (
              <li key={room.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <Link to={`/admin/meetings/${room.id}`} className="truncate text-sm font-bold text-white hover:text-[#e10613]">{room.title}</Link>
                  <p className="text-[11px] text-white/40">{room.code || '—'} · {room.contextType === 'ACADEMY_LIVE_CLASS' ? 'Academy live class' : 'Standalone'}</p>
                </div>
                <div className="text-right">
                  <span className={`text-[10px] font-bold uppercase tracking-wider text-white/60`}>{pretty(room.status)}</span>
                  <p className="text-[10px] text-white/35">{fmtDate(room.scheduledStartAt || room.createdAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Quick links">
          <ul className="space-y-2 text-sm">
            {[
              [FiPlus, 'Create a meeting', '/admin/meetings/new', 'Instant or scheduled, with guest and waiting-room settings'],
              [FiCalendar, 'Scheduled', '/admin/meetings?scheduled', 'Meetings that have not started yet'],
              [FiVideo, 'Active', '/admin/meetings?active', 'Rooms currently in progress'],
              [FiClock, 'Past', '/admin/meetings?ended', 'Ended and cancelled meetings'],
            ].map(([Icon, label, to, desc]) => (
              <li key={to}>
                <Link to={to} className="flex items-start gap-3 rounded-lg border border-white/[0.06] p-3 hover:border-white/20">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/5 text-[#e10613]"><Icon size={15} /></span>
                  <span><span className="block text-sm font-bold">{label}</span><span className="block text-xs text-white/40">{desc}</span></span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[11px] leading-relaxed text-white/35">Academy live classes also use this engine. Their rooms stay locked to the Academy booking flow and cannot be joined from a public link.</p>
        </Panel>
      </div>

      <Link to="/admin/meetings" className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#e10613]">Manage all meetings <FiArrowRight /></Link>
    </div>
  );
}
