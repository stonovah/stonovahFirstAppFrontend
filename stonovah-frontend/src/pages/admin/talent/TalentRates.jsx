// /admin/talent-management/rates — Rates & Visibility.
// API: rates-policy (GET/PUT), rates/overrides (GET/PUT/DELETE), rates/staged (GET) + resolve (POST), talent list (search)
import { useState } from 'react';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { Toggle, Select } from '../ui2';
import { useLoad } from '../adminBits';
import { apiErrorMessage } from '../../../api/apiClient';
import { adminTalentApi } from '../../../api/adminTalent';
import { Panel, Button, Badge, Pager, Empty, inputCls, mono, useDebounced, fmtDate, statusTone } from './talentKit';

const MODES = [
  ['FOLLOW_DEFAULT', 'Follow site default'],
  ['FORCE_SHOW', 'Always show rate'],
  ['FORCE_HIDE', 'Hide ("Request rate")'],
];
const CURRENCIES = ['NGN', 'USD', 'GBP'];

// ── global policy ─────────────────────────────────────────────
function PolicyPanel() {
  const q = useLoad(() => adminTalentApi.rates.policy(), []);
  const [busyAction, setBusyAction] = useState(''); const busy = !!busyAction;
  const p = q.data;

  // Optimistic: flip locally, PUT the full policy, replace with server result, roll back on failure.
  const save = async (patch) => {
    const prev = q.data;
    const next = { ...prev, ...patch };
    q.setData(() => next);
    setBusyAction('save');
    try {
      const saved = await adminTalentApi.rates.savePolicy({
        globalVisibility: next.globalVisibility,
        commissionNote: next.commissionNote,
        defaultCurrency: next.defaultCurrency,
      });
      q.setData(() => saved);
      toast.success('Rates policy saved');
    } catch (e) {
      q.setData(() => prev);
      toast.error(apiErrorMessage(e));
    } finally { setBusyAction(''); }
  };

  return (
    <Panel title="Global rate policy" aside={<Badge tone="green">Applies to the public site</Badge>}>
      {q.error && <p className="mb-3 text-sm text-red-300">{q.error}</p>}
      {!p ? <p className="text-sm text-white/40">Loading…</p> : (
        <div className="space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-white">Show day rates publicly</p>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-white/50">
                When off, every talent card shows “Request rate” instead of a price. Individual overrides below still apply.
              </p>
            </div>
            <Toggle label="Show day rates publicly" disabled={busy}
              on={p.globalVisibility === 'SHOW'}
              onChange={(on) => save({ globalVisibility: on ? 'SHOW' : 'HIDE' })} />
          </div>

          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-white">Show agency commission note</p>
              <p className="mt-1 max-w-md text-xs text-white/50">Adds the commission disclosure under rate breakdowns.</p>
            </div>
            <Toggle label="Show commission note" disabled={busy}
              on={!!p.commissionNote} onChange={(on) => save({ commissionNote: on })} />
          </div>

          <div className="flex items-center justify-between gap-4">
            <label htmlFor="cur" className="text-sm font-bold text-white">Default currency</label>
            <Select id="cur" className="max-w-[10rem]" disabled={busy}
              value={p.defaultCurrency || 'NGN'} onChange={(v) => save({ defaultCurrency: v })}
              options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
          </div>

          {p.fx && !p.fx.available && (
            <p className="rounded-lg bg-white/[0.04] p-3 text-xs text-white/45">
              Live exchange rates are not configured, so prices are not converted between currencies.
            </p>
          )}
        </div>
      )}
    </Panel>
  );
}

// ── staged changes ────────────────────────────────────────────
function StagedPanel() {
  const q = useLoad(() => adminTalentApi.rates.staged({ status: 'STAGED', limit: 20 }), []);
  const [busyId, setBusyId] = useState(null);
  const rows = q.data?.data || [];

  const resolve = async (id, action) => {
    setBusyId(id);
    try {
      await adminTalentApi.rates.resolve(id, action);
      toast.success(action === 'APPLY' ? 'Change applied' : 'Change resolved');
      q.reload();
    } catch (e) { toast.error(apiErrorMessage(e)); } finally { setBusyId(null); }
  };

  return (
    <Panel title="Pending changes" aside={<Badge tone={rows.length ? 'amber' : 'grey'}>{rows.length} staged</Badge>}>
      {q.error && <p className="text-sm text-red-300">{q.error}</p>}
      {rows.length === 0 ? <Empty>Nothing waiting to be published.</Empty> : (
        <ul className="space-y-3">
          {rows.map((s) => (
            <li key={s.id} className="rounded-lg bg-black/30 p-3">
              <div className="flex items-center justify-between gap-2">
                <Badge tone={statusTone(s.status)}>{s.status}</Badge>
                <span className={`${mono} text-white/30`}>{fmtDate(s.createdAt)}</span>
              </div>
              <pre className="mt-2 max-h-32 overflow-auto text-[11px] text-white/60">{JSON.stringify(s.payload, null, 2)}</pre>
              <div className="mt-3 flex gap-2">
                <Button busy={busyId === s.id} onClick={() => resolve(s.id, 'APPLY')}>Apply</Button>
                <Button variant="ghost" busy={busyId === s.id} onClick={() => resolve(s.id, 'DISCARD')}>Discard</Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

// ── per-talent overrides ──────────────────────────────────────
function AddOverride({ onAdded }) {
  const [term, setTerm] = useState('');
  const debounced = useDebounced(term);
  const [results, setResults] = useState([]);
  const [busyId, setBusyId] = useState(null);

  // Search only when 2+ characters are typed.
  useLoad(async () => {
    if (debounced.trim().length < 2) { setResults([]); return null; }
    const r = await adminTalentApi.talent.list({ q: debounced.trim(), limit: 6 });
    setResults(r.data || []);
    return null;
  }, [debounced]);

  const add = async (t, mode) => {
    setBusyId(t.id);
    try {
      await adminTalentApi.rates.setOverride(t.id, mode);
      toast.success(`${t.name}: override saved`);
      setTerm(''); setResults([]); onAdded();
    } catch (e) { toast.error(apiErrorMessage(e)); } finally { setBusyId(null); }
  };

  return (
    <div className="mb-4">
      <input className={inputCls} placeholder="Find talent to add an override…" value={term}
        onChange={(e) => setTerm(e.target.value)} aria-label="Search talent" />
      {results.length > 0 && (
        <ul className="mt-2 divide-y divide-white/[0.06] rounded-lg bg-black/30">
          {results.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
              <span className="truncate text-white">{t.name}<span className="ml-2 text-white/40">{t.category}</span></span>
              <span className="flex gap-2">
                <Button variant="ghost" busy={busyId === t.id} onClick={() => add(t, 'FORCE_SHOW')}>Show</Button>
                <Button variant="ghost" busy={busyId === t.id} onClick={() => add(t, 'FORCE_HIDE')}>Hide</Button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function OverridesPanel() {
  const [page, setPage] = useState(1);
  const [term, setTerm] = useState('');
  const [mode, setMode] = useState('');
  const q = useDebounced(term);
  const list = useLoad(() => adminTalentApi.rates.overrides({ page, limit: 20, q, mode }), [page, q, mode]);
  const rows = list.data?.data || [];

  const change = async (row, next) => {
    const prev = list.data;
    if (next === 'FOLLOW_DEFAULT') {
      // Following the default means no override: remove the row.
      list.setData((d) => ({ ...d, data: d.data.filter((r) => r.talentId !== row.talentId) }));
      try { await adminTalentApi.rates.removeOverride(row.talentId); toast.success('Override removed'); list.reload(); }
      catch (e) { list.setData(() => prev); toast.error(apiErrorMessage(e)); }
      return;
    }
    list.setData((d) => ({ ...d, data: d.data.map((r) => (r.talentId === row.talentId ? { ...r, mode: next } : r)) }));
    try { await adminTalentApi.rates.setOverride(row.talentId, next); toast.success('Override saved'); }
    catch (e) { list.setData(() => prev); toast.error(apiErrorMessage(e)); }
  };

  return (
    <Panel title="Talent overrides">
      <AddOverride onAdded={list.reload} />
      <div className="mb-4 flex flex-wrap gap-2">
        <input className={`${inputCls} max-w-xs`} placeholder="Filter by name…" value={term}
          onChange={(e) => { setTerm(e.target.value); setPage(1); }} aria-label="Filter overrides" />
        <Select className="max-w-[12rem]" value={mode} ariaLabel="Filter by mode"
          onChange={(v) => { setMode(v); setPage(1); }}
          options={[{ value: '', label: 'All overrides' }, { value: 'FORCE_SHOW', label: 'Always show' }, { value: 'FORCE_HIDE', label: 'Hidden' }]} />
      </div>

      {list.error && <p className="mb-3 text-sm text-red-300">{list.error}</p>}
      {rows.length === 0 && !list.loading ? <Empty>No overrides. Every talent follows the site default.</Empty> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className={`${mono} text-white/35`}>
              <tr><th className="pb-2">Talent</th><th className="pb-2">Category</th><th className="pb-2">Rate display</th></tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {rows.map((r) => (
                <tr key={r.talentId}>
                  <td className="py-2 pr-3 text-white">{r.name}<span className="ml-2 font-mono text-[10px] text-white/30">{r.reference}</span></td>
                  <td className="py-2 pr-3 text-white/60">{r.category}</td>
                  <td className="py-2">
                    <Select className="max-w-[13rem]" value={r.mode} ariaLabel={`Rate display for ${r.name}`}
                      onChange={(v) => change(r, v)}
                      options={MODES.map(([v, label]) => ({ value: v, label }))} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager meta={list.data?.meta} onPage={setPage} />
    </Panel>
  );
}

export default function TalentRates() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Talent management" title="Rates & visibility"
        desc="Decide whether day rates appear publicly, and override individual talent." />
      <div className="grid gap-4 xl:grid-cols-2">
        <PolicyPanel />
        <StagedPanel />
      </div>
      <OverridesPanel />
    </div>
  );
}