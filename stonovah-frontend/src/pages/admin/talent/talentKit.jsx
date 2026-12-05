// Small presentational helpers for the Talent admin pages. Styling follows the existing admin shell
// (dark, #e10613 accent, cards = rounded-xl border-white/[0.07] bg-[#161616]).
import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { apiErrorMessage, apiFieldErrors } from '../../../api/apiClient';
import { adminTalentApi } from '../../../api/adminTalent';

export const mono = 'font-mono text-[10px] font-bold uppercase tracking-[0.18em]';
export const inputCls =
  'w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-white placeholder-white/30 outline-none focus:border-[#e10613]';

export function Panel({ title, aside, children, className = '' }) {
  return (
    <section className={`rounded-xl border border-white/[0.07] bg-[#161616] p-5 ${className}`}>
      {(title || aside) && (
        <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-sm font-black tracking-tight text-white">{title}</h2>}
          {aside}
        </header>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint }) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-[#161616] p-4">
      <p className={`${mono} text-white/45`}>{label}</p>
      <p className="mt-2 text-3xl font-black tracking-tight text-white">{value ?? '—'}</p>
      {hint && <p className="mt-1 text-xs text-white/40">{hint}</p>}
    </div>
  );
}

const variants = {
  primary: 'bg-[#e10613] text-white hover:bg-[#c40510]',
  ghost: 'bg-white/[0.06] text-white/80 hover:bg-white/[0.12]',
  danger: 'bg-transparent text-red-400 ring-1 ring-red-500/40 hover:bg-red-500/10',
};
export function Spinner({ className = 'h-3 w-3' }) {
  return <span aria-hidden="true" className={`inline-block animate-spin rounded-full border-2 border-current border-t-transparent ${className}`} />;
}

export function Button({ variant = 'primary', busy, className = '', children, ...rest }) {
  return (
    <button
      type="button"
      disabled={busy || rest.disabled}
      aria-busy={busy || undefined}
      className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-bold uppercase tracking-[0.1em] transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      {...rest}
    >
      {busy && <Spinner />}
      {children}
    </button>
  );
}

const tones = {
  green: 'bg-emerald-500/15 text-emerald-300',
  amber: 'bg-amber-500/15 text-amber-300',
  red: 'bg-red-500/15 text-red-300',
  grey: 'bg-white/10 text-white/60',
};
export function Badge({ tone = 'grey', children }) {
  return <span className={`inline-block rounded px-2 py-0.5 ${mono} ${tones[tone]}`}>{children}</span>;
}

export function Pager({ meta, onPage }) {
  if (!meta || meta.pages <= 1) return null;
  const { page, pages, total } = meta;
  return (
    <div className="mt-4 flex items-center justify-between text-xs text-white/50">
      <span>{total} total</span>
      <div className="flex items-center gap-2">
        <Button variant="ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
        <span>Page {page} of {pages}</span>
        <Button variant="ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
      </div>
    </div>
  );
}

export function Empty({ children }) {
  return <p className="rounded-lg border border-dashed border-white/10 p-6 text-center text-sm text-white/45">{children}</p>;
}

// Debounce a fast-changing value (search boxes) so we don't call the API on every keystroke.
export function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

export const statusTone = (s) =>
  ({ ACTIVE: 'green', ACCEPTED: 'green', PAID: 'green', CONFIRMED: 'green', COMPLETED: 'green', APPLIED: 'green',
     SUBMITTED: 'amber', REVIEWING: 'amber', REQUESTED: 'amber', PENDING: 'amber', SENT: 'amber', STAGED: 'amber', DRAFT: 'grey',
     CANCELLED: 'red', DECLINED: 'red', REJECTED: 'red', VOID: 'red', ARCHIVED: 'grey' }[s] || 'grey');





     // ───────── additions for the operational screens ─────────

export const pretty = (s = '') => s.replaceAll('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());

// Runs an async action with one shared busy flag, toasts success/failure, then calls `after(result)`.
export function useAction() {
  const [busy, setBusy] = useState({});
  const isBusy = (key) => (key === undefined ? Object.keys(busy).length > 0 : !!busy[key]);
  const run = async (key, fn, okMsg, after) => {
    let actionKey = key;
    let actionFn = fn;
    let actionOk = okMsg;
    let actionAfter = after;
    // Back-compat: run(fn, okMsg, after)
    if (typeof key === 'function') {
      actionKey = '__default__';
      actionFn = key;
      actionOk = fn;
      actionAfter = okMsg;
    }
    setBusy((s) => ({ ...s, [actionKey]: true }));
    try {
      const r = await actionFn();
      if (actionOk) toast.success(actionOk);
      if (actionAfter) await actionAfter(r);
      return r;
    } catch (e) {
      const detail = Object.values(apiFieldErrors(e))[0];
      toast.error(detail ? `${apiErrorMessage(e)}: ${detail}` : apiErrorMessage(e));
      return undefined;
    } finally {
      setBusy((s) => { const n = { ...s }; delete n[actionKey]; return n; });
    }
  };
  return { busy: isBusy(), isBusy, run };
}

export function Dialog({ title, onClose, children }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={title}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-white/10 bg-[#161616] p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-base font-black text-white">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-white/50 hover:text-white">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function FilterPills({ options, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group">
      {options.map(([v, label]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}
          className={`rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider transition-colors ${
            value === v ? 'bg-[#e10613] text-white' : 'bg-white/[0.06] text-white/60 hover:bg-white/10'}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

export const Info = ({ label, children }) => (
  <div>
    <dt className={`${mono} text-white/35`}>{label}</dt>
    <dd className="mt-0.5 break-words text-sm text-white/85">{children ?? '—'}</dd>
  </div>
);

export const AField = ({ label, children }) => (
  <label className="block text-xs text-white/55">{label}<span className="mt-1 block">{children}</span></label>
);

// List on the left, detail on the right (stacks on small screens).
export const SplitView = ({ list, detail }) => (
  <div className="grid gap-4 xl:grid-cols-[24rem_1fr]">
    <div className="min-w-0">{list}</div>
    <div className="min-w-0">{detail}</div>
  </div>
);

// Find a talent by name and pick one.
export function TalentPicker({ onPick, placeholder = 'Search talent by name…' }) {
  const [term, setTerm] = useState('');
  const q = useDebounced(term);
  const [rows, setRows] = useState([]);
  useEffect(() => {
    let live = true;
    if (q.trim().length < 2) { setRows([]); return undefined; }
    adminTalentApi.talent.list({ q: q.trim(), limit: 6 })
      .then((r) => { if (live) setRows(r.data || []); })
      .catch(() => { if (live) setRows([]); });
    return () => { live = false; };
  }, [q]);
  return (
    <div>
      <input className={inputCls} placeholder={placeholder} value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Search talent" />
      {rows.length > 0 && (
        <ul className="mt-2 divide-y divide-white/[0.06] rounded-lg bg-black/30">
          {rows.map((t) => (
            <li key={t.id}>
              <button type="button" className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-white/5"
                onClick={() => { onPick(t); setTerm(''); setRows([]); }}>
                <span className="truncate text-white">{t.name}</span><span className="text-white/40">{t.category}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Open a short-lived signed URL without tripping popup blockers (window opened before the await).
export async function openSigned(getUrl) {
  const w = window.open('', '_blank');
  try {
    const { url } = await getUrl();
    if (w) { w.opener = null; w.location.href = url; }
  } catch (e) {
    if (w) w.close();
    toast.error(apiErrorMessage(e));
  }
}

// key/value rows for loose JSON objects, skipping nested structures
export const scalarEntries = (obj = {}, skip = []) =>
  Object.entries(obj).filter(([k, v]) => !skip.includes(k) && v !== null && v !== '' && typeof v !== 'object');