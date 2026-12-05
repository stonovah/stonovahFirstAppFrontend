import { useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiSearch } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { Select } from '../admin/ui2';
import { talentApi } from '../../api/talent';
import { apiErrorMessage } from '../../api/apiClient';
import TalentCard from './TalentCard';
import { container, inputCls, LinkButton, Pager, ErrorBox, EmptyState, useDebounced } from './publicKit';

const SORTS = [['featured', 'Featured'], ['newest', 'Newest'], ['name', 'Name']];

export default function TalentRoster() {
  const sl = useOutletContext() || {};
  const [sp, setSp] = useSearchParams();
  const category = sp.get('category') || '';
  const location = sp.get('location') || '';
  const language = sp.get('language') || '';
  const sort = sp.get('sort') || 'featured';
  const page = Number(sp.get('page') || 1);
  const [term, setTerm] = useState(sp.get('q') || '');
  const q = useDebounced(term);
  const [facets, setFacets] = useState({});

  const set = (k, v) => {
    const next = new URLSearchParams(sp);
    if (v) next.set(k, v); else next.delete(k);
    if (k !== 'page') next.delete('page');
    if (k === 'category') setFacets({});
    setSp(next, { replace: true });
  };

  const filters = useLoad(() => talentApi.filters(), []);
  const cat = useLoad(() => (category ? talentApi.category(category) : Promise.resolve(null)), [category]);
  const list = useLoad(
    () => talentApi.list({ page, limit: 12, q, category, location, language, sort, facets }),
    [page, q, category, location, language, sort, JSON.stringify(facets)]
  );
  const rows = list.data?.data || [];
  const f = filters.data;

  const add = async (t) => {
    try { await sl.add(t); toast.success(`${t.stageName || t.name} added to your shortlist`); }
    catch (e) { toast.error(apiErrorMessage(e)); }
  };

  const select = (label, value, onChange, options, placeholder = 'All') => (
    <label className="block text-xs text-white/50">{label}
      <Select className="mt-1" value={value} onChange={onChange} placeholder={placeholder}
        options={[{ value: '', label: placeholder }, ...options.map((o) => ({ value: o, label: o }))]} />
    </label>
  );

  return (
    <div className={`${container} py-10`}>
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{cat.data?.name || 'Explore talent'}</h1>
      {cat.data?.description && <p className="mt-2 max-w-2xl text-white/55">{cat.data.description}</p>}

      <div className="mt-8 grid gap-8 lg:grid-cols-[16rem_1fr]">
        <aside className="space-y-4" aria-label="Filters">
          <input className={inputCls} placeholder="Search by name or credit" value={term}
            onChange={(e) => { setTerm(e.target.value); set('page', ''); }} aria-label="Search talent" />
          <label className="block text-xs text-white/50">Discipline
            <Select className="mt-1" value={category} onChange={(v) => set('category', v)} placeholder="All disciplines"
              options={[{ value: '', label: 'All disciplines' }, ...(f?.categories || []).map((c) => ({ value: c.slug, label: c.name }))]} />
          </label>
          {f && select('Location', location, (v) => set('location', v), f.locations || [])}
          {f && select('Language', language, (v) => set('language', v), f.languages || [])}
          {(cat.data?.facets || []).filter((x) => x.active && x.options?.length).map((x) => (
            <div key={x.id}>
              {select(x.label, facets[x.key] || '', (v) => {
                setFacets((p) => { const n = { ...p }; if (v) n[x.key] = v; else delete n[x.key]; return n; });
                set('page', '');
              }, x.options)}
            </div>
          ))}
          <label className="block text-xs text-white/50">Sort by
            <Select className="mt-1" value={sort} onChange={(v) => set('sort', v)}
              options={SORTS.map(([v, l]) => ({ value: v, label: l }))} />
          </label>
        </aside>

        <section aria-live="polite">
          {list.error && <ErrorBox>{list.error}</ErrorBox>}
          {!list.error && !list.loading && rows.length === 0 && (
            <EmptyState icon={FiSearch} eyebrow="No matches" title="No talent matches these filters"
              description="Try a broader name, remove a filter, or tell our casting desk what you need. We’ll source talent from the wider network.">
              <LinkButton to="/talent/browse">Clear filters</LinkButton>
              <LinkButton to="/talent/brief" variant="ghost">Send a custom brief</LinkButton>
            </EmptyState>
          )}
          {list.data?.meta && rows.length > 0 && <p className="mb-4 text-xs text-white/45">{list.data.meta.total} talent</p>}
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {rows.map((t) => <TalentCard key={t.id} t={t} inList={!!sl.has?.(t.id)} busy={!!sl.isBusy?.(t.id)} onAdd={add} />)}
          </div>
          <Pager meta={list.data?.meta} onPage={(p) => set('page', String(p))} />
        </section>
      </div>
    </div>
  );
}