import { useCallback, useEffect, useState } from 'react';
import { talentApi } from '../../api/talent';
import { getShortlistRef, saveShortlistRef, clearShortlistRef } from '../../utils/talentGuest';

// Owns the visitor's shortlist. Rates and totals are always computed by the server.
export function useShortlist() {
  const [ref, setRef] = useState(getShortlistRef);   // { id, token }
  const [data, setData] = useState(null);            // shortlist with items[].talent
  const [busyKey, setBusyKey] = useState('');
  const busy = !!busyKey;
  const isBusy = (id) => busyKey === `add:${id}` || busyKey === `remove:${id}` || busyKey === `update:${id}`;

  const load = useCallback(async () => {
    if (!ref) { setData(null); return; }
    try { setData(await talentApi.shortlist.get(ref.id, ref.token)); }
    catch { clearShortlistRef(); setRef(null); setData(null); } // expired or revoked token: start fresh
  }, [ref]);

  useEffect(() => { load(); }, [load]);

  const has = (talentId) => !!data?.items?.some((i) => i.talentId === talentId);
  const count = data?.items?.length || 0;

  // Throws on failure so the caller can toast apiErrorMessage(e).
  const upsert = async (item, key = `add:${item.talentId}`) => {
    setBusyKey(key);
    try {
      if (!ref) {
        const s = await talentApi.shortlist.create({ name: 'My shortlist', items: [item] });
        const r = { id: s.id, token: s.token };
        saveShortlistRef(r); setRef(r); setData(s);
      } else {
        setData(await talentApi.shortlist.addItems(ref.id, [item], ref.token));
      }
    } finally { setBusyKey((k) => (k === key ? '' : k)); }
  };

  const add = (talent) => upsert({ talentId: talent.id, days: 1, sessions: 1 }, `add:${talent.id}`);
  const update = (item, patch) => upsert({ talentId: item.talentId, role: item.role || undefined, days: item.days, sessions: item.sessions, ...patch }, `update:${item.talentId}`);

  const remove = async (talentId) => {
    setBusyKey(`remove:${talentId}`);
    try { await talentApi.shortlist.removeItem(ref.id, talentId, ref.token); await load(); }
    finally { setBusyKey((k) => (k === `remove:${talentId}` ? '' : k)); }
  };

  return { ref, data, count, busy, isBusy, has, add, update, remove, reload: load };
}
