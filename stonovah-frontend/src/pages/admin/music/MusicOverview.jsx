import { Link } from 'react-router-dom';
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { adminMusicApi } from '../../../api/adminMusic';
import { Panel, Stat, Badge, fmtDate, statusTone, pretty } from '../talent/talentKit';

export default function MusicOverview() {
  const q = useLoad(() => adminMusicApi.overview(), []);
  const d = q.data;
  const r = d?.requests || {};
  const c = d?.catalog || {};
  const recent = d?.recentRequests || [];

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Music" title="Overview" desc="A snapshot of requests and the published music catalogue.">
        <Link to="/admin/music/requests" className="rounded-lg bg-[#e10613] px-4 py-2 text-xs font-bold text-white hover:bg-[#c40510]">Requests</Link>
      </PageHeader>

      {q.error && <p className="text-sm text-red-300">{q.error}</p>}
      {!d && !q.error && <p className="text-sm text-white/40">Loading…</p>}

      {d && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Total requests" value={r.total ?? 0} />
            <Stat label="New" value={r.new ?? 0} hint="Awaiting review" />
            <Stat label="Unread" value={r.unread ?? 0} hint="Not opened yet" />
            <Stat label="Last 30 days" value={r.last30Days ?? 0} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Services" value={`${c.publishedServices ?? 0}/${c.services ?? 0}`} hint="Published / total" />
            <Stat label="Work" value={`${c.publishedWork ?? 0}/${c.work ?? 0}`} hint="Published / total" />
            <Stat label="Genres" value={c.genres ?? 0} />
            <Stat label="FAQs" value={c.faqs ?? 0} />
          </div>

          <Panel title="Recent requests" aside={<Link to="/admin/music/requests" className="text-xs font-bold uppercase tracking-wider text-[#e10613]">View all</Link>}>
            {recent.length === 0 ? <p className="text-sm text-white/40">No requests yet.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="font-mono text-[10px] uppercase tracking-wider text-white/35">
                    <tr><th className="py-2 pr-3">Reference</th><th className="py-2 pr-3">Name</th><th className="py-2 pr-3">Services</th><th className="py-2 pr-3">Status</th><th className="py-2 text-right">Submitted</th></tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {recent.map((x) => (
                      <tr key={x.id} className="text-white/70">
                        <td className="py-2.5 pr-3 font-mono text-xs text-[#e10613]">
                          <Link to={`/admin/music/requests?id=${x.id}`}>{x.reference}</Link>
                        </td>
                        <td className="py-2.5 pr-3"><span className="font-bold text-white">{x.name}</span><span className="block text-xs text-white/40">{x.email}</span></td>
                        <td className="py-2.5 pr-3 text-xs">{(x.services || []).map((s) => s.serviceName).join(', ') || '—'}</td>
                        <td className="py-2.5 pr-3"><Badge tone={statusTone(x.status)}>{pretty(x.status)}</Badge></td>
                        <td className="py-2.5 text-right text-xs text-white/45">{fmtDate(x.submittedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
