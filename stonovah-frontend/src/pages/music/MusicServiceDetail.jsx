import { Link, useParams } from 'react-router-dom';
import { FiArrowRight, FiCheck, FiMusic } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { musicApi } from '../../api/music';
import { container, LinkButton, ErrorBox, Spinner } from '../talent/publicKit';
import { asArray, asStrings, money, MediaPlayer } from './musicBits';

function Steps({ items }) {
  const list = asStrings(items);
  if (!list.length) return null;
  return (
    <ol className="mt-4 space-y-3">
      {list.map((step, i) => (
        <li key={`${step}-${i}`} className="flex gap-3">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#e10613] font-mono text-xs font-bold">{i + 1}</span>
          <p className="pt-1 text-sm leading-relaxed text-white/65">{step}</p>
        </li>
      ))}
    </ol>
  );
}

export default function MusicServiceDetail() {
  const { slug } = useParams();
  const q = useLoad(() => musicApi.service(slug), [slug]);
  const s = q.data;
  const options = asArray(s?.options);
  const samples = asArray(s?.samples);
  const related = asArray(s?.related);
  const work = asArray(s?.work);

  if (q.loading) return <div className={`${container} flex items-center gap-2 py-20 text-white/50`}><Spinner /> Loading service…</div>;
  if (q.error) return <div className={`${container} py-16`}><ErrorBox>{q.error}</ErrorBox></div>;
  if (!s) return null;

  return (
    <div className={`${container} py-12`}>
      <Link to="/music/services" className="text-xs font-bold uppercase tracking-wider text-[#e10613]">← All services</Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1.3fr_0.7fr]">
        <div>
          {s.stage?.name && <p className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-[#e10613]">{s.stage.name}</p>}
          <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">{s.name}</h1>
          {s.summary && <p className="mt-4 text-lg leading-relaxed text-white/65">{s.summary}</p>}
          {s.description && <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-white/55">{s.description}</p>}
          {s.heroImageUrl && <img src={s.heroImageUrl} alt={s.name} className="mt-6 w-full rounded-xl border border-white/10 object-cover" />}

          {asStrings(s.whatYouGet).length > 0 && (
            <section className="mt-10">
              <h2 className="text-xl font-black">What you get</h2>
              <ul className="mt-4 space-y-2">
                {asStrings(s.whatYouGet).map((item) => (
                  <li key={item} className="flex gap-2 text-sm text-white/65"><FiCheck className="mt-0.5 shrink-0 text-[#e10613]" /> {item}</li>
                ))}
              </ul>
            </section>
          )}

          {asStrings(s.productionSteps).length > 0 && <section className="mt-10"><h2 className="text-xl font-black">How it works</h2><Steps items={s.productionSteps} /></section>}

          {asStrings(s.customerRequirements).length > 0 && (
            <section className="mt-10">
              <h2 className="text-xl font-black">What we need from you</h2>
              <ul className="mt-4 space-y-2">
                {asStrings(s.customerRequirements).map((item) => <li key={item} className="flex gap-2 text-sm text-white/65"><FiCheck className="mt-0.5 shrink-0 text-[#e10613]" /> {item}</li>)}
              </ul>
            </section>
          )}

          {(s.revisionInfo || s.revisionRounds != null) && (
            <section className="mt-10">
              <h2 className="text-xl font-black">Revisions</h2>
              {s.revisionInfo && <p className="mt-2 text-sm leading-relaxed text-white/60">{s.revisionInfo}</p>}
              {s.revisionRounds != null && <p className="mt-1 text-sm text-white/45">{s.revisionRounds} revision round{s.revisionRounds === 1 ? '' : 's'} included.</p>}
            </section>
          )}

          {s.rightsRoyalties && (
            <section className="mt-10">
              <h2 className="text-xl font-black">Rights & royalties</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-white/60">{s.rightsRoyalties}</p>
            </section>
          )}

          {samples.length > 0 && (
            <section className="mt-10">
              <h2 className="text-xl font-black">Samples</h2>
              <div className="mt-4 space-y-3">
                {samples.map((sample, i) => {
                  const name = typeof sample === 'string' ? sample : sample?.name || sample?.title || `Sample ${i + 1}`;
                  const url = typeof sample === 'string' ? sample : sample?.url;
                  return (
                    <div key={`${name}-${i}`} className="rounded-lg border border-white/10 bg-[#141414] p-4">
                      <p className="text-sm font-bold">{name}</p>
                      {url && <audio src={url} controls preload="metadata" className="mt-2 w-full" />}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {work.length > 0 && (
            <section className="mt-10">
              <h2 className="text-xl font-black">Related work</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {work.map((w) => (
                  <div key={w.id} className="rounded-lg border border-white/10 bg-[#141414] p-4">
                    <Link to={`/music/work/${w.id}`} className="font-bold hover:text-[#e10613]">{w.title}</Link>
                    {w.genre?.name && <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-white/40">{w.genre.name}</p>}
                    <div className="mt-3"><MediaPlayer work={w} /></div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <div className="rounded-xl border border-white/10 bg-[#141414] p-5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e10613]">Options</p>
            {options.length === 0 ? (
              <p className="mt-3 text-sm text-white/50">Pricing is confirmed after we review your brief.</p>
            ) : (
              <ul className="mt-3 divide-y divide-white/10">
                {options.map((o) => (
                  <li key={o.id} className="flex items-start justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-bold">{o.name}</p>
                      {o.description && <p className="mt-0.5 text-xs text-white/45">{o.description}</p>}
                    </div>
                    <span className="shrink-0 text-sm font-bold text-white/80">{money(o.priceKobo) || '—'}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-5"><LinkButton to={`/music/request?service=${encodeURIComponent(s.slug)}`} className="w-full">Request this service</LinkButton></div>
          </div>

          {related.length > 0 && (
            <div className="rounded-xl border border-white/10 bg-[#141414] p-5">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-white/50">Related services</p>
              <ul className="mt-3 space-y-2">
                {related.map((r) => (
                  <li key={r.id}>
                    <Link to={`/music/services/${r.slug}`} className="flex items-center justify-between gap-2 text-sm text-white/70 hover:text-[#e10613]">
                      <span>{r.name}</span><FiArrowRight />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-xl border border-white/10 bg-[#141414] p-5">
            <div className="flex items-center gap-2 text-[#e10613]"><FiMusic /><span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em]">Need help?</span></div>
            <p className="mt-2 text-sm text-white/55">Send us a brief and our team will guide you to the right package.</p>
            <div className="mt-4"><LinkButton to="/music/request" variant="ghost" className="w-full">Start a project</LinkButton></div>
          </div>
        </aside>
      </div>
    </div>
  );
}
