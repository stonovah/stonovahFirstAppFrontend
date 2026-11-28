import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight, FiCheck } from 'react-icons/fi';
import { publishingApi } from '../../api/publishing';
import { usePubConfig, usePubLoad } from '../admin/publishing/pubLive';
import { Eyebrow, Heading, Card, Img, Loading, ErrorLine, Breadcrumb, mono } from '../admin/publishing/pubUi';
import { Reveal, SectionHead, EmptyState } from './pubBits';
import { SERVICE_ROUTES } from './pubForms';
import IntakeForm from './IntakeForm';

const step = (title, body) => ({ title, body });

function SamplesGallery() {
  const { data } = usePubLoad(() => publishingApi.samples(), []);
  const [cat, setCat] = useState('ALL');
  const tabs = [['ALL', 'All works'], ['COVER', 'Covers'], ['INTERIOR', 'Interior layouts'], ['PRINT', 'Print & binding']];
  if (!data?.length) return null;
  const shown = cat === 'ALL' ? data : data.filter((s) => s.category === cat);
  return (
    <section className="mx-auto max-w-7xl px-6 py-16">
      <SectionHead eyebrow="Our work" title="Design portfolio" right={
        <div className="flex flex-wrap gap-2">
          {tabs.map(([k, l]) => (
            <button key={k} type="button" onClick={() => setCat(k)} className={`cursor-pointer rounded-md px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider ${cat === k ? 'bg-red-600 text-white' : 'bg-white/5 text-white/60 hover:text-white'}`}>{l}</button>
          ))}
        </div>} />
      {shown.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {shown.map((s) => (
            <Card key={s.id} className="overflow-hidden">
              <Img src={s.imageUrl} alt={s.title} className="aspect-4/5 w-full object-cover" />
            <div className="p-4">
                <p className="font-bold">{s.title}</p>
                {s.clientLabel && <p className="mt-0.5 text-xs text-white/50">{s.clientLabel}</p>}
                {s.detail && <p className="mt-2 text-[11px] leading-relaxed text-white/40">{s.detail}</p>}
              </div>
            </Card>
          ))}
        </div>
      ) : <EmptyState title="Nothing in this category yet" />}
    </section>
  );
}

function ServicePage({ serviceType, cardKey, headline, intro, steps, extra }) {
  const { config, error: cfgError } = usePubConfig();
  const services = usePubLoad(() => publishingApi.services(), []);
  const card = services.data?.find((c) => c.key === cardKey);
  const others = (services.data || []).filter((c) => c.key !== cardKey);
  const hours = config?.sla?.reviewHours;

  return (
    <>
      <section className="mx-auto max-w-7xl px-6 pt-8">
        <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Publishing', to: '/publishing' }, { label: card?.name ?? 'Service' }]} />
        <div className="mt-10 max-w-4xl space-y-6">
          <Eyebrow>{card ? `${card.desk} // ${card.kicker}` : 'Publishing desk'}</Eyebrow>
          <Heading>{headline}</Heading>
          <p className="max-w-2xl text-base leading-relaxed text-white/60">{card?.summary ?? intro}</p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-xs font-semibold text-white/70">
            {['Your submission is kept confidential', hours ? `We reply within ${hours} hours` : 'We reply promptly', 'A quote or a meeting, your choice'].map((t) => (
              <li key={t} className="flex items-center gap-2"><FiCheck className="text-red-500" />{t}</li>
            ))}
          </ul>
        </div>
      </section>

      {config && (
        <section className="mx-auto max-w-7xl px-6 py-16">
          <SectionHead eyebrow="Process" title="How it works" />
          <div className={`grid gap-4 sm:grid-cols-2 ${steps(config).length > 5 ? 'lg:grid-cols-3' : 'lg:grid-cols-5'}`}>
            {steps(config).map((s, i) => (
              <Reveal key={s.title} delay={i * 0.05}>
                <Card className="h-full p-5">
                  <p className={`text-4xl font-black ${i === 0 ? 'text-[#e10613]' : 'text-white/[0.14]'}`}>{String(i + 1).padStart(2, '0')}</p>
                  <h3 className="mt-3 font-bold">{s.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-white/55">{s.body}</p>
                </Card>
              </Reveal>
            ))}
          </div>
        </section>
      )}

      {extra}

      <section id="brief" className="mx-auto max-w-4xl scroll-mt-24 px-6 py-8">
        <Card className="border-t-2 border-t-red-600 p-6 sm:p-9">
          <p className={`${mono} text-red-400`}>Brief</p>
          <h2 className="mt-2 text-3xl font-black tracking-tight">{card ? `Request ${card.name}` : 'Send your brief'}</h2>
          <p className="mb-8 mt-2 text-sm text-white/55">Tell us about your book. Our editorial team reviews every submission and replies with a quote or a meeting invitation.</p>
          {!config && !cfgError && <Loading />}
          <ErrorLine>{cfgError}</ErrorLine>
          {config && <IntakeForm service={serviceType} config={config} />}
        </Card>
      </section>

      {others.length > 0 && (
        <section className="mx-auto max-w-7xl px-6 py-16">
          <SectionHead eyebrow="Ecosystem" title="Other publishing services" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {others.map((c) => (
              <Link key={c.key} to={SERVICE_ROUTES[c.key] ?? '/publishing'} className="group rounded-xl border border-white/[0.07] bg-[#161616] p-5 transition-colors hover:border-white/25">
                <p className={`${mono} text-red-400`}>{c.desk}</p>
                <h3 className="mt-2 text-lg font-bold">{c.name}</h3>
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-white/50">{c.summary}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-white/70 group-hover:text-white">Explore <FiArrowRight /></span>
              </Link>
            ))}
          </div>
        </section>
      )}
      <ErrorLine>{services.error}</ErrorLine>
    </>
  );
}

export const GhostwritingPage = () => (
  <ServicePage serviceType="GHOSTWRITING" cardKey="GHOSTWRITING"
    headline={<>We write the book for you. <span className="text-[#e10613]">In your voice.</span></>}
    intro="Turn your story, expertise or idea into a finished manuscript without writing a single line."
    steps={(c) => [
      step('Fill in the form', 'Share your premise, working notes, draft fragments, or a broad concept.'),
      step('We review', `Our editorial team reviews your brief within ${c.sla.reviewHours} hours.`),
      step('Quote or meeting', 'Receive an itemised quote, or book a discovery call, whichever you prefer.'),
      step('We agree', 'Scope, milestones and the delivery schedule are confirmed in writing.'),
      step('Writing begins', 'Your writer starts, with regular check-ins until the manuscript is complete.'),
    ]} />
);

export const IdeaToBookPage = () => (
  <ServicePage serviceType="IDEA_TO_BOOK" cardKey="IDEA_TO_BOOK"
    headline={<>From raw idea to <span className="text-[#e10613]">finished book.</span></>}
    intro="One team takes you from a first idea to a finished book."
    steps={(c) => [
      step('Submit', 'Tell us where you are today and what you want your finished book to look like.'),
      step('We review', `Our editorial team assesses your brief within ${c.sla.reviewHours} hours.`),
      step('Proposal or meeting', 'Receive a tailored scope, or join a discovery call.'),
      step('Agree a plan', 'Milestones and deliverables are confirmed in your quote.'),
      step('We produce', 'Writing support, editing, design and the other services you chose.'),
      step('We deliver', 'Your finished files and the services set out in your quote.'),
    ]} />
);

export const EditingPage = () => (
  <ServicePage serviceType="EDITING" cardKey="EDITING"
    headline={<>Precision editing. <span className="text-[#e10613]">Your voice, intact.</span></>}
    intro="Developmental editing, copy editing and proofreading for your manuscript."
    steps={(c) => [
      step('Submit', 'Send your manuscript, word count, genre and target turnaround.'),
      step('Review and quotation', `We examine your submission and reply within ${c.sla.reviewHours} hours.`),
      step('You agree', 'Confirm the scope and the editorial schedule.'),
      step('We edit', 'Your editor works through the manuscript at the tier you chose.'),
      step('Tracked changes', 'Your manuscript comes back with tracked changes and a summary.'),
      step('Follow-up', 'Talk through the changes with your editor.'),
    ]} />
);

export const BookDesignPage = () => (
  <ServicePage serviceType="BOOK_DESIGN" cardKey="BOOK_DESIGN"
    headline={<>Book design that <span className="text-[#e10613]">commands attention.</span></>}
    intro="Cover design and interior typesetting for print and digital."
    extra={<SamplesGallery />}
    steps={(c) => [
      step('Submit your brief', 'Share your title, manuscript, trim size, format and any visual inspiration.'),
      step('Quote and direction', `We review your brief within ${c.sla.reviewHours} hours and send a quote.`),
      step('Concepts', 'Our designers present cover and interior directions.'),
      step('Refinements', 'Revisions until you are happy with the result.'),
      step('Final files', 'Print-ready and ebook files, as set out in your quote.'),
    ]} />
);