import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { FiArrowLeft, FiCalendar, FiMapPin, FiMinus, FiPlus, FiCopy, FiCheck, FiShield } from 'react-icons/fi';
import Navbar from '../components/Navbar/Navbar';
import Footer from '../components/Footer/Footer';
import { publicApi } from '../api/public';
import { apiErrorMessage } from '../api/apiClient';
import { useFeeRate } from './steps/helpers';
import { eventFacts, fmtDay, fmtTime, naira, remaining, startCheckout } from './public/publicLive';
import { MAX_PER_TYPE, Waitlist } from '../components/tickets/TicketPicker';
import { absoluteUrl, copyText, eventUrl, ticketUrl } from '../utils/slug';

const mono = 'font-mono text-[10px] font-bold uppercase tracking-[0.18em]';
const card = 'rounded-xl border border-white/[0.07] bg-[#161616]';
const fadeInUp = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.25, 0.1, 0.25, 1] } } };

const Shell = ({ children }) => (
  <main className="min-h-screen bg-brand-black font-sans text-white antialiased selection:bg-red-600 selection:text-white">
    <Navbar />
    {children}
    <Footer />
  </main>
);

export default function TicketDetailPage() {
  const { slug, ticketSlug } = useParams();
  const navigate = useNavigate();
  const feeRate = useFeeRate();
  const [state, setState] = useState({ data: null, error: '', loading: true, notFound: false });
  const [qty, setQty] = useState(1);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let live = true;
    setState({ data: null, error: '', loading: true, notFound: false });
    publicApi.ticket(slug, ticketSlug)
      .then((data) => { if (live) setState({ data, error: '', loading: false, notFound: false }); })
      .catch((e) => {
        if (!live) return;
        const notFound = e?.response?.status === 404;
        setState({ data: null, loading: false, notFound, error: notFound ? '' : apiErrorMessage(e, 'Could not load this ticket.') });
      });
    return () => { live = false; };
  }, [slug, ticketSlug]);

  const result = state.data;
  const event = result?.event;
  const tier = result?.tier;

  useEffect(() => {
    if (event) document.title = `${tier?.name || 'Ticket'} | ${event.title} | Stonovah`;
  }, [event, tier]);

  useEffect(() => {
    if (!result || !tier) return;
    const canonical = ticketUrl(result.canonicalEventSlug || event.slug, result.canonicalTicketSlug || tier.slug);
    if (canonical !== `/events/${encodeURIComponent(slug)}/tickets/${encodeURIComponent(ticketSlug)}`) {
      navigate(canonical, { replace: true });
    }
  }, [result, event, tier, slug, ticketSlug, navigate]);

  useEffect(() => {
    if (tier) setQty(remaining(tier) > 0 ? 1 : 0);
  }, [tier]);

  if (state.loading) {
    return <Shell><p className={`${mono} mx-auto max-w-5xl px-5 py-24 text-center text-white/40`}>Loading ticket…</p></Shell>;
  }
  if (state.notFound || state.error || !event || !tier) {
    return (
      <Shell>
        <div className="mx-auto max-w-xl px-5 py-24">
          <div className="flex flex-col items-center rounded-xl border border-dashed border-white/10 bg-white/[0.02] px-6 py-14 text-center">
            <h1 className="text-xl font-bold">{state.notFound ? 'Ticket not found' : 'Something went wrong'}</h1>
            <p className="mt-2 max-w-sm text-xs leading-relaxed text-white/50">
              {state.notFound ? 'This ticket type may no longer be available or the event is not live.' : state.error}
            </p>
            <Link to="/events" className="mt-6 inline-flex items-center gap-2 rounded-md bg-[#e10613] px-5 py-3 text-[11px] font-bold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#c40510]">
              Browse all events
            </Link>
          </div>
        </div>
      </Shell>
    );
  }

  const left = remaining(tier);
  const cap = Math.min(left, MAX_PER_TYPE);
  const ended = eventFacts(event).ended;
  const subtotal = tier.price * qty;
  const buyerPays = event.feeHandling === 'BUYER_ADDED';
  const fee = buyerPays ? Math.round(subtotal * feeRate) : 0;
  const total = subtotal + fee;
  const link = absoluteUrl(ticketUrl(result.canonicalEventSlug || event.slug, result.canonicalTicketSlug || tier.slug));

  const copyLink = async () => {
    try {
      if (await copyText(link)) {
        setCopied(true);
        toast.success('Ticket link copied');
        setTimeout(() => setCopied(false), 1800);
      } else toast.error('Could not copy link');
    } catch { toast.error('Could not copy link'); }
  };

  return (
    <Shell>
      <div className="bg-[radial-gradient(ellipse_at_top_left,rgba(225,6,19,0.14),transparent_50%)]">
        <div className="mx-auto max-w-5xl px-5 py-10 space-y-8">
          <Link to={eventUrl(result.canonicalEventSlug || event.slug)} className={`${mono} inline-flex items-center gap-2 text-white/50 transition-colors hover:text-white`}>
            <FiArrowLeft /> Back to {event.title}
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <motion.div initial="hidden" animate="visible" variants={fadeInUp} className="lg:col-span-7 space-y-6">
              <div className={`${card} p-2`}>
                <div className="relative aspect-[16/9] overflow-hidden rounded-lg bg-[linear-gradient(135deg,#2a0508,#0f0f0f_70%)]">
                  {event.posterUrl && <img src={event.posterUrl} alt={event.title} className="h-full w-full object-cover" />}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                  <span className="absolute left-4 top-4 rounded bg-[#e10613] px-2 py-1 font-mono text-[9px] font-bold uppercase tracking-[0.14em]">
                    Direct ticket link
                  </span>
                </div>
              </div>

              <div className="space-y-4">
                <p className={`flex items-center gap-2 ${mono} text-red-500`}>
                  <span className="h-1.5 w-1.5 rounded-full bg-red-500" /> Ticket type
                </p>
                <h1 className="text-4xl font-black uppercase leading-[0.98] tracking-tight sm:text-5xl">{tier.name}</h1>
                <p className={`${mono} text-xs text-white/60`}>for {event.title}</p>
                {tier.description && <p className="whitespace-pre-line text-sm leading-relaxed text-white/65">{tier.description}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className={`${card} flex items-start gap-3 p-4`}>
                  <FiCalendar className="mt-0.5 shrink-0 text-lg text-red-500" />
                  <div>
                    <span className={`${mono} block text-[9px] text-white/40`}>Date & time</span>
                    <span className="mt-1 block text-xs font-bold">{fmtDay(event.startAt)}</span>
                    <span className="mt-0.5 block text-[10px] text-white/45">{fmtTime(event.startAt)} (Lagos time)</span>
                  </div>
                </div>
                <div className={`${card} flex items-start gap-3 p-4`}>
                  <FiMapPin className="mt-0.5 shrink-0 text-lg text-red-500" />
                  <div>
                    <span className={`${mono} block text-[9px] text-white/40`}>Venue</span>
                    <span className="mt-1 block text-xs font-bold">{event.venue}</span>
                    {event.venueAddress && <span className="mt-0.5 block text-[10px] text-white/45">{event.venueAddress}</span>}
                  </div>
                </div>
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5 }} className="lg:col-span-5">
              <div className="sticky top-20 space-y-5 rounded-xl border border-white/[0.07] bg-[radial-gradient(ellipse_at_top_right,rgba(225,6,19,0.14),#161616_60%)] p-6">
                <div className="border-b border-white/10 pb-4">
                  <span className={`${mono} block text-[9px] text-red-400`}>Selected ticket</span>
                  <div className="mt-2 flex items-baseline justify-between gap-3">
                    <h2 className="text-xl font-black uppercase">{tier.name}</h2>
                    <span className="text-xl font-mono font-black text-[#FFBF00] shrink-0">{tier.price ? naira(tier.price) : 'Free'}</span>
                  </div>
                  <span className="mt-1 block font-mono text-[10px] text-white/45">
                    {left > 0 ? `${left.toLocaleString()} available` : 'Sold out'}
                    {left > 0 && left <= 10 ? ` • only ${left} left` : ''}
                  </span>
                </div>

                {left > 0 ? (
                  <>
                    <div className="flex items-center justify-between rounded-lg border border-neutral-800 bg-[#1A1A1A] p-3">
                      <span className={`${mono} text-[10px] text-white/60`}>QUANTITY{qty >= cap ? ` (MAX ${cap})` : ''}</span>
                      <div className="flex items-center gap-2">
                        <button type="button" aria-label="Fewer tickets" disabled={ended || qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded bg-[#2A2A2A] hover:bg-[#E50914] disabled:opacity-40 disabled:cursor-not-allowed"><FiMinus /></button>
                        <input aria-label="Ticket quantity" inputMode="numeric" value={qty} disabled={ended}
                          onChange={(e) => setQty(Math.min(cap, Math.max(1, parseInt(e.target.value.replace(/\D/g, ''), 10) || 1)))}
                          className="w-10 bg-transparent text-center text-sm font-mono font-bold focus:outline-none focus:text-[#FFBF00]" />
                        <button type="button" aria-label="More tickets" disabled={ended || qty >= cap} onClick={() => setQty((q) => Math.min(cap, q + 1))} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded bg-[#2A2A2A] hover:bg-[#E50914] disabled:opacity-40 disabled:cursor-not-allowed"><FiPlus /></button>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs font-mono">
                      <div className="flex justify-between text-neutral-300"><span>{qty} × {tier.name}</span><span>{subtotal ? naira(subtotal) : 'Free'}</span></div>
                      {buyerPays && subtotal > 0 && <div className="flex justify-between text-neutral-400"><span>Booking fee</span><span>{naira(fee)}</span></div>}
                      <div className="flex justify-between border-t border-neutral-800 pt-2 text-sm font-bold"><span>Total</span><span className="text-[#FFBF00]">{total ? naira(total) : 'Free'}</span></div>
                    </div>

                    <button type="button" disabled={ended}
                      onClick={() => startCheckout(navigate, event, [{ tierId: tier.id, quantity: qty }])}
                      className={`w-full py-4 rounded-xl font-black text-xs uppercase tracking-wider transition ${ended ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed' : 'bg-[#E50914] hover:bg-red-700 text-white shadow-xl shadow-red-950/50 cursor-pointer'}`}>
                      {ended ? 'This event has ended' : total ? `Continue to checkout • ${naira(total)}` : 'Continue to checkout'}
                    </button>
                  </>
                ) : (
                  <div className="space-y-3">
                    <span className={`${mono} block text-[10px] text-[#E50914]`}>// Sold out</span>
                    {!ended && <Waitlist event={event} tier={tier} />}
                    <Link to={eventUrl(result.canonicalEventSlug || event.slug)} className="block text-center text-xs font-bold text-[#FFBF00] hover:text-white">
                      See other ticket types
                    </Link>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <span className={`${mono} flex items-center gap-1.5 text-[9px] text-white/45`}><FiShield className="text-red-500" /> Secure checkout with Paystack</span>
                  <button type="button" onClick={copyLink} className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#FFBF00] hover:text-white cursor-pointer">
                    {copied ? <FiCheck /> : <FiCopy />} {copied ? 'Copied' : 'Copy link'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </Shell>
  );
}
