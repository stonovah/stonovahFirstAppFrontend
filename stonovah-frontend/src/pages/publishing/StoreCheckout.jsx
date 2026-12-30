import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FiArrowLeft, FiCheckCircle, FiLock, FiShield } from 'react-icons/fi';
import { publishingApi } from '../../api/publishing';
import { apiErrorMessage, apiFieldErrors } from '../../api/apiClient';
import { useAuth } from '../../context/AuthContext';
import { usePubLoad, fmtKobo, fmtBytes } from '../admin/publishing/pubLive';
import { Card, Loading, ErrorLine, FormField, inputCls, Heading, Eyebrow, mono } from '../admin/publishing/pubUi';
import { Cover } from './storeBits';
import { buildCheckoutPayload, customerBuyerDetails } from '../../utils/publishingCustomer';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function StoreCheckout() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user, status } = useAuth();
  const { data: b, loading, error } = usePubLoad(() => publishingApi.store.book(slug), [slug]);
  const [f, setF] = useState(() => {
    const details = customerBuyerDetails(user);
    return { name: details.name === 'Reader' ? '' : details.name, email: details.email, email2: details.email };
  });
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [serverErrors, setServerErrors] = useState({});
  const isCustomer = user?.role === 'CUSTOMER';

  if (loading || status === 'loading') return <Loading />;
  if (error || !b) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-6 py-20">
        <ErrorLine>{error || 'This book is not available.'}</ErrorLine>
        <Link to="/publishing/store" className="text-xs underline">Back to the store</Link>
      </div>
    );
  }

  const errs = {
    name: f.name.trim().length < 2 && 'Enter your full name',
    email: !EMAIL.test(f.email.trim()) && 'Enter a valid email address',
    email2: f.email2.trim().toLowerCase() !== f.email.trim().toLowerCase() && 'The two emails do not match',
  };
  const fieldErrors = {
    name: serverErrors.name || serverErrors.buyerName,
    email: serverErrors.email || serverErrors.buyerEmail,
    email2: serverErrors.email2 || serverErrors.confirmEmail,
  };
  const show = (k) => fieldErrors[k] || (touched ? errs[k] || undefined : undefined);

  const submit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (Object.values(errs).some(Boolean)) return;
    if (busy) return;
    setBusy(true); setMsg(''); setServerErrors({});
    try {
      const payload = buildCheckoutPayload({ bookId: b.id, buyerName: f.name, buyerEmail: f.email, user });
      const r = await publishingApi.store.checkout(payload);
      const reference = r.reference || r.orderReference;
      const token = r.orderToken;
      if (token) {
        if (reference) sessionStorage.setItem(`publishing:order:${reference}`, token);
        if (r.orderReference) sessionStorage.setItem(`publishing:order:${r.orderReference}`, token);
      }
      if (!r.authorizationUrl) {
        if (token) {
          navigate(`/publishing/store/return/${token}${reference ? `?reference=${encodeURIComponent(reference)}` : ''}`, { replace: true });
          return;
        }
        throw new Error('Payment could not be started.');
      }
      window.location.assign(r.authorizationUrl);
    } catch (err) {
      const server = apiFieldErrors(err);
      setServerErrors(server);
      const fieldKeys = ['name', 'email', 'email2', 'buyerName', 'buyerEmail', 'confirmEmail'];
      const hasFieldError = Object.keys(server).some((key) => fieldKeys.includes(key));
      setMsg(hasFieldError ? 'Please check the highlighted details.' : apiErrorMessage(err, 'We could not start your payment. Please try again.'));
      setBusy(false);
    }
  };

  return (
    <section className="relative mx-auto max-w-6xl px-6 pt-10">
      <div className="pointer-events-none absolute -left-32 -top-40 h-80 w-80 rounded-full bg-red-600/10 blur-[120px]" />
      <Link to={`/publishing/store/books/${b.slug}`} className="relative inline-flex items-center gap-2 font-mono text-xs font-bold text-white/55 hover:text-white"><FiArrowLeft /> Back to the book</Link>
      <div className="relative mt-6 space-y-3"><Eyebrow>Secure checkout</Eyebrow><Heading className="text-4xl! md:text-5xl!">Almost there.</Heading><p className="max-w-xl text-sm leading-relaxed text-white/55">Confirm your details and pay securely on Paystack. Your ebook will be ready straight after payment.</p></div>

      <div className="relative mt-8 grid gap-8 lg:grid-cols-12">
        <form onSubmit={submit} noValidate className="space-y-5 lg:col-span-7">
          <Card className="space-y-5 p-6 md:p-8">
            <div className="border-b border-white/10 pb-3">
              <p className={`${mono} text-red-400`}>Your details</p>
              <h2 className="mt-1 text-xl font-black">{user ? 'Confirm where we should send your book' : 'Where should we send your book?'}</h2>
            </div>
            {user && (
              <p className="flex items-start gap-3 rounded-lg border border-emerald-500/25 bg-emerald-500/8 p-4 text-sm text-emerald-100">
                <FiCheckCircle className="mt-0.5 shrink-0 text-emerald-400" />
                <span>{isCustomer ? 'Your order email is taken from your account. You can confirm the name below.' : 'We have prefilled your account details. You can change them below.'}</span>
              </p>
            )}
            <FormField label="Full name" required error={show('name')}>
              <input autoComplete="name" maxLength={120} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={inputCls} />
            </FormField>
            <div className="grid gap-4 md:grid-cols-2">
              <FormField label="Email" required error={show('email')}>
                <input type="email" autoComplete="email" value={f.email} readOnly={isCustomer} onChange={(e) => setF({ ...f, email: e.target.value })} className={`${inputCls} ${isCustomer ? 'cursor-not-allowed opacity-70' : ''}`} />
              </FormField>
              <FormField label="Confirm email" required error={show('email2')}>
                <input type="email" autoComplete="off" value={f.email2} readOnly={isCustomer} onChange={(e) => setF({ ...f, email2: e.target.value })} className={`${inputCls} ${isCustomer ? 'cursor-not-allowed opacity-70' : ''}`} />
              </FormField>
            </div>
            <p className="text-[11px] text-white/45">Your download link is emailed to this address and also shown on screen after payment, so double-check it.</p>
            {isCustomer && <p className="text-[11px] text-white/45">After payment, your book appears in <Link to="/publishing/library" className="font-bold text-red-400">your library</Link>.</p>}
            {!user && <p className="text-[11px] text-white/45">Have a reader account? <Link to="/login" state={{ from: `/publishing/store/checkout/${slug}` }} className="font-bold text-red-400">Sign in</Link> to keep this book in your library.</p>}
            <ErrorLine>{msg}</ErrorLine>
            <button type="submit" disabled={busy}
              className={`flex w-full items-center justify-center gap-2 rounded-xl py-4 text-xs font-black uppercase tracking-wider transition ${busy ? 'cursor-not-allowed bg-white/10 text-white/40' : 'cursor-pointer bg-[#e10613] text-white hover:bg-[#c40510]'}`}>
              <FiLock /> {busy ? 'Please wait…' : `Pay ${fmtKobo(b.priceKobo)}`}
            </button>
            <p className="flex items-center justify-center gap-1.5 text-center text-[10px] text-white/40"><FiShield className="text-red-500" /> You will pay on Paystack’s secure page. We never see your card details.</p>
          </Card>
        </form>

        <aside className="lg:col-span-5">
          <Card className="space-y-4 border-t-2 border-t-[#e10613] p-6 lg:sticky lg:top-24">
            <p className={`${mono} text-white/45`}>Order summary</p>
            <div className="flex gap-4">
              <div className="w-20 shrink-0"><Cover src={b.coverUrl} alt={b.title} className="rounded-md" /></div>
              <div className="min-w-0">
                <p className="font-bold leading-snug">{b.title}</p>
                <p className="mt-1 text-xs text-white/50">{b.author.name}</p>
                <p className="mt-2 text-[11px] text-white/40">Digital ebook · {b.formats.map((x) => `${x.format} ${fmtBytes(x.sizeBytes)}`).join(' · ')}</p>
              </div>
            </div>
            <div className="flex justify-between border-t border-white/10 pt-4 text-sm font-bold"><span>Total</span><span className="text-[#e10613]">{fmtKobo(b.priceKobo)}</span></div>
            <p className="text-[11px] leading-relaxed text-white/40">Your link works for {b.delivery.windowHours} hours and up to {b.delivery.maxDownloads} downloads. For your personal use.</p>
          </Card>
        </aside>
      </div>
    </section>
  );
}
