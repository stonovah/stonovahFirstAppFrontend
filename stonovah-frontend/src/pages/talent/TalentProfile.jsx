import { useState } from 'react';
import { Link, useOutletContext, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiAward, FiCalendar } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { talentApi } from '../../api/talent';
import { apiErrorMessage } from '../../api/apiClient';
import { displayDayRate } from '../../utils/talentMoney';
import { container, btnPrimary, btnGhost, ErrorBox, EmptyState } from './publicKit';

const when = (iso) => new Date(iso).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' });

export default function TalentProfile() {
  const { slug } = useParams();
  const sl = useOutletContext();
  const q = useLoad(() => talentApi.profile(slug), [slug]);
  const [active, setActive] = useState(0);
  const t = q.data;

  if (q.error) return <div className={`${container} py-14`}><ErrorBox>{q.error}</ErrorBox></div>;
  if (!t) return <div className={`${container} py-14 text-white/45`}>Loading…</div>;

  const photos = (t.media || []).filter((m) => m.kind === 'PHOTO');
  const videos = (t.media || []).filter((m) => m.kind === 'VIDEO');
  const audio = (t.media || []).filter((m) => m.kind === 'AUDIO');
  const name = t.stageName || t.name;
  const open = (t.availability || []).filter((a) => a.status === 'AVAILABLE');
  const specs = Object.entries(t.specs || {});

  const add = async () => {
    try { await sl.add(t); toast.success(`${name} added to your shortlist`); }
    catch (e) { toast.error(apiErrorMessage(e)); }
  };

  return (
    <div className={`${container} py-10`}>
      <Link to="/talent/browse" className="text-xs font-bold uppercase tracking-wider text-white/50 hover:text-white">← All talent</Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <div className="aspect-[4/5] overflow-hidden rounded-xl bg-[#141414]">
            {photos[active]
              ? <img src={photos[active].url} alt={photos[active].title || name} className="h-full w-full object-cover" />
              : <div className="grid h-full place-items-center text-7xl font-black text-white/10">{name?.[0]}</div>}
          </div>
          {photos.length > 1 && (
            <ul className="mt-3 flex gap-2 overflow-x-auto">
              {photos.map((p, i) => (
                <li key={p.url}>
                  <button type="button" onClick={() => setActive(i)} aria-label={`Photo ${i + 1}`}
                    className={`h-20 w-16 overflow-hidden rounded-lg ring-2 ${i === active ? 'ring-[#e10613]' : 'ring-transparent'}`}>
                    <img src={p.url} alt="" className="h-full w-full object-cover" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="space-y-8">
          <header>
            <p className="text-xs text-white/45">{[t.category, t.location, t.guild].filter(Boolean).join(' • ')}</p>
            <h1 className="mt-2 text-4xl font-black leading-tight tracking-tight">{name}</h1>
            {t.stageName && <p className="mt-1 text-sm text-white/45">{t.name}</p>}
          </header>

          <div className="rounded-xl border border-white/10 bg-[#141414] p-5">
            <p className="text-xs text-white/45">Standard day rate</p>
            <p className="mt-1 text-3xl font-black">{displayDayRate(t)}</p>
            {t.minCallDays > 0 && <p className="mt-1 text-xs text-white/45">Minimum {t.minCallDays} call days</p>}
            {t.commissionNote && <p className="mt-3 text-xs text-white/45">{t.commissionNote}</p>}
            <div className="mt-5 grid gap-2 sm:grid-cols-2">
              <button type="button" className={btnPrimary} disabled={sl.busy || sl.has(t.id)} onClick={add}>
                {sl.has(t.id) ? 'On your shortlist' : 'Add to shortlist'}
              </button>
              <Link to={`/talent/hire?talent=${t.id}&slug=${t.slug}`} className={btnGhost}>Request booking</Link>
            </div>
          </div>

          {t.bio && <section><h2 className="text-lg font-black">About</h2><p className="mt-2 whitespace-pre-line leading-relaxed text-white/65">{t.bio}</p></section>}

          {(t.languages?.length > 0 || specs.length > 0) && (
            <section>
              <h2 className="text-lg font-black">Details</h2>
              <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                {t.nationality && <><dt className="text-white/45">Nationality</dt><dd>{t.nationality}</dd></>}
                {t.languages?.length > 0 && <><dt className="text-white/45">Languages</dt><dd>{t.languages.join(', ')}</dd></>}
                {specs.map(([k, v]) => (
                  <><dt key={`${k}-k`} className="capitalize text-white/45">{k.replace(/([A-Z])/g, ' $1')}</dt>
                  <dd key={`${k}-v`}>{Array.isArray(v) ? v.join(', ') : String(v)}</dd></>
                ))}
              </dl>
            </section>
          )}

          <section>
            <h2 className="text-lg font-black">Credits</h2>
            {t.credits?.length > 0
              ? <ul className="mt-3 divide-y divide-white/10">
                {t.credits.map((c, i) => (
                  <li key={`${c.title}-${i}`} className="flex justify-between gap-3 py-2 text-sm">
                    <span>{c.title}{c.role && <span className="text-white/45"> — {c.role}</span>}</span>
                    <span className="shrink-0 text-white/45">{c.year}{c.verified && <span className="ml-2 text-emerald-400">Verified</span>}</span>
                  </li>
                ))}
              </ul>
              : <div className="mt-3"><EmptyState compact icon={FiAward} eyebrow="Credits" title="No published credits yet" description="Verified credits will appear here when this profile has been fully reviewed." /></div>}
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-black">Showreel & audio</h2>
            {videos.length > 0 || audio.length > 0
              ? <>
                {videos.map((v) => <video key={v.url} src={v.url} controls preload="metadata" className="w-full rounded-lg bg-black" />)}
                {audio.map((a) => <audio key={a.url} src={a.url} controls preload="none" className="w-full" />)}
              </>
              : <EmptyState compact eyebrow="Media" title="No showreel or audio yet" description="Request a booking and we’ll share the talent’s latest reel directly." />}
          </section>

          <section>
            <h2 className="text-lg font-black">Availability</h2>
            {open.length === 0
              ? <div className="mt-3"><EmptyState compact icon={FiCalendar} eyebrow="Availability" title="No open dates published" description="Request a booking and we’ll confirm the talent’s schedule directly." /></div>
              : <ul className="mt-3 space-y-2 text-sm text-white/70">{open.slice(0, 6).map((a) => <li key={a.startsAt}>{when(a.startsAt)} – {when(a.endsAt)}</li>)}</ul>}
          </section>
        </div>
      </div>
    </div>
  );
}