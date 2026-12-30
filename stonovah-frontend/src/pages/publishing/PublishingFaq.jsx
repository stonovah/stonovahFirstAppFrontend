import React, { useMemo, useState } from 'react';
import { FiSearch } from 'react-icons/fi';
import { publishingApi } from '../../api/publishing';
import { usePubConfig, usePubLoad } from '../admin/publishing/pubLive';
import { Eyebrow, Heading, Card, LinkBtn, Loading, ErrorLine, Breadcrumb, inputCls, mono } from '../admin/publishing/pubUi';
import { Accordion, EmptyState } from './pubBits';

export default function PublishingFaq() {
  const { config } = usePubConfig();
  const { data, loading, error } = usePubLoad(() => publishingApi.faqs(), []);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('ALL');

  const faqs = useMemo(() => [...(data ?? [])].sort((a, b) => Number(b.pinned) - Number(a.pinned)), [data]);
  const cats = useMemo(() => [...new Set(faqs.map((f) => f.category).filter(Boolean))], [faqs]);
  const shown = faqs.filter((f) => (cat === 'ALL' || f.category === cat) && (!q.trim() || `${f.question} ${f.answer}`.toLowerCase().includes(q.trim().toLowerCase())));
  const contact = config?.contact;

  return (
    <>
      <section className="mx-auto max-w-4xl px-6 pt-8">
        <Breadcrumb items={[{ label: 'Home', to: '/' }, { label: 'Publishing', to: '/publishing' }, { label: 'FAQ' }]} />
        <div className="mt-10 space-y-5">
          <Eyebrow>Publishing desk · frequently asked questions</Eyebrow>
          <Heading>Clear answers for authors &amp; publishers.</Heading>
          <p className="text-base text-white/60">Everything you need to know about our publishing services, royalties and the ebook store.</p>
        </div>

        <Card className="mt-10 space-y-4 p-5">
          <div className="relative">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-white/35" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search questions…" className={`${inputCls} pl-9`} />
          </div>
          {cats.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {['ALL', ...cats].map((c) => (
                <button key={c} type="button" onClick={() => setCat(c)} className={`cursor-pointer rounded-md px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider ${cat === c ? 'bg-red-600 text-white' : 'bg-white/5 text-white/60 hover:text-white'}`}>{c === 'ALL' ? 'All questions' : c}</button>
              ))}
            </div>
          )}
        </Card>

        <div className="mt-8">
          {loading && <Loading />}
          <ErrorLine>{error}</ErrorLine>
          {!loading && !error && (shown.length ? <Accordion items={shown} /> : <EmptyState title="No questions found" message={q ? 'Try different words.' : 'Questions will appear here soon.'} />)}
        </div>

        <Card className="mt-14 p-7">
          <p className={`${mono} text-red-400`}>Direct inquiries</p>
          <h2 className="mt-2 text-2xl font-black">Still have questions about your manuscript or catalogue release?</h2>
          <p className="mt-2 text-sm text-white/55">Speak directly with an editor or publishing architect.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <LinkBtn to="/publishing/request">Request a service</LinkBtn>
            {contact?.email && <LinkBtn href={`mailto:${contact.email}`} variant="outline">{contact.email}</LinkBtn>}
          </div>
        </Card>
      </section>
    </>
  );
}