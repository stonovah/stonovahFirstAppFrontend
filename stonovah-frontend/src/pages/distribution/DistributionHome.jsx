import { useState } from 'react';
import { FiArrowRight, FiChevronDown, FiClock, FiLayers, FiSend, FiUsers } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { distributionApi } from '../../api/distribution';
import { container, LinkButton, ErrorBox, EmptyState, Spinner } from '../talent/publicKit';
import { asArray, SmartLink } from './distributionBits';

function Accordion({ faqs, open, onOpen }) {
  return (
    <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#141414]">
      {faqs.map((faq) => {
        const isOpen = open === faq.id;
        return (
          <div key={faq.id}>
            <button type="button" onClick={() => onOpen(isOpen ? null : faq.id)} className="flex w-full items-center justify-between gap-4 p-5 text-left">
              <span className="font-bold">{faq.question}</span>
              <FiChevronDown className={`shrink-0 text-white/40 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && <p className="whitespace-pre-line px-5 pb-5 text-sm leading-relaxed text-white/60">{faq.answer}</p>}
          </div>
        );
      })}
    </div>
  );
}

export default function DistributionHome() {
  const q = useLoad(async () => {
    const [page, workTypes, faqs, partners] = await Promise.all([
      distributionApi.page(),
      distributionApi.workTypes(),
      distributionApi.faqs(),
      distributionApi.partners(),
    ]);
    return { page, workTypes, faqs, partners };
  }, []);
  const [openFaq, setOpenFaq] = useState(null);
  const data = q.data;
  const page = data?.page || {};
  const hero = page.hero || {};
  const how = page.howItWorks || {};
  const unfinished = page.unfinished || {};
  const closing = page.closingCta || {};
  const workTypes = asArray(data?.workTypes);
  const faqs = asArray(data?.faqs);
  const partners = asArray(data?.partners);
  const heroLinks = [hero.primaryCta, hero.secondaryCta].filter((cta) => cta?.label && cta?.href);

  return (
    <>
      <section className="border-b border-white/10 bg-gradient-to-b from-[#1a0204] to-black">
        <div className={`${container} grid gap-10 py-16 sm:py-24 lg:grid-cols-[1.15fr_0.85fr] lg:items-center`}>
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-[#e10613]">{hero.eyebrow || 'Stonovah Distribution'}</p>
            <h1 className="mt-4 max-w-3xl text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl">{hero.title || 'Get your work to the right audience.'}</h1>
            {hero.description && <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/60">{hero.description}</p>}
            <div className="mt-8 flex flex-wrap gap-3">
              {heroLinks.map((cta) => (
                <SmartLink key={`${cta.label}-${cta.href}`} href={cta.href} className={cta === hero.primaryCta ? 'inline-flex items-center justify-center rounded-lg bg-[#e10613] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#c40510]' : 'inline-flex items-center justify-center rounded-lg bg-white/10 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-white/20'}>
                  {cta.label}
                </SmartLink>
              ))}
              {!heroLinks.length && <LinkButton to="/distribution/submit">Start a submission</LinkButton>}
            </div>
          </div>
          {hero.imageUrl ? (
            <img src={hero.imageUrl} alt="" className="aspect-[4/3] w-full rounded-2xl border border-white/10 object-cover" loading="lazy" />
          ) : (
            <div className="rounded-2xl border border-white/10 bg-[#141414] p-6">
              <div className="flex items-center gap-3 text-[#e10613]"><FiLayers size={22} /><span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em]">From submission to delivery</span></div>
              <div className="mt-5 space-y-4">
                {[
                  { icon: FiSend, title: 'Tell us what you have', text: 'Share the project, its current stage and where you want it to go.' },
                  { icon: FiUsers, title: 'Meet the team', text: 'If there is a fit, pick a time to align on scope and next steps.' },
                  { icon: FiClock, title: 'Prepare and deliver', text: 'We agree the requirements, assets and delivery plan before we move.' },
                ].map(({ icon: Icon, title, text }) => (
                  <div key={title} className="flex gap-3">
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/5 text-[#e10613]"><Icon size={15} /></span>
                    <div><p className="text-sm font-bold">{title}</p><p className="mt-0.5 text-xs leading-relaxed text-white/50">{text}</p></div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <div className={`${container} space-y-16 py-14`}>
        {q.loading && <div className="flex items-center gap-2 text-sm text-white/50"><Spinner /> Loading Distribution...</div>}
        {q.error && <ErrorBox>{q.error}</ErrorBox>}

        <section id="work-types">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e10613]">What we distribute</p>
              <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">Work types</h2>
            </div>
            <LinkButton to="/distribution/submit" variant="ghost">Start a submission</LinkButton>
          </div>

          {!q.loading && workTypes.length === 0 && (
            <div className="mt-6">
              <EmptyState eyebrow="Work types" title="Submissions are not open yet" description="The team is preparing the work types. Check back shortly or contact us.">
                <LinkButton to="/distribution/submit">Try the form</LinkButton>
              </EmptyState>
            </div>
          )}

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {workTypes.map((type) => (
              <article key={type.id} className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#141414]">
                {type.imageUrl && <img src={type.imageUrl} alt="" className="h-36 w-full object-cover" loading="lazy" />}
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="text-lg font-black">{type.name}</h3>
                  {type.description && <p className="mt-2 text-sm leading-relaxed text-white/55">{type.description}</p>}
                  {asArray(type.formats).length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {asArray(type.formats).slice(0, 5).map((format) => (
                        <span key={format} className="rounded border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-white/60">{format}</span>
                      ))}
                    </div>
                  )}
                  {asArray(type.destinations).length > 0 && (
                    <p className="mt-3 text-xs text-white/40">Destinations: {asArray(type.destinations).join(', ')}</p>
                  )}
                  {asArray(type.channels).length > 0 && (
                    <p className="mt-1 text-xs text-white/40">Channels: {asArray(type.channels).map((channel) => channel.name).join(', ')}</p>
                  )}
                  <div className="mt-auto pt-5">
                    <SmartLink href={`/distribution/submit?type=${encodeURIComponent(type.slug)}`} className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#e10613]">
                      Submit this work <FiArrowRight />
                    </SmartLink>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="rounded-2xl border border-white/10 bg-[#141414] p-8 sm:p-10">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e10613]">The process</p>
          <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">{how.title || 'How it works'}</h2>
          <ol className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {asArray(how.steps).map((step, i) => (
              <li key={`${step.title}-${i}`} className="border-t border-white/10 pt-4">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e10613]">{String(i + 1).padStart(2, '0')}</span>
                <p className="mt-2 text-sm font-bold">{step.title}</p>
                {step.description && <p className="mt-1 text-xs leading-relaxed text-white/50">{step.description}</p>}
              </li>
            ))}
          </ol>
        </section>

        <section className="grid gap-6 rounded-2xl border border-white/10 bg-[#141414] p-8 sm:p-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e10613]">All stages</p>
            <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">{unfinished.title || 'Work in progress is welcome'}</h2>
            {unfinished.body && <p className="mt-3 text-sm leading-relaxed text-white/55">{unfinished.body}</p>}
          </div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {asArray(unfinished.items).map((item) => (
              <li key={item} className="rounded-lg border border-white/10 bg-black/30 px-4 py-3 text-sm text-white/70">{item}</li>
            ))}
          </ul>
        </section>

        {partners.length > 0 && (
          <section id="partners">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e10613]">Network</p>
            <h2 className="mt-2 text-2xl font-black tracking-tight">Partners</h2>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {partners.map((partner) => {
                const body = (
                  <div className="flex min-h-20 items-center justify-center rounded-xl border border-white/10 bg-[#141414] p-4 text-center">
                    {partner.logoUrl ? <img src={partner.logoUrl} alt={partner.name} className="max-h-10 max-w-full object-contain" loading="lazy" /> : <span className="text-sm font-bold text-white/75">{partner.name}</span>}
                  </div>
                );
                return partner.url
                  ? <a key={partner.id} href={partner.url} target="_blank" rel="noreferrer" title={partner.name}>{body}</a>
                  : <div key={partner.id} title={partner.name}>{body}</div>;
              })}
            </div>
          </section>
        )}

        <section id="faqs">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e10613]">FAQ</p>
              <h2 className="mt-2 text-2xl font-black tracking-tight">Questions</h2>
            </div>
          </div>
          {faqs.length === 0 ? (
            <div className="mt-6"><EmptyState eyebrow="FAQ" title="No questions published yet" description="Start a submission and ask us directly." compact><LinkButton to="/distribution/submit">Start a submission</LinkButton></EmptyState></div>
          ) : (
            <div className="mt-6"><Accordion faqs={faqs} open={openFaq} onOpen={setOpenFaq} /></div>
          )}
        </section>

        <section className="rounded-2xl border border-white/10 bg-gradient-to-r from-[#1a0204] to-[#141414] p-8 sm:p-10">
          <h2 className="text-2xl font-black tracking-tight sm:text-3xl">{closing.title || 'Ready when you are'}</h2>
          {closing.body && <p className="mt-3 max-w-2xl text-white/60">{closing.body}</p>}
          <div className="mt-6 flex flex-wrap gap-3">
            {[closing.primaryCta, closing.secondaryCta].filter((cta) => cta?.label && cta?.href).map((cta, i) => (
              <SmartLink key={`${cta.label}-${i}`} href={cta.href} className={i === 0 ? 'inline-flex items-center justify-center rounded-lg bg-[#e10613] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#c40510]' : 'inline-flex items-center justify-center rounded-lg bg-white/10 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/20'}>
                {cta.label}
              </SmartLink>
            ))}
            {!closing.primaryCta?.href && <LinkButton to="/distribution/submit">Start a submission</LinkButton>}
          </div>
        </section>
      </div>
    </>
  );
}
