import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowUpRight, FiBookOpen } from 'react-icons/fi';
import { mono } from '../admin/publishing/pubUi';
import { fmtKobo } from '../admin/publishing/pubLive';

export function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export function Cover({ src, alt, className = '', emptyLabel }) {
  const [failedSrc, setFailedSrc] = useState(null);
  if (!src || failedSrc === src) {
    return (
      <div className={`flex aspect-2/3 w-full flex-col items-center justify-center gap-2 bg-white/4 text-white/25 ${className}`}>
        <FiBookOpen className="text-4xl" />
        {emptyLabel && <span className="px-2 text-center font-mono text-[9px] font-bold uppercase tracking-[0.14em]">{emptyLabel}</span>}
      </div>
    );
  }
  return <img src={src} alt={alt} className={`aspect-2/3 h-full w-full object-cover ${className}`} onError={() => setFailedSrc(src)} />;
}

export function BookCard({ b }) {
  return (
    <Link to={`/publishing/store/books/${b.slug}`} className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#131313] transition-all duration-300 hover:-translate-y-1.5 hover:border-red-500/50 hover:shadow-[0_24px_60px_-28px_rgba(225,6,19,0.45)]">
      <div className="relative overflow-hidden bg-black/40">
        <Cover src={b.coverUrl} alt={b.title} className="transition-transform duration-500 group-hover:scale-[1.05]" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/55 to-transparent" />
        {b.genre && <span className="absolute left-3 top-3 max-w-[75%] truncate rounded-full border border-red-500/30 bg-black/70 px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-red-300 backdrop-blur-sm">{b.genre}</span>}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <p className="line-clamp-2 text-base font-black leading-snug transition-colors group-hover:text-white">{b.title}</p>
          <FiArrowUpRight className="mt-0.5 shrink-0 text-white/25 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-red-400" />
        </div>
        <p className="mt-1 text-xs text-white/50">{b.authorName}</p>
        {b.blurb && <p className="mt-3 line-clamp-2 text-[11px] leading-relaxed text-white/40">{b.blurb}</p>}
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-white/[0.06] pt-4">
          <div>
            <p className={`${mono} text-white/35`}>Price</p>
            <p className="mt-1 text-lg font-black">{fmtKobo(b.priceKobo)}</p>
          </div>
          <span className={`${mono} max-w-[50%] truncate text-right text-white/40`}>{(b.formats || []).join(' · ')}</span>
        </div>
      </div>
    </Link>
  );
}
