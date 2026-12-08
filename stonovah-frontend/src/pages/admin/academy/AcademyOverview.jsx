import { Link } from 'react-router-dom';
import { FiArrowRight, FiBookOpen, FiCalendar, FiDollarSign, FiUsers } from 'react-icons/fi';
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { academyApi } from '../../../api/academy';
import { Panel, Stat, Badge, Empty, fmtDate } from '../talent/talentKit';
import { naira, statusTone } from './academyAdminBits';

export default function AcademyOverview() {
  const q = useLoad(() => academyApi.admin.overview(), []);
  const data = q.data;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Academy" title="Overview" desc="Courses, enrolments, live classes and revenue.">
        <Link to="/admin/academy/courses" className="inline-flex items-center gap-2 rounded-lg bg-white/[0.06] px-3 py-2 text-[11px] font-bold uppercase tracking-[0.1em] text-white/80 hover:bg-white/[0.12]">Manage courses <FiArrowRight /></Link>
      </PageHeader>

      {q.error && <p className="text-sm text-red-300">{q.error}</p>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Courses" value={data ? `${data.publishedCourses} / ${data.courses}` : '-'} hint="Published / total" />
        <Stat label="Enrolments" value={data?.enrollments ?? '-'} hint="All time" />
        <Stat label="Upcoming live" value={data?.upcomingLiveClasses ?? '-'} hint="Scheduled or live" />
        <Stat label="Revenue" value={data ? data.revenueDisplay : '-'} hint="Paid orders" />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Recent paid orders" aside={<Link to="/admin/academy/orders" className="text-[11px] font-bold uppercase tracking-wider text-[#e10613]">All orders</Link>}>
          {!q.loading && (data?.recentOrders || []).length === 0 && <Empty>No paid orders yet.</Empty>}
          <ul className="divide-y divide-white/[0.06]">
            {(data?.recentOrders || []).map((order) => (
              <li key={order.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">{order.course?.title || 'Course'}</p>
                  <p className="font-mono text-[11px] text-white/40">{order.reference}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-white">{order.amountDisplay || naira(order.amountKobo)}</span>
                  <span className="text-[10px] text-white/35">{fmtDate(order.paidAt || order.createdAt)}</span>
                </div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Quick links">
          <ul className="space-y-2 text-sm">
            {[
              [FiBookOpen, 'Courses', '/admin/academy/courses', 'Create and edit courses, modules and lessons'],
              [FiCalendar, 'Live classes', '/admin/academy/live-classes', 'Schedule sessions and manage seats'],
              [FiUsers, 'Enrolments', '/admin/academy/enrollments', 'See learners and progress'],
              [FiDollarSign, 'Orders', '/admin/academy/orders', 'Track payments and references'],
            ].map(([Icon, label, to, desc]) => (
              <li key={to}>
                <Link to={to} className="flex items-start gap-3 rounded-lg border border-white/[0.06] p-3 hover:border-white/20">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/5 text-[#e10613]"><Icon size={15} /></span>
                  <span><span className="block text-sm font-bold">{label}</span><span className="block text-xs text-white/40">{desc}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      {data?.certificates != null && (
        <p className="text-xs text-white/35">Certificates issued: <Badge tone={statusTone('COMPLETED')}>{data.certificates}</Badge></p>
      )}
    </div>
  );
}
