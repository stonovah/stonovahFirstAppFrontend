import { Link } from 'react-router-dom';
import { FiArrowRight, FiHeadphones, FiMusic, FiMic } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { musicApi } from '../../api/music';
import { container, LinkButton, ErrorBox, EmptyState } from '../talent/publicKit';
import { asArray, asLinks, asStrings, MediaPlayer, SmartLink } from './musicBits';

export default function MusicHome() {
  const q = useLoad(async () => {
    const [landing, services, faqs] = await Promise.all([musicApi.landing(), musicApi.services(), musicApi.faqs()]);
    return { landing, services, faqs };
  }, []);
  const d = q.data;
  const hero = d?.landing?.hero || {};
  const cards = asArray(d?.landing?.choiceCards);
  const who = asStrings(d?.landing?.whoWeWorkWith);
  const featured = asArray(d?.landing?.work);
  const crossLinks = asLinks(d?.landing?.crossLinks);
  const groups = asArray(d?.services?.groups);
  const faqs = asArray(d?.faqs).slice(0, 4);

  return (
    <>
      <section className="border-b border-white/10 bg-gradient-to-b from-[#1a0204] to-black">
        <div className={`${container} grid gap-10 py-16 sm:py-24 lg:grid-cols-[1.15fr_0.85fr] lg:items-center`}>
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-[#e10613]">
              {hero.eyebrow || 'Stonovah Music'}
            </p>
            <h1 className="mt-4 max-w-3xl text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl">
              {hero.title || 'Sound, score and songs built for the screen'}
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/60">
              {hero.subtitle || hero.description || 'From the first idea to the final master, our music team works with artists, producers and filmmakers across the continent and the diaspora.'}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton to={hero.ctaHref || '/music/services'}>{hero.ctaLabel || 'Explore services'}</LinkButton>
              <LinkButton to="/music/request" variant="ghost">Start a project</LinkButton>
              <LinkButton to="/music/work" variant="ghost">Hear our work</LinkButton>
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#141414] p-6">
            <div className="flex items-center gap-3 text-[#e10613]"><FiHeadphones size={22} /><span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em]">In the studio</span></div>
            <div className="mt-5 space-y-4">
              {[
                { icon: FiMusic, title: 'Composition & production', text: 'Original score, production and arrangement for film, TV and campaigns.' },
                { icon: FiMic, title: 'Artist & vocal services', text: 'Vocal production, session work and artist development.' },
                { icon: FiHeadphones, title: 'Mix & master', text: 'Delivery-ready mixes and masters for every screen.' },
              ].map(({ icon: Icon, title, text }) => (
                <div key={title} className="flex gap-3">
                  <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/5 text-[#e10613]"><Icon size={15} /></span>
                  <div><p className="text-sm font-bold">{title}</p><p className="mt-0.5 text-xs leading-relaxed text-white/50">{text}</p></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className={`${container} space-y-16 py-14`}>
        {q.error && <ErrorBox>{q.error}</ErrorBox>}

        {cards.length > 0 && (
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((card, i) => {
              const body = (
                <>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e10613]">{card.eyebrow || `0${i + 1}`}</p>
                  <h2 className="mt-3 text-xl font-black">{card.title || card.name}</h2>
                  {card.description && <p className="mt-2 text-sm leading-relaxed text-white/55">{card.description}</p>}
                  <span className="mt-5 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-white/70">Open <FiArrowRight /></span>
                </>
              );
              const to = card.to || card.href;
              return to
                ? <Link key={card.title || i} to={to} className="rounded-xl border border-white/10 bg-[#141414] p-6 transition-colors hover:border-[#e10613]">{body}</Link>
                : <div key={card.title || i} className="rounded-xl border border-white/10 bg-[#141414] p-6">{body}</div>;
            })}
          </section>
        )}

        {groups.length === 0 && !q.loading && (
          <EmptyState icon={FiMusic} eyebrow="Services" title="The service catalogue is being prepared"
            description="Our music services are being published. You can still send a project request and the team will get back to you.">
            <LinkButton to="/music/request">Start a project</LinkButton>
          </EmptyState>
        )}

        {groups.map((group) => (
          <section key={group.stage?.id || group.stage?.slug || group.stage?.name}>
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e10613]">Stage</p>
                <h2 className="mt-2 text-2xl font-black tracking-tight">{group.stage?.name || 'Services'}</h2>
                {group.stage?.description && <p className="mt-2 max-w-2xl text-sm text-white/55">{group.stage.description}</p>}
              </div>
              <Link to="/music/services" className="text-xs font-bold uppercase tracking-wider text-[#e10613]">View all</Link>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {asArray(group.services).map((s) => (
                <Link key={s.id} to={`/music/services/${s.slug}`} className="rounded-xl border border-white/10 bg-[#141414] p-5 transition-colors hover:border-[#e10613]">
                  <h3 className="text-lg font-black">{s.name}</h3>
                  {s.summary && <p className="mt-2 text-sm leading-relaxed text-white/50">{s.summary}</p>}
                  <span className="mt-4 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#e10613]">Details <FiArrowRight /></span>
                </Link>
              ))}
            </div>
          </section>
        ))}

        {featured.length > 0 && (
          <section>
            <div className="flex items-end justify-between gap-4">
              <h2 className="text-2xl font-black tracking-tight">Featured work</h2>
              <Link to="/music/work" className="text-xs font-bold uppercase tracking-wider text-[#e10613]">Browse catalogue</Link>
            </div>
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((w) => (
                <article key={w.id} className="overflow-hidden rounded-xl border border-white/10 bg-[#141414]">
                  {w.coverImageUrl && (
                    <Link to={`/music/work/${w.id}`}>
                      <img src={w.coverImageUrl} alt={w.title} className="h-44 w-full object-cover" loading="lazy" />
                    </Link>
                  )}
                  <div className="space-y-3 p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      {w.genre?.name && <span className="rounded border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-white/60">{w.genre.name}</span>}
                    </div>
                    <h3 className="text-lg font-black"><Link to={`/music/work/${w.id}`} className="hover:text-[#e10613]">{w.title}</Link></h3>
                    {w.description && <p className="text-sm leading-relaxed text-white/50">{w.description}</p>}
                    <MediaPlayer work={w} />
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {who.length > 0 && (
          <section className="rounded-2xl border border-white/10 bg-[#141414] p-8 sm:p-10">
            <h2 className="text-2xl font-black tracking-tight">Who we work with</h2>
            <ul className="mt-5 flex flex-wrap gap-2">
              {who.map((item) => <li key={item} className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-white/65">{item}</li>)}
            </ul>
          </section>
        )}

        {crossLinks.length > 0 && (
          <section className="rounded-2xl border border-white/10 bg-[#141414] p-8 sm:p-10">
            <h2 className="text-2xl font-black tracking-tight">Explore more</h2>
            <div className="mt-5 flex flex-wrap gap-3">
              {crossLinks.map((link, i) => (
                <SmartLink key={`${link.label}-${i}`} href={link.href} className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/70 hover:border-[#e10613] hover:text-white">{link.label}</SmartLink>
              ))}
            </div>
          </section>
        )}

        {faqs.length > 0 && (
          <section>
            <h2 className="text-2xl font-black tracking-tight">Questions</h2>
            <div className="mt-5 divide-y divide-white/10 rounded-xl border border-white/10 bg-[#141414]">
              {faqs.map((f) => (
                <div key={f.id} className="p-5">
                  <p className="font-bold">{f.question}</p>
                  <p className="mt-2 text-sm leading-relaxed text-white/55">{f.answer}</p>
                </div>
              ))}
            </div>
            <div className="mt-5"><LinkButton to="/music/faq" variant="ghost">All questions</LinkButton></div>
          </section>
        )}

        <section className="rounded-2xl border border-white/10 bg-gradient-to-r from-[#1a0204] to-[#141414] p-8 sm:p-10">
          <h2 className="text-3xl font-black tracking-tight">Tell us what you are building</h2>
          <p className="mt-3 max-w-2xl text-white/60">Choose your stage, select the services you need and share your references. Our team reviews every request personally.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <LinkButton to="/music/request">Start a project</LinkButton>
            <LinkButton to="/music/services" variant="ghost">Browse services</LinkButton>
          </div>
        </section>
      </div>
    </>
  );
}
