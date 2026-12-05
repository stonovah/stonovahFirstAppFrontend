// /talent/custom-briefs/:token — private brief page (the backend's emailed link points here)
import { Link, useParams } from 'react-router-dom';
import { FiUsers } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { talentApi } from '../../api/talent';
import { formatKobo, displayDayRate } from '../../utils/talentMoney';
import { container, btnPrimary, ErrorBox, Notice, EmptyState, pretty, when } from './publicKit';

export default function TalentBriefStatus() {
  const { token } = useParams();
  const q = useLoad(() => talentApi.briefs.get(token), [token]);
  const b = q.data;

  if (q.error) return <div className={`${container} py-14`}><ErrorBox>This link is invalid or has expired. Contact our desk if you need a new one.</ErrorBox></div>;
  if (!b) return <div className={`${container} py-14 text-white/45`}>Loading…</div>;

  const picks = (b.suggestions || []).filter((s) => s?.talent);

  return (
    <div className={`${container} max-w-4xl space-y-8 py-12`}>
      <header>
        <p className="text-sm text-white/45">Reference {b.ref}</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">{b.status === 'DRAFT' ? 'We’ve received your brief' : 'Your brief'}</h1>
        <p className="mt-3 text-white/60">Status: <strong className="text-white">{pretty(b.status)}</strong>. We reply with a shortlist within 24–48 hours.</p>
      </header>

      <section className="space-y-3 rounded-xl border border-white/10 bg-[#141414] p-5">
        <h2 className="text-lg font-black">{b.title}</h2>
        <p className="whitespace-pre-line text-white/65">{b.description}</p>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {b.category && <><dt className="text-white/45">Discipline</dt><dd>{b.category}</dd></>}
          {(b.budgetMinKobo || b.budgetMaxKobo) && <><dt className="text-white/45">Budget</dt><dd>{formatKobo(b.budgetMinKobo)} – {formatKobo(b.budgetMaxKobo)}</dd></>}
          {b.scope?.location && <><dt className="text-white/45">Location</dt><dd>{b.scope.location}</dd></>}
          {b.scope?.dates?.[0] && <><dt className="text-white/45">Dates</dt><dd>{when(b.scope.dates[0].startsAt)} – {when(b.scope.dates[0].endsAt)}</dd></>}
        </dl>
      </section>

      {picks.length > 0 ? (
        <section>
          <h2 className="text-xl font-black">Suggested talent</h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {picks.map((s) => (
              <li key={s.talentId} className="rounded-xl border border-white/10 bg-[#141414] p-4">
                <p className="text-lg font-black">{s.talent.stageName || s.talent.name}</p>
                <p className="text-xs text-white/45">{[s.talent.category, s.talent.location].filter(Boolean).join(' • ')}</p>
                <p className="mt-2 text-sm text-white/70">{displayDayRate(s.talent)}</p>
                <Link to={`/talent/profile/${s.talent.slug}`} className={`${btnPrimary} mt-3`}>View profile</Link>
              </li>
            ))}
          </ul>
        </section>
      ) : <EmptyState icon={FiUsers} eyebrow="Curated shortlist" title="Your suggestions are on their way"
        description="Our casting team is reviewing the brief. Matched talent will appear here as soon as the shortlist is sent." />}

      <Notice>Keep this link private. Anyone with it can view this brief.</Notice>
    </div>
  );
}