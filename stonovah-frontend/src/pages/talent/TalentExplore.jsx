import { Link } from 'react-router-dom';
import { FiUsers } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { talentApi } from '../../api/talent';
import { container, LinkButton, ErrorBox, EmptyState } from './publicKit';

const STEPS = [
  ['Browse and filter', 'Search by discipline, location, language and credits.'],
  ['Request a booking', 'Pick dates, add a brief and send one request for everyone on your shortlist.'],
  ['We confirm availability', 'Our desk checks calendars and guild terms, then sends your invoice.'],
];

export default function TalentExplore() {
  const q = useLoad(async () => {
    const [categories, stats] = await Promise.all([talentApi.categories(), talentApi.stats()]);
    return { categories, stats };
  }, []);
  const d = q.data;

  return (
    <div className={`${container} space-y-14 py-12`}>
      <header>
        <h1 className="text-4xl font-black tracking-tight sm:text-5xl">Explore our talent</h1>
        <p className="mt-3 max-w-2xl text-white/60">
          Verified actors, cinematographers, vocalists and instrumentalists, vetted for film, television and live work.
          {d && <> {d.stats.total} on the roster across {d.stats.categories} disciplines.</>}
        </p>
      </header>

      {q.error && <ErrorBox>{q.error}</ErrorBox>}

      {d && (d.categories || []).length === 0 && (
        <EmptyState icon={FiUsers} eyebrow="Disciplines" title="The directory is being prepared"
          description="Categories will appear here once they are published. If you already know who you need, send a brief and our team will source them.">
          <LinkButton to="/talent/brief">Send a custom brief</LinkButton>
        </EmptyState>
      )}

      <section aria-label="Disciplines" className="grid gap-5 sm:grid-cols-2">
        {(d?.categories || []).map((c) => (
          <article key={c.id} className="flex flex-col rounded-xl border border-white/10 bg-[#141414] p-6">
            <h2 className="text-2xl font-black">{c.name}</h2>
            {c.description && <p className="mt-2 flex-1 text-white/55">{c.description}</p>}
            <Link to={`/talent/browse?category=${c.slug}`} className="mt-5 text-xs font-bold uppercase tracking-wider text-[#e10613]">
              View {c.name}
            </Link>
          </article>
        ))}
      </section>

      <section aria-labelledby="how">
        <h2 id="how" className="text-2xl font-black tracking-tight">How booking works</h2>
        <ol className="mt-6 grid gap-5 sm:grid-cols-3">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="rounded-xl border border-white/10 bg-[#141414] p-5">
              <span className="text-sm font-black text-[#e10613]">Step {i + 1}</span>
              <h3 className="mt-1 text-lg font-black">{title}</h3>
              <p className="mt-2 text-sm text-white/55">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-2xl border border-white/10 bg-brand-card p-8">
        <h2 className="text-2xl font-black">Need someone specific?</h2>
        <p className="mt-2 max-w-xl text-white/60">Tell us the role and budget and we’ll curate a shortlist from the wider network.</p>
        <div className="mt-5"><LinkButton to="/talent/brief">Send a custom brief</LinkButton></div>
      </section>
    </div>
  );
}