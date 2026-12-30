import { Link } from 'react-router-dom';
import { FiArrowRight, FiCalendar, FiLayers } from 'react-icons/fi';
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { adminDistributionApi as A } from '../../../api/adminDistribution';
import { Panel, Button, Badge, Stat, Empty, fmtDate, pretty } from '../talent/talentKit';
import { STATUSES, fmtDateTime, statusTone } from './distributionAdminBits';

export default function DistributionOverview() {
  const q = useLoad(() => A.overview(), []);
  const data = q.data;
  const statuses = data?.statuses || {};
  const active = ['NEW', 'IN_REVIEW', 'MEETING_SCHEDULED', 'MET', 'ACCEPTED', 'DISTRIBUTING'].reduce((sum, key) => sum + (statuses[key] || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Distribution" title="Overview" desc="Submissions, meetings and the state of the distribution pipeline.">
        <Link to="/distribution" className="inline-flex items-center gap-2 rounded-lg bg-white/[0.06] px-3 py-2 text-[11px] font-bold uppercase tracking-[0.1em] text-white/80 hover:bg-white/[0.12]">Public page <FiArrowRight /></Link>
      </PageHeader>

      {q.error && <p className="text-sm text-red-300">{q.error}</p>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total submissions" value={data?.total ?? '-'} hint="All time" />
        <Stat label="Unread" value={data?.unread ?? '-'} hint="Waiting for a first look" />
        <Stat label="Active" value={data ? active : '-'} hint="Not closed or declined" />
        <Stat label="Upcoming meetings" value={data ? data.upcomingMeetings?.length ?? 0 : '-'} hint="Next six scheduled" />
      </div>

      <Panel title="Pipeline" aside={<Link to="/admin/distribution/submissions" className="text-[11px] font-bold uppercase tracking-wider text-[#e10613]">Open submissions</Link>}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
          {STATUSES.map((status) => (
            <Link key={status} to={`/admin/distribution/submissions?status=${status}`} className="rounded-lg border border-white/10 bg-black/30 p-3 transition-colors hover:border-white/25">
              <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-white/40">{pretty(status)}</p>
              <p className="mt-1 text-2xl font-black text-white">{statuses[status] || 0}</p>
              <span className={`mt-1 inline-block h-1 w-6 rounded-full ${statusTone(status) === 'green' ? 'bg-emerald-400' : statusTone(status) === 'red' ? 'bg-red-400' : statusTone(status) === 'amber' ? 'bg-amber-400' : 'bg-white/30'}`} />
            </Link>
          ))}
        </div>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Recent submissions" aside={<LayersIcon />}>
          {!q.loading && (data?.recentSubmissions || []).length === 0 && <Empty>No submissions yet.</Empty>}
          <ul className="divide-y divide-white/[0.06]">
            {(data?.recentSubmissions || []).map((row) => (
              <li key={row.id}>
                <Link to={`/admin/distribution/submissions?id=${encodeURIComponent(row.id)}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 hover:bg-white/[0.02]">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] text-[#e10613]">{row.reference} {!row.readAt && <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-[#e10613]" />}</p>
                    <p className="truncate text-sm font-bold text-white">{row.title}</p>
                    <p className="truncate text-xs text-white/40">{row.name} - {row.workTypeName}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={statusTone(row.status)}>{pretty(row.status)}</Badge>
                    <span className="text-[10px] text-white/35">{fmtDate(row.submittedAt)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Upcoming meetings" aside={<CalendarIcon />}>
          {!q.loading && (data?.upcomingMeetings || []).length === 0 && <Empty>No meetings scheduled.</Empty>}
          <ul className="divide-y divide-white/[0.06]">
            {(data?.upcomingMeetings || []).map((meeting) => (
              <li key={meeting.id} className="py-2.5">
                <p className="text-sm font-bold text-white">{fmtDateTime(meeting.slotStart)}</p>
                <p className="text-xs text-white/50">{meeting.creatorName} - {meeting.submission?.reference || 'No submission'} {meeting.submission?.title ? `- ${meeting.submission.title}` : ''}</p>
                {meeting.submission?.id && <Link to={`/admin/distribution/submissions?id=${encodeURIComponent(meeting.submission.id)}`} className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#e10613]">Open submission <FiArrowRight /></Link>}
              </li>
            ))}
          </ul>
          <div className="mt-4"><Link to="/admin/distribution/meetings"><Button variant="ghost">Manage meetings</Button></Link></div>
        </Panel>
      </div>
    </div>
  );
}

const LayersIcon = () => <FiLayers className="text-white/30" />;
const CalendarIcon = () => <FiCalendar className="text-white/30" />;
