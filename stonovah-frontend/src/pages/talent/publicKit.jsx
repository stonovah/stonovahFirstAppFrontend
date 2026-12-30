import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiInbox } from 'react-icons/fi';
import { api } from '../../api/apiClient';
import { formatKobo } from '../../utils/talentMoney';

export const container = 'mx-auto w-full max-w-6xl px-4 sm:px-6';
export const inputCls =
  'w-full rounded-lg border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white placeholder-white/35 outline-none focus:border-[#e10613]';

const base = 'inline-flex cursor-pointer items-center justify-center rounded-lg px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition-colors disabled:cursor-not-allowed disabled:opacity-50';
export const btnPrimary = `${base} bg-[#e10613] text-white hover:bg-[#c40510]`;
export const btnGhost = `${base} bg-white/10 text-white hover:bg-white/20`;

export function Spinner({ className = 'h-3.5 w-3.5' }) {
  return <span aria-hidden="true" className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} />;
}

export function LinkButton({ to, variant = 'primary', children, ...rest }) {
  return <Link to={to} className={variant === 'primary' ? btnPrimary : btnGhost} {...rest}>{children}</Link>;
}

export function Pager({ meta, onPage }) {
  if (!meta || meta.pages <= 1) return null;
  return (
    <nav className="mt-8 flex items-center justify-center gap-3 text-sm text-white/60" aria-label="Pagination">
      <button type="button" className={btnGhost} disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>Previous</button>
      <span>Page {meta.page} of {meta.pages}</span>
      <button type="button" className={btnGhost} disabled={meta.page >= meta.pages} onClick={() => onPage(meta.page + 1)}>Next</button>
    </nav>
  );
}

export const Notice = ({ children }) => (
  <p className="rounded-lg border border-white/10 bg-white/[0.04] p-4 text-sm text-white/60">{children}</p>
);
export const ErrorBox = ({ children }) => (
  <p role="alert" className="rounded-lg bg-red-500/10 p-4 text-sm text-red-300">{children}</p>
);

export function EmptyState({ icon: Icon = FiInbox, eyebrow = 'Nothing here yet', title, description, compact = false, children }) {
  return (
    <section className={`relative overflow-hidden rounded-2xl border border-white/10 bg-[#141414] text-center ${compact ? 'px-5 py-8' : 'px-6 py-14 sm:px-10'}`}>
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#e10613]/10 to-transparent" />
      <div className="relative mx-auto max-w-xl">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-white/10 bg-white/5 text-[#e10613]"><Icon size={22} /></span>
        {eyebrow && <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">{eyebrow}</p>}
        <h2 className={`${compact ? 'text-xl' : 'text-2xl sm:text-3xl'} mt-2 font-black tracking-tight text-white`}>{title}</h2>
        {description && <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-white/55">{description}</p>}
        {children && <div className="mt-6 flex flex-wrap items-center justify-center gap-3">{children}</div>}
      </div>
    </section>
  );
}

export function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

// Label + control + hint + error. Wrap exactly one control.
export function Field({ label, hint, error, children }) {
  return (
    <label className="block text-sm">
      <span className="text-white/75">{label}</span>
      <span className="mt-1 block">{children}</span>
      {hint && !error && <span className="mt-1 block text-xs text-white/40">{hint}</span>}
      {error && <span role="alert" className="mt-1 block text-xs text-red-400">{error}</span>}
    </label>
  );
}

export function FormSection({ title, desc, children }) {
  return (
    <fieldset className="space-y-4 rounded-xl border border-white/10 bg-[#141414] p-5 sm:p-6">
      <legend className="px-2 text-base font-black">{title}</legend>
      {desc && <p className="-mt-1 text-sm text-white/50">{desc}</p>}
      {children}
    </fieldset>
  );
}

// Server-computed estimate (shortlist/estimate or shortlist/:id/estimate). Commission shows only when disclosed.
export function EstimateSummary({ e }) {
  if (!e) return null;
  const c = e.currency || 'NGN';
  return (
    <div className="space-y-2 rounded-xl border border-white/10 bg-black/40 p-4 text-sm">
      <div className="flex justify-between"><span className="text-white/50">Subtotal</span><span>{formatKobo(e.subtotalKobo, { currency: c })}</span></div>
      {e.commissionKobo !== null && e.commissionKobo !== undefined && (
        <div className="flex justify-between"><span className="text-white/50">Agency commission</span><span>{formatKobo(e.commissionKobo, { currency: c })}</span></div>
      )}
      <div className="flex justify-between"><span className="text-white/50">Fees</span><span>{formatKobo(e.feesKobo, { currency: c })}</span></div>
      <div className="flex justify-between border-t border-white/10 pt-2 text-base font-black"><span>Estimated total</span><span>{formatKobo(e.totalKobo, { currency: c })}</span></div>
      {e.disclaimer && <p className="pt-1 text-xs leading-relaxed text-white/40">{e.disclaimer}</p>}
    </div>
  );
}

// Authenticated or token-based PDF download through the shared client. `headers` for owner tokens.
export async function downloadFile(path, fallbackName, headers) {
  const r = await api.get(path, { responseType: 'blob', headers });
  const name = /filename="?([^";]+)"?/i.exec(r.headers?.['content-disposition'] || '')?.[1] || fallbackName;
  const url = URL.createObjectURL(r.data);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}

export const pretty = (s = '') => s.replaceAll('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());
export const when = (iso) => (iso ? new Date(iso).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' }) : '—');