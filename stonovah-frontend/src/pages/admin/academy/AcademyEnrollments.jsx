import { useState } from 'react';
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { academyApi } from '../../../api/academy';
import { Panel, Badge, Empty, Pager, fmtDate } from '../talent/talentKit';
import { Select } from '../ui2';
import { statusTone, pretty } from './academyAdminBits';

const STATUSES = ['', 'ACTIVE', 'COMPLETED', 'CANCELLED'];

export default function AcademyEnrollments() {
  const [status, setStatus] = useState('');
  const [courseId, setCourseId] = useState('');
  const [page, setPage] = useState(1);
  const q = useLoad(() => academyApi.admin.enrollments({ page, limit: 50, status, courseId }), [page, status, courseId]);
  const coursesQ = useLoad(() => academyApi.admin.courses.list({ limit: 200 }), []);
  const rows = q.data?.data || [];
  const courses = coursesQ.data?.data || [];
  const courseOptions = [{ value: '', label: 'All courses' }, ...courses.map((course) => ({ value: course.id, label: course.title }))];
  const statusOptions = STATUSES.map((value) => ({ value, label: value || 'All statuses' }));

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Academy" title="Enrolments" desc="Learners, their course progress and certificates." />
      <Panel>
        <div className="flex flex-wrap gap-2">
          <Select
            value={courseId}
            onChange={(value) => { setCourseId(value); setPage(1); }}
            options={courseOptions}
            className="w-auto min-w-[180px]"
          />
          <Select
            value={status}
            onChange={(value) => { setStatus(value); setPage(1); }}
            options={statusOptions}
            className="w-auto"
          />
        </div>

        {q.error && <p className="mt-3 text-sm text-red-300">{q.error}</p>}
        {!q.loading && rows.length === 0 && <div className="mt-4"><Empty>No enrolments found.</Empty></div>}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-white/10 text-[10px] uppercase tracking-wider text-white/40">
              <tr><th className="py-2 pr-3">Learner</th><th className="px-3 py-2">Course</th><th className="px-3 py-2">Progress</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Enrolled</th><th className="px-3 py-2">Certificate</th></tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {rows.map((row) => (
                <tr key={row.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 pr-3 text-xs text-white/70">{row.userEmail || row.userId}</td>
                  <td className="px-3 py-3 text-xs text-white/70">{row.course?.title || '-'}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-[#e10613]" style={{ width: `${row.progressPct ?? 0}%` }} /></div>
                      <span className="text-[11px] text-white/50">{row.progressPct ?? 0}%</span>
                    </div>
                  </td>
                  <td className="px-3 py-3"><Badge tone={statusTone(row.status)}>{pretty(row.status)}</Badge></td>
                  <td className="px-3 py-3 text-xs text-white/50">{fmtDate(row.enrolledAt)}</td>
                  <td className="px-3 py-3 text-xs text-white/50">{row.certificateSerial || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Pager meta={q.data?.meta} onPage={setPage} />
      </Panel>
    </div>
  );
}
