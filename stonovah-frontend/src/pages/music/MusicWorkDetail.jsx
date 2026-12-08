import { Link, useParams } from 'react-router-dom';
import { FiArrowLeft, FiMusic } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { musicApi } from '../../api/music';
import { container, LinkButton, ErrorBox, EmptyState, Spinner } from '../talent/publicKit';
import { Chip, MediaPlayer, pretty } from './musicBits';

export default function MusicWorkDetail() {
  const { id } = useParams();
  const q = useLoad(() => musicApi.workItem(id), [id]);
  const work = q.data;
  const notFound = Boolean(q.error) && /not found/i.test(q.error);

  if (q.loading && !work) {
    return <div className={`${container} flex items-center gap-2 py-20 text-white/50`}><Spinner /> Loading work…</div>;
  }

  if (notFound || (!q.loading && !q.error && !work)) {
    return (
      <div className={`${container} py-16`}>
        <EmptyState
          icon={FiMusic}
          eyebrow="Portfolio"
          title="Work not found"
          description="This piece may have been moved or is no longer available."
        />
        <div className="mt-6">
          <LinkButton to="/music/work" variant="ghost">Back to portfolio</LinkButton>
        </div>
      </div>
    );
  }

  if (q.error) {
    return <div className={`${container} py-16`}><ErrorBox>{q.error}</ErrorBox></div>;
  }

  if (!work) return null;

  return (
    <div className={`${container} py-12`}>
      <Link to="/music/work" className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#e10613]">
        <FiArrowLeft /> All work
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1.25fr_0.75fr]">
        <div>
          {work.coverImageUrl ? (
            <img src={work.coverImageUrl} alt={work.title} className="w-full rounded-xl border border-white/10 object-cover" />
          ) : (
            <div className="grid min-h-56 place-items-center rounded-xl border border-white/10 bg-gradient-to-br from-[#1a1a1a] to-[#0d0d0d] text-[#e10613]">
              <FiMusic size={48} />
            </div>
          )}

          <div className="mt-7 flex flex-wrap gap-2">
            {work.genre?.name && <Chip>{work.genre.name}</Chip>}
            {work.mediaType && <Chip>{pretty(work.mediaType)}</Chip>}
          </div>

          <h1 className="mt-4 text-4xl font-black tracking-tight sm:text-5xl">{work.title}</h1>
          {work.description && <p className="mt-5 whitespace-pre-line text-base leading-relaxed text-white/60">{work.description}</p>}

          <section className="mt-9">
            <h2 className="text-xl font-black">{work.mediaType === 'VIDEO' ? 'Watch' : 'Listen'}</h2>
            <div className="mt-4 rounded-xl border border-white/10 bg-[#141414] p-4">
              {work.mediaUrl ? (
                <MediaPlayer work={work} />
              ) : (
                <p className="text-sm text-white/45">Media for this piece is not available right now.</p>
              )}
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <div className="rounded-xl border border-white/10 bg-[#141414] p-5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e10613]">Details</p>
            <dl className="mt-4 space-y-3 text-sm">
              {work.genre?.name && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-white/40">Genre</dt>
                  <dd className="text-right font-bold">{work.genre.name}</dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-3">
                <dt className="text-white/40">Format</dt>
                <dd className="text-right font-bold">{pretty(work.mediaType)}</dd>
              </div>
            </dl>
          </div>

          {work.service?.slug && (
            <div className="rounded-xl border border-white/10 bg-[#141414] p-5">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-white/50">Service</p>
              <Link to={`/music/services/${work.service.slug}`} className="mt-3 block text-base font-black text-white hover:text-[#e10613]">
                {work.service.name}
              </Link>
              <p className="mt-2 text-xs leading-relaxed text-white/45">See how we can create something like this with you.</p>
            </div>
          )}

          <div className="rounded-xl border border-white/10 bg-[#141414] p-5">
            <p className="text-sm font-bold">Want something similar?</p>
            <p className="mt-2 text-xs leading-relaxed text-white/50">Tell us about your project and the music team will map out the next step.</p>
            <div className="mt-4">
              <LinkButton to="/music/request" className="w-full">Start a project</LinkButton>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
