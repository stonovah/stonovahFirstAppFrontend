import React from 'react';
import { FiArrowRight, FiCheck } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';
import { usePubConfig, fmtKobo } from '../admin/publishing/pubLive';
import { Eyebrow, Heading, LinkBtn, Card, Loading, ErrorLine, mono } from '../admin/publishing/pubUi';
import { Reveal, SectionHead } from './pubBits';
import { keepPct } from '../seller/sellerBits';

export default function SellPage() {
  const { user } = useAuth();
  const { config: c, error, loading } = usePubConfig();
  if (loading) return <Loading />;
  if (error || !c) return <div className="mx-auto max-w-3xl px-6 py-20"><ErrorLine>{error || 'Could not load this page.'}</ErrorLine></div>;

  const { selling: s, store } = c;
  const mb = Math.round(s.maxManuscriptBytes / 1048576);
  const steps = [
    ['Create your seller account', 'It takes a minute. Add your author profile and a photo.'],
    ['Verify your identity', 'Upload one ID document and add the bank account where you want to be paid.'],
    ['Upload your book', `Add your ${s.allowedFormats.join(' or ')} file (up to ${mb} MB), a cover of at least ${s.minCoverWidth} × ${s.minCoverHeight} px, and your price.`],
    ['We review it', 'Our editors check every title before it goes on sale. You see their feedback in your dashboard.'],
    ['Readers buy and download', 'Readers pay securely on Paystack and download straight away.'],
    ['You get paid', 'Your share is added up into a statement. The Publishing team settles statements in batches and records the bank reference.'],
  ];
  const facts = [
    [keepPct(s.commissionRate), 'of every sale is yours'],
    [`${fmtKobo(store.minPriceKobo)} – ${fmtKobo(store.maxPriceKobo)}`, 'allowed price range'],
    [s.allowedFormats.join(' / '), `formats, up to ${mb} MB`],
  ];

  return (
    <>
      <section className="mx-auto max-w-7xl px-6 pb-12 pt-20">
        <div className="max-w-4xl space-y-6">
          <Eyebrow>Sell on Stonovah</Eyebrow>
          <Heading>Sell your book to readers. <span className="text-[#e10613]">Keep {keepPct(s.commissionRate)}.</span></Heading>
          <p className="max-w-2xl text-base leading-relaxed text-white/60">Upload your finished ebook, set your price and let the Stonovah store do the selling and delivery.</p>
          <div className="flex flex-wrap gap-3">
            {user?.role === 'SELLER'
              ? <LinkBtn to="/seller">Go to your dashboard <FiArrowRight /></LinkBtn>
              : <><LinkBtn to="/publishing/sell/register">Create a seller account <FiArrowRight /></LinkBtn><LinkBtn to="/login" variant="outline">I already have an account</LinkBtn></>}
          </div>
        </div>
        <dl className="mt-12 grid gap-4 sm:grid-cols-3">
          {facts.map(([v, l]) => <Card key={l} className="p-5"><dd className="text-2xl font-black">{v}</dd><dt className={`${mono} mt-1 text-white/40`}>{l}</dt></Card>)}
        </dl>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-16">
        <SectionHead eyebrow="How it works" title="From upload to payout" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map(([t, b], i) => (
            <Reveal key={t} delay={i * 0.05}>
              <Card className="h-full p-6">
                <p className={`text-4xl font-black ${i === 0 ? 'text-[#e10613]' : 'text-white/[0.14]'}`}>{String(i + 1).padStart(2, '0')}</p>
                <h3 className="mt-3 font-bold">{t}</h3>
                <p className="mt-2 text-xs leading-relaxed text-white/55">{b}</p>
              </Card>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-6 py-8">
        <Card className="space-y-3 p-6">
          <p className={`${mono} text-red-400`}>Good to know</p>
          <ul className="space-y-2 text-sm text-white/65">
            {[
              'You must own the rights to the book you upload.',
              `Payouts are made by the Publishing team after a statement is generated. Statements are created once your balance reaches ${c.selling.minPayout ? fmtKobo(c.selling.minPayout) : 'the minimum payout'}, and you are told when one is ready.`,
              'If a sale is refunded after you were paid, that amount is taken off your next statement.',
              'Your price can be changed at any time. A new price applies to new orders only.',
            ].map((t) => <li key={t} className="flex gap-2"><FiCheck className="mt-1 shrink-0 text-red-500" />{t}</li>)}
          </ul>
        </Card>
      </section>
    </>
  );
}