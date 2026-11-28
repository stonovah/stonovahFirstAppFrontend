import { useCallback, useEffect, useState } from 'react';
import { publishingApi } from '../../../api/publishing';
import { apiErrorMessage } from '../../../api/apiClient';

// Loads data, keeps the previous value while reloading, and exposes reload().
export function usePubLoad(fn, deps = []) {
  const [state, set] = useState({ data: null, error: '', loading: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    set((s) => ({ ...s, loading: true }));
    fn().then((d) => live && set({ data: d, error: '', loading: false })).catch((e) => live && set((s) => ({ data: s.data, error: apiErrorMessage(e), loading: false })));
    return () => { live = false; };
  }, [...deps, n]); // eslint-disable-line react-hooks/exhaustive-deps
  const reload = useCallback(() => setN((x) => x + 1), []);
  return { ...state, reload };
}

// The public config (copy, contact, limits, form options, real counts) is fetched once per page load.
let configCache = null;
let configPromise = null;
export function usePubConfig() {
  const [config, setConfig] = useState(configCache);
  const [error, setError] = useState('');
  useEffect(() => {
    if (configCache) return;
    configPromise ??= publishingApi.config().then((c) => { configCache = c; return c; }).finally(() => { configPromise = null; });
    configPromise.then(setConfig).catch((e) => setError(apiErrorMessage(e)));
  }, []);
  return { config, error, loading: !config && !error };
}

// Money arrives as kobo. Whole naira show without decimals.
export const fmtKobo = (kobo) => {
  if (kobo == null) return '—';
  const n = Number(kobo) / 100;
  return `₦${new Intl.NumberFormat('en-NG', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }).format(n)}`;
};
export const fmtBytes = (b) => (b == null ? '—' : b >= 1e9 ? `${(b / 1e9).toFixed(1)} GB` : b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);
export const fmtDate = (iso, withTime = false) =>
  iso ? new Date(iso).toLocaleString('en-GB', withTime ? { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

// Label for an intake option key, from the lists in config.intake.
export const labelOf = (list, key) => list?.find((o) => o.key === key)?.label ?? key ?? '—';