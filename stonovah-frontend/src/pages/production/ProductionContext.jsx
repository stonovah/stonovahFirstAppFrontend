import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import * as P from '../../api/production';
import { apiErrorMessage } from '../../lib/api';
import { tokenStore } from './ProdLive';
import { DEFAULT_TYPES } from './prodDefaults';

const Ctx = createContext(null);
export const useProduction = () => useContext(Ctx);

const pkgStore = tokenStore('stonovah_prod_package');

export function ProductionProvider({ children }) {
  const [options, setOptions] = useState(null); // brief options: budget tiers, SLA, hotline, regions, file limits
  const [types, setTypes] = useState([]); // project types for the header menu
  const [typesLoaded, setTypesLoaded] = useState(false); // true once the request settles, success or failure
  const [pkg, setPkg] = useState(null);

  useEffect(() => {
    P.getBriefOptions().then(setOptions).catch(() => {});
    P.getProjectTypes().then(setTypes).catch(() => {}).finally(() => setTypesLoaded(true));
    const t = pkgStore.get();
    if (t) P.getPackage(t).then(setPkg).catch(() => pkgStore.clear()); // an expired package just disappears
  }, []);

  // The package is created on the first add, so browsing never creates empty rows.
  const ensureToken = useCallback(async () => {
    const t = pkgStore.get();
    if (t) return t;
    const p = await P.createPackage({});
    pkgStore.set(p.token);
    setPkg(p);
    return p.token;
  }, []);

  const run = useCallback(
    async (fn, ok, rollback) => {
      try {
        const p = await fn(await ensureToken());
        setPkg(p);
        if (ok) toast.success(ok);
        return p;
      } catch (e) {
        rollback?.();
        if (e?.response?.status === 404 && /package/i.test(e.response?.data?.message ?? '')) {
          pkgStore.clear();
          setPkg(null);
          toast.error('Your package expired. Please try again.');
        } else toast.error(apiErrorMessage(e));
        return null;
      }
    },
    [ensureToken]
  );

  const addService = (serviceId, extra = {}) => {
    const previous = pkg;
    const item = { serviceId, ...extra };
    setPkg((current) => {
      const items = current?.items ?? [];
      const next = [...items.filter((i) => i.serviceId !== serviceId), item];
      return current
        ? { ...current, items: next, itemCount: next.length }
        : { token: pkgStore.get() ?? '', items: next, itemCount: next.length, mode: 'MODULAR', estimate: null };
    });
    return run((t) => P.addPackageItem(t, { serviceId, ...extra }), 'Added to your package', () => setPkg(previous));
  };
  const removeService = (serviceId) => {
    const previous = pkg;
    setPkg((current) => {
      if (!current) return current;
      const next = (current.items ?? []).filter((i) => i.serviceId !== serviceId);
      return { ...current, items: next, itemCount: next.length };
    });
    return run((t) => P.removePackageItem(t, serviceId), 'Removed from your package', () => setPkg(previous));
  };
  const clearPackage = () => {
    const previous = pkg;
    setPkg((current) => (current ? { ...current, items: [], itemCount: 0 } : current));
    return run((t) => P.clearPackage(t), 'Package cleared', () => setPkg(previous));
  };
  const updatePackage = (body) => {
    const previous = pkg;
    setPkg((current) => (current ? { ...current, ...body } : current));
    return run((t) => P.patchPackage(t, body), undefined, () => setPkg(previous));
  };

  const value = {
    options, types: types.length ? types : DEFAULT_TYPES, typesLoaded, pkg,
    count: pkg?.itemCount ?? 0,
    has: (serviceId) => !!pkg?.items?.some((i) => i.serviceId === serviceId),
    addService,
    removeService,
    clearPackage,
    updatePackage,
    packageToken: () => pkgStore.get(),
    adoptPackage: async (token) => {
      try {
        const p = await P.getPackage(token);
        pkgStore.set(token);
        setPkg(p);
        return p;
      } catch {
        toast.error('That package link is no longer valid.');
        return null;
      }
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}