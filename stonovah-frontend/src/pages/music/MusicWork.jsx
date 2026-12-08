import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight, FiMusic } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { Select } from '../admin/ui2';
import { musicApi } from '../../api/music';
import { container, ErrorBox, EmptyState, Spinner, Pager } from '../talent/publicKit';
import { asArray, MediaPlayer } from './musicBits';

export default function MusicWork() {
  const [filters, setFilters] = useState({ genre: '', service: '' });
  const [page, setPage] = useState(1);
  const genres = useLoad(() => musicApi.genres(), []);
  const services = useLoad(() => musicApi.services(), []);
  const q = useLoad(() => musicApi.work({ ...filters, page, limit: 12 }), [filters.genre, filters.service, page]);
  const works = asArray(q.data?.data);
  const meta = q.data?.meta;
  const serviceOptions = asArray(services.data?.services);

  const change = (key) => (value) => { setFilters((f) => ({ ...f, [key]: value })); setPage(1); };

  return (
    <div className={`${container} py-14`}>
      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-[#e10613]">Portfolio</p>
      <h1 className="mt-3 text-4xl font-black tracking-tight">Our work</h1>
      <p className="mt-3 max-w-2xl text-white/60">Selected productions, scores, songs and sessions from the Stonovah music room.</p>

      <div className="mt-6 flex flex-wrap gap-3">
        <Select value={filters.genre} onChange={change('genre')} className="w-full max-w-xs"
          options={[{ value: '', label: 'All genres' }, ...asArray(genres.data).map((g) => ({ value: g.slug, label: g.name }))]} />
        <Select value={filters.service} onChange={change('service')} className="w-full max-w-xs"
          options={[{ value: '', label: 'All services' }, ...serviceOptions.map((s) => ({ value: s.slug, label: s.name }))]} />
      </div>

      {q.error && <div className="mt-6"><ErrorBox>{q.error}</ErrorBox></div>}
      {q.loading && <div className="mt-10 flex items-center gap-2 text-white/50"><Spinner /> Loading catalogue…</div>}

      {!q.loading && works.length === 0 && (
        <div className="mt-10"><EmptyState icon={FiMusic} eyebrow="Portfolio" title="No work matches these filters" description="Try another genre or service, or browse everything." /></div>
      )}

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {works.map((w) => (
          <article key={w.id} className="overflow-hidden rounded-xl border border-white/10 bg-[#141414]">
            {w.coverImageUrl && (
              <Link to={`/music/work/${w.id}`}>
                <img src={w.coverImageUrl} alt={w.title} className="h-44 w-full object-cover" loading="lazy" />
              </Link>
            )}
            <div className="space-y-3 p-5">
              <div className="flex flex-wrap gap-2">
                {w.genre?.name && <span className="rounded border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-white/60">{w.genre.name}</span>}
                {w.service?.name && <span className="rounded border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-white/60">{w.service.name}</span>}
              </div>
              <h2 className="text-lg font-black"><Link to={`/music/work/${w.id}`} className="hover:text-[#e10613]">{w.title}</Link></h2>
              {w.description && <p className="text-sm leading-relaxed text-white/50">{w.description}</p>}
              <MediaPlayer work={w} />
              <Link to={`/music/work/${w.id}`} className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#e10613]">
                View details <FiArrowRight />
              </Link>
            </div>
          </article>
        ))}
      </div>

      {meta && meta.pages > 1 && <div className="mt-8"><Pager meta={meta} onPage={setPage} /></div>}
    </div>
  );
}
