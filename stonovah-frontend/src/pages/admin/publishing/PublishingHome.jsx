import React from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight, FiBookOpen } from 'react-icons/fi';
import { publishingApi } from '../../../api/publishing';
import { usePubConfig, usePubLoad, fmtKobo } from './pubLive';
import { Eyebrow, Heading, LinkBtn, Loading, ErrorLine, Card, Img, mono } from './pubUi';
import { Reveal, SectionHead } from '../../publishing/pubBits';
import { SERVICE_ROUTES } from '../../publishing/pubForms';

export default function PublishingHome() {
  const { config, error: cfgError, loading } = usePubConfig();
  const services = usePubLoad(() => publishingApi.services(), []);
  const featured = usePubLoad(() => publishingApi.featured(), []);
  const books = featured.data?.books ?? [];

  if (loading) return <Loading />;
  if (cfgError || !config) return <div className="mx-auto max-w-3xl px-6 py-20"><ErrorLine>{cfgError || 'Could not load this page.'}</ErrorLine></div>;
  const { hero, banner, stats, sla } = config;

  return (
    <>
      <section className="mx-auto max-w-7xl px-6 pb-16 pt-20">
        <div className="max-w-4xl space-y-6">
          <Eyebrow>{hero.eyebrow}</Eyebrow>
          <Heading>{hero.headline}</Heading>
          <p className="max-w-2xl text-base leading-relaxed text-white/60">{hero.subtext}</p>
          <div className="flex flex-wrap gap-3">
            <LinkBtn to="/publishing/request">{hero.primaryCtaLabel} <FiArrowRight /></LinkBtn>
            <LinkBtn to="/publishing/store" variant="outline">{hero.secondaryCtaLabel}</LinkBtn>
          </div>
          {(stats.liveTitles > 0 || stats.activeAuthors > 0) && (
            <dl className="flex gap-10 pt-6">
              {stats.liveTitles > 0 && <div><dd className="text-4xl font-black">{stats.liveTitles}</dd><dt className={`${mono} mt-1 text-white/40`}>Titles in the store</dt></div>}
              {stats.activeAuthors > 0 && <div><dd className="text-4xl font-black">{stats.activeAuthors}</dd><dt className={`${mono} mt-1 text-white/40`}>Authors published</dt></div>}
            </dl>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-16">
        <SectionHead eyebrow="Disciplines" title="End-to-end publishing solutions" sub="Modular services for authors, executives and storytellers at every stage." />
        <ErrorLine>{services.error}</ErrorLine>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {(services.data ?? []).map((c, i) => (
            <Reveal key={c.key} delay={i * 0.05}>
              <Link to={SERVICE_ROUTES[c.key] ?? '/publishing'} className="group flex h-full flex-col rounded-xl border border-white/[0.07] bg-[#161616] p-6 transition-colors hover:border-white/25">
                <p className={`${mono} text-red-400`}>{c.desk}</p>
                <h3 className="mt-3 text-xl font-bold">{c.name}</h3>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-white/55">{c.summary}</p>
                <span className="mt-5 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-white/70 group-hover:text-white">Explore {c.name} <FiArrowRight /></span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-16">
        <SectionHead eyebrow="The publishing process" title="From first conversation to final page" />
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ['Tell us about your book', 'Share your premise, sample chapters, or a broad concept, with your timeline and target audience.'],
            ['We send a quote or set a meeting', `Our editorial team reviews your submission within ${sla.reviewHours} hours, then prepares an itemised quote or schedules a discovery call.`],
            ['We get to work', 'With the terms agreed and the milestones set, your project starts and you are kept informed at every stage.'],
          ].map(([t, b], i) => (
            <Reveal key={t} delay={i * 0.08}>
              <Card className="h-full p-6">
                <p className={`text-5xl font-black ${i === 0 ? 'text-[#e10613]' : 'text-white/[0.14]'}`}>{String(i + 1).padStart(2, '0')}</p>
                <h3 className="mt-4 text-lg font-bold">{t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/55">{b}</p>
              </Card>
            </Reveal>
          ))}
        </div>
      </section>

      {books.length > 0 && (
        <section className="mx-auto max-w-7xl px-6 py-16">
          <SectionHead eyebrow="Curated from our catalogue" title="Featured titles in the ebook store"
            right={<Link to="/publishing/store" className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-white/70 hover:text-white">Browse the store <FiArrowRight /></Link>} />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {books.map((b) => (
              <Link key={b.id} to={`/publishing/store/books/${b.slug}`} className="group overflow-hidden rounded-xl border border-white/[0.07] bg-[#161616] transition-colors hover:border-white/25">
                <div className="relative">
                  {b.coverUrl ? <Img src={b.coverUrl} alt={b.title} className="aspect-2/3 w-full object-cover" /> : <div className="flex aspect-2/3 items-center justify-center bg-white/4"><FiBookOpen className="text-4xl text-white/20" /></div>}
                  {b.badge && <span className={`${mono} absolute left-3 top-3 rounded bg-red-600 px-2 py-1 text-[9px] text-white`}>{b.badge}</span>}
                </div>
                <div className="p-4">
                  <p className="line-clamp-2 font-bold">{b.title}</p>
                  <p className="mt-1 text-xs text-white/50">{b.authorName}</p>
                  <p className="mt-3 text-sm font-black">{fmtKobo(b.priceKobo)}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto max-w-7xl px-6 py-16">
        <Card className="grid gap-6 border-red-600/20 p-8 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <Eyebrow>Are you an author?</Eyebrow>
            <h2 className="mt-3 text-2xl font-black tracking-tight">Sell your finished book in the Stonovah ebook store</h2>
            <p className="mt-2 max-w-xl text-sm text-white/55">Upload your book, set your price and keep {Math.round((1 - config.selling.commissionRate) * 10000) / 100}% of every sale.</p>
          </div>
          <LinkBtn to="/publishing/sell" variant="outline">Sell a book <FiArrowRight /></LinkBtn>
        </Card>
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-8 pt-8">
        <div className="rounded-2xl border border-red-600/25 bg-linear-to-br from-red-600/12 to-transparent p-10">
          {banner.eyebrow && <Eyebrow>{banner.eyebrow}</Eyebrow>}
          <h2 className="mt-3 text-3xl font-black tracking-tight md:text-4xl">{banner.headline}</h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/60">{banner.body}</p>
          <div className="mt-6"><LinkBtn to="/publishing/request">{banner.ctaLabel} <FiArrowRight /></LinkBtn></div>
        </div>
      </section>
    </>
  );
}