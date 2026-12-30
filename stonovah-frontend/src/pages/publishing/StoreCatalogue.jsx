import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiArrowRight, FiBookOpen, FiSearch, FiShield } from 'react-icons/fi';
import { publishingApi } from '../../api/publishing';
import { usePubLoad } from '../admin/publishing/pubLive';
import { Loading, ErrorLine, Select, Pagination, inputCls, Btn, mono } from '../admin/publishing/pubUi';
import { EmptyState, Reveal, SectionHead } from './pubBits';
import { BookCard, Cover, useDebounced } from './storeBits';
import { hasStoreFilters, parseStoreFilters, storeApiParams, storeUrlParams } from '../../utils/publishingCustomer';

const SORTS = [
  { value: 'newest', label: 'Newest first' }, { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' }, { value: 'title', label: 'Title A to Z' },
];

export default function StoreCatalogue() {
  const [sp, setSp] = useSearchParams();
  const spKey = sp.toString();
  const lastWritten = useRef(spKey);
  const skipWrite = useRef(false);
  const initial = parseStoreFilters(sp);
  const [search, setSearch] = useState(initial.search);
  const [genre, setGenre] = useState(initial.genre);
  const [minPrice, setMin] = useState(initial.minPrice);
  const [maxPrice, setMax] = useState(initial.maxPrice);
  const [sort, setSort] = useState(initial.sort);
  const [page, setPage] = useState(initial.page);
  const q = useDebounced(search.trim());
  const lo = useDebounced(minPrice);
  const hi = useDebounced(maxPrice);

  useEffect(() => {
    if (spKey === lastWritten.current) return;
    skipWrite.current = true;
    const f = parseStoreFilters(new URLSearchParams(spKey));
    setSearch(f.search);
    setGenre(f.genre);
    setMin(f.minPrice);
    setMax(f.maxPrice);
    setSort(f.sort);
    setPage(f.page);
    lastWritten.current = spKey;
  }, [spKey]);

  useEffect(() => {
    if (skipWrite.current) { skipWrite.current = false; return; }
    const nextKey = storeUrlParams({ search: q, genre, minPrice: lo, maxPrice: hi, sort, page }).toString();
    if (nextKey !== spKey) {
      lastWritten.current = nextKey;
      setSp(new URLSearchParams(nextKey), { replace: true });
    }
  }, [q, genre, lo, hi, sort, page, spKey, setSp]);

  const genres = usePubLoad(() => publishingApi.store.genres(), []);
  const books = usePubLoad(
    () => publishingApi.store.books(storeApiParams({ search: q, genre, minPrice: lo, maxPrice: hi, sort, page })),
    [q, genre, lo, hi, sort, page],
  );
  const list = books.data?.data ?? [];
  const meta = books.data?.meta;
  const filtered = hasStoreFilters({ search: q, genre, minPrice: lo, maxPrice: hi });
  const clear = () => { setSearch(''); setGenre(''); setMin(''); setMax(''); setSort('newest'); setPage(1); };
  const activeCount = Number(!!q) + Number(!!genre) + Number(!!lo) + Number(!!hi) + Number(sort !== 'newest');
  const spotlight = list.slice(0, 3);
  const genreOptions = genres.data ?? [];

  return (
    <>
      <section className="relative overflow-hidden border-b border-white/[0.06]">
        <div className="pointer-events-none absolute -left-32 -top-40 h-96 w-96 rounded-full bg-red-600/15 blur-[120px]" />
        <div className="pointer-events-none absolute -right-24 top-10 h-80 w-80 rounded-full bg-white/5 blur-[120px]" />
        <div className="relative mx-auto grid max-w-7xl gap-12 px-6 pb-16 pt-14 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:pb-20 lg:pt-20">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-red-500/25 bg-red-500/10 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-red-300">
              <FiBookOpen className="text-sm" /> Stonovah ebook store
            </div>
            <h1 className="mt-6 text-5xl font-black leading-[0.95] tracking-tight md:text-7xl">
              Stories worth <span className="text-[#e10613]">keeping.</span>
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-relaxed text-white/60 md:text-lg">
              Bold new writing from Nigerian and African voices. Find something you love, pay securely, and start reading in minutes.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#shelf" className="inline-flex items-center gap-2 rounded-full bg-[#e10613] px-6 py-3.5 text-[11px] font-bold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#c40510]">
                Explore the shelf <FiArrowRight />
              </a>
              <Link to="/publishing/sell" className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.03] px-6 py-3.5 text-[11px] font-bold uppercase tracking-[0.12em] text-white/75 transition-colors hover:border-white/35 hover:text-white">
                Publish with us
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-8 gap-y-4 border-t border-white/10 pt-6 text-xs text-white/50">
              <span className="inline-flex items-center gap-2"><FiBookOpen className="text-red-500" /> Curated catalogue</span>
              <span className="inline-flex items-center gap-2"><FiShield className="text-red-500" /> Secure Paystack checkout</span>
              <span className="inline-flex items-center gap-2"><FiArrowRight className="text-red-500" /> Instant access</span>
            </div>
          </div>
          <div className="relative hidden lg:block">
            <div className="absolute -inset-10 rounded-full bg-red-600/10 blur-3xl" />
            <div className="relative flex rotate-[-4deg] justify-center gap-4">
              {Array.from({ length: 3 }).map((_, i) => {
                const book = spotlight[i];
                const size = i === 1 ? 'z-10 w-44 translate-y-6' : 'w-40';
                const frame = `${size} aspect-2/3 overflow-hidden rounded-xl border border-white/10 bg-[#141414] shadow-2xl shadow-black/70 transition-transform duration-300 hover:-translate-y-2`;
                return book ? (
                  <Link key={book.id} to={`/publishing/store/books/${book.slug}`} className={frame}>
                    <Cover src={book.coverUrl} alt={book.title} className="h-full rounded-xl" emptyLabel="No cover yet" />
                  </Link>
                ) : (
                  <div key={i} className={`${frame} flex flex-col items-center justify-center gap-2 border-dashed bg-white/[0.03] text-white/25`}>
                    <FiBookOpen className="text-2xl" />
                    <span className="px-2 text-center font-mono text-[9px] font-bold uppercase tracking-[0.14em]">No book yet</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section id="shelf" className="relative mx-auto max-w-7xl px-6 pb-24 pt-16">
        <SectionHead eyebrow="The shelf" title="Find your next read" sub="Every title is a digital ebook. Filter by genre, price or title to narrow it down."
          right={<span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-white/55">{meta?.total ?? 0} titles</span>} />

        <div className="grid gap-8 lg:grid-cols-[270px_1fr]">
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-2xl border border-white/[0.08] bg-[#121212] p-5 shadow-2xl shadow-black/30">
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-4">
                <p className={`${mono} text-white/70`}>Refine</p>
                {activeCount > 0 && <span className="rounded-full bg-red-500/15 px-2 py-1 font-mono text-[9px] font-bold text-red-300">{activeCount} active</span>}
              </div>
              <div className="mt-5 space-y-6">
                <div>
                  <p className={`${mono} mb-2 text-white/45`}>Search</p>
                  <div className="relative">
                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-white/35" />
                    <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Title, author or ISBN" className={`${inputCls} pl-9`} />
                  </div>
                </div>
                <div>
                  <p className={`${mono} mb-2 text-white/45`}>Genre</p>
                  <Select value={genre} onChange={(v) => { setGenre(v); setPage(1); }} placeholder="All genres"
                    options={[{ value: '', label: 'All genres' }, ...genreOptions.map((g) => ({ value: g.name, label: `${g.name} (${g.count})` }))]} />
                  {genreOptions.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {genreOptions.slice(0, 6).map((g) => (
                        <button key={g.id ?? g.name} type="button" onClick={() => { setGenre(genre === g.name ? '' : g.name); setPage(1); }}
                          className={`cursor-pointer rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-colors ${genre === g.name ? 'border-red-500/50 bg-red-500/15 text-red-300' : 'border-white/10 bg-white/[0.02] text-white/50 hover:border-white/25 hover:text-white'}`}>
                          {g.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <p className={`${mono} mb-2 text-white/45`}>Price range (₦)</p>
                  <div className="grid grid-cols-2 gap-2">
                    <input inputMode="numeric" placeholder="Min" value={minPrice} onChange={(e) => { setMin(e.target.value.replace(/\D/g, '')); setPage(1); }} className={inputCls} />
                    <input inputMode="numeric" placeholder="Max" value={maxPrice} onChange={(e) => { setMax(e.target.value.replace(/\D/g, '')); setPage(1); }} className={inputCls} />
                  </div>
                </div>
                <div>
                  <p className={`${mono} mb-2 text-white/45`}>Sort by</p>
                  <Select value={sort} onChange={(v) => { setSort(v); setPage(1); }} options={SORTS} />
                </div>
                {(filtered || sort !== 'newest') && <Btn variant="soft" onClick={clear} className="w-full">Clear filters</Btn>}
              </div>
            </div>
          </aside>

          <div>
            <ErrorLine>{books.error}</ErrorLine>
            {books.loading && !books.data && <Loading />}
            {books.data && (
              <>
                {list.length ? (
                  <div className={`grid gap-6 sm:grid-cols-2 xl:grid-cols-3 ${books.loading ? 'opacity-60' : ''}`}>
                    {list.map((b, i) => (
                      <Reveal key={b.id} delay={Math.min(i, 6) * 0.04} className="h-full"><BookCard b={b} /></Reveal>
                    ))}
                  </div>
                ) : (
                  <EmptyState title={filtered ? 'No books match your filters' : 'No books in the store yet'} message={filtered ? 'Try different words or widen the price range.' : 'New titles are added regularly. Check back soon.'}
                    action={filtered ? <Btn variant="soft" onClick={clear}>Clear filters</Btn> : undefined} />
                )}
                {meta && meta.pages > 1 && <div className="mt-10 flex justify-center"><Pagination page={page} pages={meta.pages} onPage={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: 'smooth' }); }} /></div>}
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
