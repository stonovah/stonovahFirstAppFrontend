import React from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight, FiArrowDown } from 'react-icons/fi';
import { publishingApi } from '../../api/publishing';
import { usePubConfig, usePubLoad } from '../admin/publishing/pubLive';
import { Eyebrow, Heading, Card, Loading, ErrorLine, Breadcrumb, mono } from '../admin/publishing/pubUi';
import { SERVICE_ROUTES } from './pubForms';
import IntakeForm from './IntakeForm';

export default function PublishingRequestHub() {
  const { config, error: cfgError } = usePubConfig();
  const services = usePubLoad(() => publishingApi.services(), []);

  return (
    <>
      <section className="mx-auto max-w-7xl px-6 pt-8">
        <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Publishing', to: '/publishing' }, { label: 'Request a service' }]} />
        <div className="mt-10 max-w-3xl space-y-5">
          <Eyebrow>Publishing intake and services</Eyebrow>
          <Heading>Select a publishing service</Heading>
          <p className="text-base leading-relaxed text-white/60">Choose a publishing desk below to explore its packages, or share your manuscript details if you need guidance.</p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-12">
        <ErrorLine>{services.error}</ErrorLine>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {(services.data ?? []).map((c) => (
            <Link key={c.key} to={SERVICE_ROUTES[c.key] ?? '/publishing'} className="group flex flex-col rounded-xl border border-white/[0.07] bg-[#161616] p-6 transition-colors hover:border-white/25">
              <div className="flex items-start justify-between"><p className={`${mono} text-red-400`}>{c.kicker}</p><p className={`${mono} text-white/30`}>{c.desk}</p></div>
              <h3 className="mt-4 text-xl font-bold">{c.name}</h3>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-white/55">{c.summary}</p>
              <span className="mt-5 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-white/70 group-hover:text-white">Explore {c.name} <FiArrowRight /></span>
            </Link>
          ))}
        </div>

        <a href="#custom-intake" className="mt-8 flex items-center justify-between gap-4 rounded-xl border border-white/[0.07] bg-white/4 p-5 hover:border-white/25">
          <div><p className="font-bold">Not sure which service you need?</p><p className="text-xs text-white/50">Tell us about your book and our editorial desk will map your path.</p></div>
          <span className="inline-flex shrink-0 items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider text-red-400">Open custom intake <FiArrowDown /></span>
        </a>
      </section>

      <section id="custom-intake" className="mx-auto max-w-4xl scroll-mt-24 px-6 py-8">
        <Card className="border-t-2 border-t-red-600 p-6 sm:p-9">
          <p className={`${mono} text-red-400`}>Editorial intake</p>
          <h2 className="mt-2 text-3xl font-black tracking-tight">Tell us about your book</h2>
          <p className="mb-8 mt-2 text-sm text-white/55">Not certain where your manuscript fits? Share your premise and our editorial desk will recommend the right pathway{config ? ` within ${config.sla.reviewHours} hours` : ''}.</p>
          {!config && !cfgError && <Loading />}
          <ErrorLine>{cfgError}</ErrorLine>
          {config && <IntakeForm service="GENERAL" config={config} />}
        </Card>
      </section>
    </>
  );
}