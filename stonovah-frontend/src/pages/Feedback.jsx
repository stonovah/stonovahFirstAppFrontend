import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { FiSend, FiCheck, FiStar, FiMessageSquare, FiShield } from 'react-icons/fi';
import Navbar from '../components/Navbar/Navbar';
import Footer from '../components/Footer/Footer';
import { feedbackApi, newFeedbackToken } from '../api/feedback';
import { apiErrorMessage } from '../api/apiClient';
import { useAuth } from '../context/AuthContext';

const CATEGORIES = [
  ['GENERAL', 'General feedback'],
  ['BUG_REPORT', 'Bug report'],
  ['FEATURE_REQUEST', 'Feature request'],
  ['EVENT_ISSUE', 'Event issue'],
  ['TICKET_ISSUE', 'Ticket issue'],
  ['PAYMENT_ISSUE', 'Payment issue'],
  ['COMPLIMENT', 'Compliment'],
  ['OTHER', 'Other'],
];

const empty = { category: 'GENERAL', subject: '', message: '', rating: 0, isAnonymous: false };
const mono = 'font-mono text-[10px] font-bold uppercase tracking-[0.18em]';
const inputCls = 'w-full rounded-lg border border-white/10 bg-[#0f0f0f] px-4 py-3 text-sm text-white placeholder:text-white/30 [color-scheme:dark] focus:border-red-500/60 focus:outline-none focus:ring-1 focus:ring-red-500/40';

export default function Feedback() {
  const { user } = useAuth();
  const [f, setF] = useState(empty);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const tokenRef = useRef(null);

  const errs = {
    subject: f.subject.trim().length < 3 ? 'Enter a subject (at least 3 characters)' : f.subject.trim().length > 120 ? 'Subject must be 120 characters or fewer' : '',
    message: f.message.trim().length < 5 ? 'Tell us a bit more (at least 5 characters)' : f.message.trim().length > 2000 ? 'Message must be 2,000 characters or fewer' : '',
  };
  const valid = !errs.subject && !errs.message;
  const show = (k) => (touched ? errs[k] : '');

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const onSubmit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (!valid || busy) return;
    setBusy(true);
    if (!tokenRef.current) tokenRef.current = newFeedbackToken();
    try {
      const res = await feedbackApi.submit({
        category: f.category,
        subject: f.subject.trim(),
        message: f.message.trim(),
        ...(f.rating ? { rating: f.rating } : {}),
        isAnonymous: !!f.isAnonymous,
      }, tokenRef.current);
      tokenRef.current = null;
      setDone(res);
      setF(empty);
      setTouched(false);
      toast.success(res.duplicate ? 'You already sent this feedback' : res.message || 'Thank you for your feedback');
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Could not submit your feedback.'));
    } finally { setBusy(false); }
  };

  return (
    <main className="min-h-screen bg-brand-black font-sans text-white antialiased selection:bg-red-600 selection:text-white">
      <Navbar />
      <div className="bg-[radial-gradient(ellipse_at_top_left,rgba(225,6,19,0.14),transparent_50%)]">
        <div className="mx-auto max-w-3xl px-5 py-12 space-y-10">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <p className={`${mono} flex items-center gap-2 text-red-500`}><span className="h-1.5 w-1.5 rounded-full bg-red-500" /> // We are listening</p>
            <h1 className="text-4xl font-black uppercase leading-[0.98] tracking-tight sm:text-6xl">Share your <span className="text-[#E50914]">feedback</span></h1>
            <p className="max-w-xl text-sm leading-relaxed text-white/55">
              Tell us what worked, what did not, or what you would like to see next. Reports about an event, ticket, or payment help us fix issues faster.
            </p>
          </motion.div>

          {done ? (
            <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center rounded-xl border border-white/10 bg-[#161616] px-6 py-14 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-red-500/15 text-red-500"><FiCheck className="text-2xl" /></div>
              <h2 className="mt-5 text-2xl font-black uppercase">{done.duplicate ? 'Already received' : 'Thank you'}</h2>
              <p className="mt-2 max-w-md text-sm text-white/55">
                {done.duplicate ? 'We already have this feedback from you. Our team reviews every submission.' : 'Your feedback has been sent to our team. We read every message and use it to improve Stonovah.'}
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <button type="button" onClick={() => { tokenRef.current = null; setDone(null); }} className="cursor-pointer rounded-md bg-[#E50914] px-5 py-3 text-[11px] font-bold uppercase tracking-[0.12em] hover:bg-red-700">Send more feedback</button>
                <Link to="/events" className="rounded-md border border-white/15 px-5 py-3 text-[11px] font-bold uppercase tracking-[0.12em] hover:bg-white/5">Browse events</Link>
              </div>
            </motion.div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-6 rounded-xl border border-white/[0.07] bg-[#161616] p-6 md:p-8">
              <div className="flex items-center gap-3 border-b border-white/5 pb-5">
                <FiMessageSquare className="text-lg text-red-500" />
                <div>
                  <h2 className="text-base font-bold">Tell us what is on your mind</h2>
                  <p className="text-xs text-white/45">Fields marked * are required</p>
                </div>
              </div>

              <label className="block space-y-2">
                <span className={`${mono} block text-[9px] text-white/50`}>Category *</span>
                <select value={f.category} onChange={set('category')} className={`${inputCls} cursor-pointer`}>
                  {CATEGORIES.map(([value, label]) => <option key={value} value={value} className="bg-[#0f0f0f]">{label}</option>)}
                </select>
              </label>

              <label className="block space-y-2">
                <span className={`${mono} block text-[9px] text-white/50`}>Subject *</span>
                <input value={f.subject} maxLength={120} onChange={set('subject')} placeholder="Briefly summarize your feedback" className={inputCls} />
                {show('subject') && <span className="text-xs font-semibold text-red-400">{show('subject')}</span>}
              </label>

              <label className="block space-y-2">
                <div className="flex items-center justify-between">
                  <span className={`${mono} block text-[9px] text-white/50`}>Message *</span>
                  <span className="font-mono text-[9px] text-white/35">{f.message.trim().length}/2000</span>
                </div>
                <textarea value={f.message} maxLength={2000} rows={6} onChange={set('message')} placeholder="Share details, steps to reproduce, or what you enjoyed…" className={`${inputCls} resize-y`} />
                {show('message') && <span className="text-xs font-semibold text-red-400">{show('message')}</span>}
              </label>

              <div className="space-y-2">
                <span className={`${mono} block text-[9px] text-white/50`}>Overall rating (optional)</span>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" aria-label={`${n} star${n !== 1 && 's'}`} onClick={() => setF((x) => ({ ...x, rating: x.rating === n ? 0 : n }))}
                      className={`cursor-pointer rounded p-1 transition-colors ${f.rating >= n ? 'text-[#FFBF00]' : 'text-white/20 hover:text-white/50'}`}>
                      <FiStar className="text-xl" fill={f.rating >= n ? 'currentColor' : 'none'} />
                    </button>
                  ))}
                  {f.rating > 0 && <button type="button" onClick={() => setF((x) => ({ ...x, rating: 0 }))} className="ml-2 cursor-pointer font-mono text-[9px] text-white/40 hover:text-white">Clear</button>}
                </div>
              </div>

              {user ? (
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-white/10 bg-[#0f0f0f] p-4">
                  <input type="checkbox" checked={f.isAnonymous} onChange={(e) => setF((x) => ({ ...x, isAnonymous: e.target.checked }))} className="mt-0.5 h-4 w-4 accent-[#E50914]" />
                  <span className="text-xs text-white/60">
                    <strong className="block text-white">Submit anonymously</strong>
                    We will not link this feedback to your account ({user.email || 'signed in'}).
                  </span>
                </label>
              ) : (
                <div className={`${mono} flex items-start gap-2 rounded-lg border border-white/10 bg-[#0f0f0f] p-4 text-[9px] normal-case tracking-normal text-white/45`}>
                  <FiShield className="mt-0.5 shrink-0 text-sm text-red-500" />
                  <span>You are submitting as a guest. <Link to="/login" className="font-bold text-[#FFBF00] hover:text-white">Sign in</Link> to link feedback to your account, or leave it anonymous.</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/5 pt-5">
                <span className={`${mono} text-[9px] text-white/35`}>// We never share your contact details</span>
                <button type="submit" disabled={busy} className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-[#E50914] px-6 py-3 text-[11px] font-bold uppercase tracking-[0.12em] text-white transition-colors hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed">
                  <FiSend /> {busy ? 'Sending…' : 'Submit feedback'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
      <Footer />
    </main>
  );
}
