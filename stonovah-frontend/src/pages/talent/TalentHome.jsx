import { Link, useOutletContext } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiStar, FiUsers } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { talentApi } from '../../api/talent';
import { apiErrorMessage } from '../../api/apiClient';
import TalentCard from './TalentCard';
import { container, LinkButton, ErrorBox, EmptyState } from './publicKit';

export default function TalentHome() {
  const sl = useOutletContext();
  const q = useLoad(async () => {
    const [stats, categories, featured] = await Promise.all([
      talentApi.stats(), talentApi.categories(), talentApi.featured({ limit: 4 }),
    ]);
    return { stats, categories, featured: featured.data };
  }, []);
  const d = q.data;

  const add = async (t) => {
    try { await sl.add(t); toast.success(`${t.stageName || t.name} added to your shortlist`); }
    catch (e) { toast.error(apiErrorMessage(e)); }
  };

  return (
    <>
      <section className="border-b border-white/10 bg-gradient-to-b from-[#1a0204] to-black">
        <div className={`${container} py-16 sm:py-24`}>
          <h1 className="max-w-3xl text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl">
            Where visionary talent meets elite production
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/60">
            Stonovah represents Africa and the diaspora’s leading actors, cinematographers, vocalists and
            instrumentalists. Browse the roster, build a shortlist and book with confirmed availability.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton to="/talent/browse">Explore talent</LinkButton>
            <LinkButton to="/talent/apply" variant="ghost">Join the roster</LinkButton>
          </div>
          {d && (
            <dl className="mt-12 grid max-w-xl grid-cols-3 gap-6">
              {[['Talent', d.stats.total], ['Featured', d.stats.featured], ['Disciplines', d.stats.categories]].map(([k, v]) => (
                <div key={k}><dt className="text-xs text-white/45">{k}</dt><dd className="mt-1 text-3xl font-black">{v}</dd></div>
              ))}
            </dl>
          )}
        </div>
      </section>

      <div className={`${container} space-y-16 py-14`}>
        {q.error && <ErrorBox>{q.error}</ErrorBox>}

        {d && (d.categories || []).length === 0 && (
          <EmptyState icon={FiUsers} eyebrow="Roster directory" title="Disciplines are being added"
            description="Our casting desk is publishing the roster categories now. You can still send a brief and we’ll match it manually.">
            <LinkButton to="/talent/brief">Send a custom brief</LinkButton>
            <LinkButton to="/talent/apply" variant="ghost">Join the roster</LinkButton>
          </EmptyState>
        )}

        {d && (d.featured || []).length === 0 && (
          <EmptyState icon={FiStar} eyebrow="Featured talent" title="Featured talent coming soon"
            description="Approved profiles will appear here as soon as they are published. The full roster is still open to browse.">
            <LinkButton to="/talent/browse">Browse the roster</LinkButton>
          </EmptyState>
        )}

        {d?.categories?.length > 0 && (
          <section aria-labelledby="disc">
            <h2 id="disc" className="text-2xl font-black tracking-tight">Browse by discipline</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {d.categories.map((c) => (
                <Link key={c.id} to={`/talent/browse?category=${c.slug}`}
                  className="rounded-xl border border-white/10 bg-[#141414] p-5 transition-colors hover:border-[#e10613]">
                  <h3 className="text-lg font-black">{c.name}</h3>
                  {c.description && <p className="mt-2 text-sm text-white/50">{c.description}</p>}
                </Link>
              ))}
            </div>
          </section>
        )}

        {d?.featured?.length > 0 && (
          <section aria-labelledby="feat">
            <div className="flex items-end justify-between gap-4">
              <h2 id="feat" className="text-2xl font-black tracking-tight">Featured talent</h2>
              <Link to="/talent/browse" className="text-xs font-bold uppercase tracking-wider text-[#e10613]">View all</Link>
            </div>
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {d.featured.map((t) => <TalentCard key={t.id} t={t} inList={sl.has(t.id)} busy={sl.busy} onAdd={add} />)}
            </div>
          </section>
        )}

        <section className="rounded-2xl border border-white/10 bg-[#141414] p-8 sm:p-10">
          <h2 className="text-2xl font-black tracking-tight">Can’t find who you need?</h2>
          <p className="mt-3 max-w-2xl text-white/60">
            Send a brief and our casting team will return a curated shortlist from the wider network.
          </p>
          <div className="mt-6"><LinkButton to="/talent/brief">Request a custom shortlist</LinkButton></div>
        </section>
      </div>
    </>
  );
}