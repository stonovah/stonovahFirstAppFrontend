import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FiArrowRight, FiBookOpen, FiDownload, FiShield } from 'react-icons/fi';
import { publishingApi } from '../../api/publishing';
import { usePubLoad, fmtKobo, fmtBytes, fmtDate } from '../admin/publishing/pubLive';
import { Eyebrow, Card, Btn, LinkBtn, Modal, Loading, ErrorLine, Breadcrumb, mono } from '../admin/publishing/pubUi';
import { Reveal, SectionHead } from './pubBits';
import { BookCard, Cover } from './storeBits';

function SampleReader({ slug, open, onClose }) {
  const { data, loading, error } = usePubLoad(() => (open ? publishingApi.store.sample(slug) : Promise.resolve(null)), [slug, open]);
  return (
    <Modal open={open} onClose={onClose} width="max-w-2xl">
      <div className="border-b border-white/10 bg-gradient-to-r from-red-600/15 to-transparent px-7 pb-5 pt-7">
        <p className={`${mono} text-red-400`}>Free sample</p>
        <h2 className="mt-1 pr-10 text-2xl font-black">{data?.title ?? 'Sample'}</h2>
        {data && <p className="mt-1 text-xs text-white/50">{data.authorName}</p>}
      </div>
      <div className="p-7 pt-5">
        <div className="max-h-[60vh] overflow-y-auto rounded-xl border border-white/[0.06] bg-black/30 p-5">
          {loading && <Loading />}
          <ErrorLine>{error}</ErrorLine>
          {data && <p className="whitespace-pre-line font-serif text-[15px] leading-8 text-white/80">{data.sampleText}</p>}
        </div>
      </div>
    </Modal>
  );
}

export default function BookDetail() {
  const { slug } = useParams();
  const { data: b, loading, error } = usePubLoad(() => publishingApi.store.book(slug), [slug]);
  const related = usePubLoad(() => publishingApi.store.related(slug), [slug]);
  const [reading, setReading] = useState(false);

  if (loading && !b) return <Loading />;
  if (error || !b) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-24 text-center">
        <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-full border border-red-500/30 bg-red-500/10"><FiBookOpen className="text-2xl text-red-400" /></div>
        <ErrorLine>{error || 'This book is not available.'}</ErrorLine>
        <Link to="/publishing/store" className="mt-6 inline-block text-xs font-bold uppercase tracking-wider text-white/60 underline underline-offset-4 hover:text-white">Back to the store</Link>
      </div>
    );
  }

  const facts = [
    ['Genre', b.genre], ['Language', b.language], ['Pages', b.pageCount], ['Words', b.wordCount?.toLocaleString('en-NG')],
    ['ISBN', b.isbn], ['Published', b.publishedAt && fmtDate(b.publishedAt)],
  ].filter(([, v]) => v);
  const intro = b.blurb || (b.description ? b.description.split('\n')[0] : '');
  const formats = (b.formats || []).map((f) => `${f.format} · ${fmtBytes(f.sizeBytes)}`);

  return (
    <>
      <section className="relative overflow-hidden border-b border-white/[0.06]">
        <div className="pointer-events-none absolute -left-40 -top-32 h-[28rem] w-[28rem] rounded-full bg-red-600/15 blur-[140px]" />
        <div className="pointer-events-none absolute right-0 top-1/2 h-80 w-80 rounded-full bg-white/[0.04] blur-[120px]" />
        <div className="relative mx-auto max-w-7xl px-6 pb-16 pt-10">
          <Breadcrumb items={[{ label: 'Publishing', to: '/publishing' }, { label: 'Ebook store', to: '/publishing/store' }, { label: b.title }]} />
          <div className="mt-10 grid gap-12 lg:grid-cols-[340px_1fr] lg:items-center">
            <div className="relative mx-auto w-full max-w-85">
              <div className="absolute -inset-6 rounded-[2rem] bg-red-600/15 blur-3xl" />
              <Cover src={b.coverUrl} alt={b.title} className="relative rounded-2xl border border-white/10 shadow-[0_35px_90px_-35px_rgba(0,0,0,0.95)]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                {b.genre && <span className="rounded-full border border-red-500/30 bg-red-500/10 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-red-300">{b.genre}</span>}
                <span className={`${mono} text-white/40`}>Digital ebook</span>
              </div>
              <h1 className="mt-5 text-5xl font-black leading-[1.02] tracking-tight md:text-6xl">{b.title}</h1>
              {b.subtitle && <p className="mt-3 text-lg text-white/55">{b.subtitle}</p>}
              <p className="mt-4 text-sm text-white/60">
                By {b.author.slug ? <Link to={`/publishing/store/authors/${b.author.slug}`} className="font-bold text-white underline-offset-4 hover:underline">{b.author.name}</Link> : <b className="text-white">{b.author.name}</b>}
              </p>
              {intro && <p className="mt-5 max-w-2xl text-sm leading-relaxed text-white/55">{intro}</p>}
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <p className="text-4xl font-black">{fmtKobo(b.priceKobo)}</p>
                <span className="h-10 w-px bg-white/10" />
                <div className="flex flex-wrap gap-3">
                  <LinkBtn to={`/publishing/store/checkout/${b.slug}`} className="px-7 py-4">Buy now <FiArrowRight /></LinkBtn>
                  {b.hasSample && <Btn variant="outline" onClick={() => setReading(true)} className="px-7 py-4"><FiBookOpen /> Read free sample</Btn>}
                </div>
              </div>
              <div className="mt-7 flex flex-wrap gap-x-7 gap-y-3 text-xs text-white/45">
                <span className="inline-flex items-center gap-2"><FiDownload className="text-red-500" /> Instant download</span>
                <span className="inline-flex items-center gap-2"><FiShield className="text-red-500" /> Secure Paystack checkout</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid gap-12 lg:grid-cols-[1fr_340px]">
          <div className="space-y-12">
            {b.description && (
              <div>
                <Eyebrow>About this book</Eyebrow>
                <p className="mt-5 max-w-3xl whitespace-pre-line font-serif text-base leading-8 text-white/70">{b.description}</p>
              </div>
            )}
            {facts.length > 0 && (
              <div>
                <p className={`${mono} text-white/40`}>Book details</p>
                <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {facts.map(([k, v]) => (
                    <div key={k} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
                      <dt className={`${mono} text-white/35`}>{k}</dt>
                      <dd className="mt-2 font-bold">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            {b.author.bio && (
              <Card className="overflow-hidden p-0">
                <div className="h-1 bg-gradient-to-r from-[#e10613] via-red-500/40 to-transparent" />
                <div className="p-6">
                  <p className={`${mono} text-white/40`}>About the author</p>
                  <div className="mt-5 flex gap-5">
                    {b.author.photoUrl && <img src={b.author.photoUrl} alt={b.author.name} className="h-16 w-16 shrink-0 rounded-2xl border border-white/10 object-cover" />}
                    <div>
                      <p className="text-lg font-black">{b.author.name}</p>
                      <p className="mt-2 line-clamp-4 text-sm leading-relaxed text-white/60">{b.author.bio}</p>
                      {b.author.slug && <Link to={`/publishing/store/authors/${b.author.slug}`} className="mt-3 inline-block text-[11px] font-bold uppercase tracking-wider text-red-400 hover:text-red-300">See all titles →</Link>}
                    </div>
                  </div>
                </div>
              </Card>
            )}
          </div>
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <Card className="overflow-hidden p-0">
              <div className="bg-gradient-to-br from-[#e10613] to-[#7d040b] p-6">
                <p className={`${mono} text-white/70`}>What you get</p>
                <p className="mt-3 text-xl font-black">One ebook, yours to keep.</p>
              </div>
              <div className="space-y-5 p-6">
                <div>
                  <p className={`${mono} text-white/40`}>Available formats</p>
                  <div className="mt-3 space-y-2">
                    {formats.map((f) => <div key={f} className="rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2.5 text-sm font-semibold">{f}</div>)}
                  </div>
                </div>
                <p className="flex items-start gap-2 border-t border-white/[0.07] pt-5 text-xs leading-relaxed text-white/50">
                  <FiShield className="mt-0.5 shrink-0 text-red-500" />
                  Your download link works for {b.delivery.windowHours} hours and up to {b.delivery.maxDownloads} downloads. You can request a fresh link later. For your personal use.
                </p>
                <LinkBtn to={`/publishing/store/checkout/${b.slug}`} className="w-full">Continue to checkout <FiArrowRight /></LinkBtn>
              </div>
            </Card>
          </aside>
        </div>
      </section>

      {related.data?.length > 0 && (
        <section className="mx-auto max-w-7xl px-6 pb-24">
          <SectionHead eyebrow="Keep reading" title="You may also like" sub="More titles picked from the same shelf." />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.data.map((r, i) => <Reveal key={r.id} delay={Math.min(i, 6) * 0.04} className="h-full"><BookCard b={r} /></Reveal>)}
          </div>
        </section>
      )}

      <SampleReader slug={slug} open={reading} onClose={() => setReading(false)} />
    </>
  );
}
