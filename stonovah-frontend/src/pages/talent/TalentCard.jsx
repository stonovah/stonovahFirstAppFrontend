import { Link } from 'react-router-dom';
import { displayDayRate } from '../../utils/talentMoney';
import { btnGhost, btnPrimary, Spinner } from './publicKit';

export default function TalentCard({ t, inList, busy, onAdd }) {
  const photo = (t.media || []).find((m) => m.kind === 'PHOTO');
  const label = t.stageName || t.name;
  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#141414]">
      <Link to={`/talent/profile/${t.slug}`} className="relative block aspect-[3/4] bg-black" aria-label={`View ${label}`}>
        {photo
          ? <img src={photo.url} alt={label} loading="lazy" className="h-full w-full object-cover" />
          : <div className="grid h-full place-items-center text-5xl font-black text-white/15">{label?.[0]}</div>}
        {t.featured && <span className="absolute left-3 top-3 rounded bg-[#e10613] px-2 py-0.5 text-[10px] font-bold uppercase">Featured</span>}
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className="text-lg font-black leading-tight">{label}</h3>
          <p className="mt-1 text-xs text-white/50">{[t.category, t.location].filter(Boolean).join(' • ')}</p>
        </div>
        <p className="mt-auto text-sm font-bold text-white/80">
          {displayDayRate(t)}{t.rateVisible && <span className="font-normal text-white/40"> / day</span>}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Link to={`/talent/profile/${t.slug}`} className={btnGhost}>View profile</Link>
          <button type="button" className={btnPrimary} disabled={busy || inList} aria-busy={busy || undefined} onClick={() => onAdd(t)}>
            {busy && !inList ? <><Spinner /> Adding…</> : inList ? 'Shortlisted' : 'Shortlist'}
          </button>
        </div>
      </div>
    </article>
  );
}