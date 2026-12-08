import { useState } from 'react';
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { academyApi } from '../../../api/academy';
import { Panel, Badge, Empty, Pager, fmtDate } from '../talent/talentKit';
import { Select } from '../ui2';
import { statusTone, pretty, naira } from './academyAdminBits';

const STATUSES = ['', 'PENDING', 'PAID', 'FAILED', 'REFUNDED'];

export default function AcademyOrders() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const q = useLoad(() => academyApi.admin.orders({ page, limit: 50, status }), [page, status]);
  const rows = q.data?.data || [];
  const statusOptions = STATUSES.map((value) => ({ value, label: value || 'All statuses' }));

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Academy" title="Orders" desc="Course payments settled through Paystack." />
      <Panel>
        <Select
          value={status}
          onChange={(value) => { setStatus(value); setPage(1); }}
          options={statusOptions}
          className="w-auto"
        />

        {q.error && <p className="mt-3 text-sm text-red-300">{q.error}</p>}
        {!q.loading && rows.length === 0 && <div className="mt-4"><Empty>No orders found.</Empty></div>}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-white/10 text-[10px] uppercase tracking-wider text-white/40">
              <tr><th className="py-2 pr-3">Reference</th><th className="px-3 py-2">Course</th><th className="px-3 py-2">Amount</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Paid</th><th className="px-3 py-2">Created</th></tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {rows.map((order) => (
                <tr key={order.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 pr-3 font-mono text-[11px] text-[#e10613]">{order.reference}</td>
                  <td className="px-3 py-3 text-xs text-white/70">{order.course?.title || '-'}</td>
                  <td className="px-3 py-3 text-xs font-bold text-white">{order.amountDisplay || naira(order.amountKobo)}</td>
                  <td className="px-3 py-3"><Badge tone={statusTone(order.status)}>{pretty(order.status)}</Badge></td>
                  <td className="px-3 py-3 text-xs text-white/50">{order.paidAt ? fmtDate(order.paidAt) : '-'}</td>
                  <td className="px-3 py-3 text-xs text-white/50">{fmtDate(order.createdAt)}</td>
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
