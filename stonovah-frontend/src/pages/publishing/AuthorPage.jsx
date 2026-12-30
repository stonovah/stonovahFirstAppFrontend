import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { FiGlobe, FiLinkedin, FiMail, FiMessageCircle, FiTwitter, FiSend } from 'react-icons/fi';
import { publishingApi } from '../../api/publishing';
import { usePubLoad } from '../admin/publishing/pubLive';
import { Loading, ErrorLine, Breadcrumb, mono } from '../admin/publishing/pubUi';
import { SectionHead, EmptyState, Reveal } from './pubBits';
import { BookCard } from './storeBits';

export default function AuthorPage() {
  const { slug } = useParams();
  const { data: a, loading, error } = usePubLoad(() => publishingApi.store.author(slug), [slug]);

  if (loading && !a) return <Loading />;
  if (error || !a) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-24 text-center">
        <ErrorLine>{error || 'Author not found.'}</ErrorLine>
        <Link to="/publishing/store" className="mt-6 inline-block text-xs font-bold uppercase tracking-wider text-white/60 underline underline-offset-4 hover:text-white">Back to the store</Link>
      </div>
    );
  }

  const links = [
    a.website && [FiGlobe, 'Website', a.website],
    a.xHandle && [FiTwitter, `@${a.xHandle}`, `https://x.com/${a.xHandle}`],
    a.linkedin && [FiLinkedin, 'LinkedIn', a.linkedin],
    a.newsletter && [FiSend, 'Newsletter', a.newsletter],
    a.publicEmail && [FiMail, a.publicEmail, `mailto:${a.publicEmail}`],
    a.whatsapp && [FiMessageCircle, 'WhatsApp', `https://wa.me/${a.whatsapp.replace(/[^\d]/g, '')}`],
  ].filter(Boolean);

  return (
    <>
      <section className="relative overflow-hidden border-b border-white/[0.06]">
        <div className="pointer-events-none absolute -left-32 -top-40 h-96 w-96 rounded-full bg-red-600/15 blur-[130px]" />
        <div className="relative mx-auto max-w-7xl px-6 pb-16 pt-10">
          <Breadcrumb items={[{ label: 'Publishing', to: '/publishing' }, { label: 'Ebook store', to: '/publishing/store' }, { label: a.name }]} />
          <div className="mt-10 grid gap-9 md:grid-cols-[200px_1fr] md:items-center">
            <div className="relative mx-auto w-44">
              <div className="absolute -inset-3 rounded-[2rem] bg-red-600/20 blur-2xl" />
              {a.photoUrl
                ? <img src={a.photoUrl} alt={a.name} className="relative h-44 w-44 rounded-[1.75rem] border border-white/10 object-cover shadow-2xl shadow-black/60" />
                : <div className="relative flex h-44 w-44 items-center justify-center rounded-[1.75rem] border border-white/10 bg-white/5 text-6xl font-black text-red-500 shadow-2xl shadow-black/60">{a.name?.[0]}</div>}
            </div>
            <div>
              <p className={`${mono} text-red-400`}>Meet the author</p>
              <h1 className="mt-4 text-5xl font-black leading-tight tracking-tight md:text-6xl">{a.name}</h1>
              {a.bio && <p className="mt-5 max-w-2xl whitespace-pre-line text-sm leading-relaxed text-white/60">{a.bio}</p>}
              {links.length > 0 && (
                <div className="mt-7 flex flex-wrap gap-2">
                  {links.map(([I, label, href]) => (
                    <a key={href} href={href} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-2 text-xs font-semibold text-white/65 transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-white"><I />{label}</a>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-24 pt-16">
        <SectionHead eyebrow="Catalogue" title={`Titles by ${a.name}`} sub={`${a.books.length} title${a.books.length === 1 ? '' : 's'} in the store.`} />
        {a.books.length
          ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{a.books.map((b, i) => <Reveal key={b.id} delay={Math.min(i, 6) * 0.04} className="h-full"><BookCard b={b} /></Reveal>)}</div>
          : <EmptyState title="No titles in the store right now" message="New books are added regularly. Check back soon." />}
      </section>
    </>
  );
}
