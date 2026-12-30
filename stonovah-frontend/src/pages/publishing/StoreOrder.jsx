import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiAlertTriangle, FiBookOpen, FiCheckCircle, FiDownload, FiLoader, FiMail } from 'react-icons/fi';
import { publishingApi } from '../../api/publishing';
import { drmCustomerApi, drmGuestApi } from '../../api/drm';
import { apiErrorMessage } from '../../api/apiClient';
import { openSigned } from '../../api/pubHttp';
import { useAuth } from '../../context/AuthContext';
import useStatusPolling from '../../hooks/useStatusPolling';
import { drmErrorInfo } from '../../utils/drm';
import ProtectedReader from './ProtectedReader';
import DrmPreparationIndicator from './DrmPreparationIndicator';
import { fmtKobo, fmtBytes, fmtDate } from '../admin/publishing/pubLive';
import { Card, Btn, LinkBtn, ErrorLine, mono } from '../admin/publishing/pubUi';
import { Cover } from './storeBits';
import { aggregateDrmPreparationStatus, customerDrmPreparationStatus, guestDrmPreparationStatus, paymentVerdict } from '../../utils/publishingCustomer';

const Wrap = ({ children }) => <div className="mx-auto max-w-2xl px-6 pb-8 pt-14">{children}</div>;
const MAX_VERIFY_ATTEMPTS = 12;

export default function StoreOrder() {
  const { token } = useParams();
  const [sp] = useSearchParams();
  const paystackRef = sp.get('reference') || sp.get('trxref');

  const [o, setO] = useState(null);
  const [error, setError] = useState('');
  const [verdict, setVerdict] = useState(null); // paid | pending | failed | mismatch | unknown
  const [waited, setWaited] = useState(false);
  const [busy, setBusy] = useState('');
  const { user } = useAuth();
  const [drmStateRecord, setDrmState] = useState({ key: '', formats: {} });
  const [customerEntitlementRecord, setCustomerEntitlement] = useState({ key: '', id: '' });
  const [reading, setReading] = useState(null);
  const formatNames = useMemo(
    () => (o?.formats || []).map((f) => (typeof f === 'string' ? f : f?.format)).filter(Boolean),
    [o?.formats],
  );
  const formatKey = formatNames.join(',');
  const drmKey = `${token}:${formatKey}`;
  const drmState = drmStateRecord.key === drmKey ? drmStateRecord.formats : {};
  const orderStatus = o?.status;
  const canDownload = !!o?.access?.canDownload;
  const orderBookId = o?.book?.id;
  const orderTitle = o?.titleSnapshot;
  const entitlementKey = `${user?.id || ''}:${orderBookId || ''}:${orderTitle || ''}`;
  const customerEntitlementId = customerEntitlementRecord.key === entitlementKey ? customerEntitlementRecord.id : '';

  // Load the order. While it is unpaid, ask the server to verify with Paystack and keep checking for a minute or two.
  useEffect(() => {
    let live = true;
    let timer;
    setVerdict(null);
    setWaited(false);
    const run = async (n) => {
      try {
        let ord = await publishingApi.store.order(token);
        const ref = paystackRef || ord.paymentReference || sessionStorage.getItem(`publishing:order:${ord.reference}`);
        let result = paymentVerdict({ order: ord, verification: {}, returnedReference: ref });
        if (result !== 'paid' && ref) {
          try {
            const v = await publishingApi.store.verify(ref);
            if (live) setVerdict(paymentVerdict({ order: ord, verification: v, returnedReference: ref }));
            result = paymentVerdict({ order: ord, verification: v, returnedReference: ref });
            if (result === 'paid' && ord.status !== 'PAID') ord = await publishingApi.store.order(token);
          } catch { /* try again on the next round */ }
        }
        if (!live) return;
        setO(ord); setError('');
        const stop = result === 'paid' || result === 'failed' || result === 'mismatch' || result === 'unknown' || !ref;
        if (stop) return;
        if (n >= MAX_VERIFY_ATTEMPTS) {
          if (live) { setVerdict('unknown'); setWaited(true); }
          return;
        }
        timer = setTimeout(() => run(n + 1), n < 5 ? 3000 : 6000);
      } catch (e) {
        if (live) setError(apiErrorMessage(e, 'We could not load this order.'));
      }
    };
    run(0);
    return () => { live = false; clearTimeout(timer); };
  }, [token, paystackRef]);

  // Stop polling when the server says the payment failed or needs a manual check.
  useEffect(() => { if (verdict === 'failed' || verdict === 'mismatch') setWaited(true); }, [verdict]);

  const checkDrm = useCallback(async (isLive = () => true) => {
    if (orderStatus !== 'PAID' || !canDownload || !formatKey) return;
    let customerItems = null;
    if (user?.role === 'CUSTOMER') {
      try { customerItems = await drmCustomerApi.library(); } catch { customerItems = null; }
    }
    if (!isLive()) return;
    const row = { id: customerEntitlementId, bookId: orderBookId, title: orderTitle, formats: formatNames };
    const entries = await Promise.all(formatKey.split(',').map(async (format) => {
      if (customerItems) return [format, { status: customerDrmPreparationStatus(customerItems, row, format), error: '' }];
      try {
        const boot = await drmGuestApi.bootstrap({ orderToken: token, format });
        return [format, { available: !!boot?.available, status: guestDrmPreparationStatus(boot), error: '' }];
      } catch (e) {
        const status = guestDrmPreparationStatus(null, e);
        return [format, { available: false, status, error: status === 'FAILED' ? drmErrorInfo(e).message : '' }];
      }
    }));
    if (isLive()) setDrmState({ key: drmKey, formats: Object.fromEntries(entries) });
  }, [orderStatus, canDownload, formatKey, token, drmKey, user?.role, customerEntitlementId, orderBookId, orderTitle, formatNames]);

  useEffect(() => {
    if (orderStatus !== 'PAID' || !canDownload || !formatKey) return undefined;
    let live = true;
    const timer = setTimeout(() => checkDrm(() => live), 0);
    return () => { live = false; clearTimeout(timer); };
  }, [checkDrm, orderStatus, canDownload, formatKey]);

  const drmStatuses = formatNames.map((format) => drmState[format]?.status).filter(Boolean);
  const drmAggregateStatus = aggregateDrmPreparationStatus(drmStatuses);
  const drmPreparing = drmAggregateStatus === 'QUEUED' || drmAggregateStatus === 'BUILDING';

  useStatusPolling({
    enabled: orderStatus === 'PAID' && canDownload && drmPreparing,
    check: checkDrm,
    intervalMs: 30_000,
  });

  useEffect(() => {
    if (user?.role !== 'CUSTOMER' || !orderBookId) return undefined;
    let live = true;
    drmCustomerApi.library().then((items) => {
      const match = (Array.isArray(items) ? items : []).find((x) => x.bookId === orderBookId || x.title === orderTitle);
      if (live) setCustomerEntitlement({ key: entitlementKey, id: match?.entitlementId || '' });
    }).catch(() => {});
    return () => { live = false; };
  }, [user?.role, user?.id, orderBookId, orderTitle, entitlementKey]);

  const refresh = useCallback(async () => { try { setO(await publishingApi.store.order(token)); } catch { /* keep the old view */ } }, [token]);

  const download = async (format) => {
    setBusy(format);
    try { openSigned(await publishingApi.store.download(token, format)); setTimeout(refresh, 1500); }
    catch (e) { toast.error(apiErrorMessage(e)); refresh(); }
    setBusy('');
  };
  const resend = async () => {
    setBusy('resend');
    try { const r = await publishingApi.store.resend(token); toast.success(r.emailSent ? 'A fresh link is on its way to your inbox.' : 'Access renewed, but the email could not be sent. Download below.'); await refresh(); }
    catch (e) { toast.error(apiErrorMessage(e)); }
    setBusy('');
  };

  if (error && !o) return <Wrap><ErrorLine>{error}</ErrorLine><Link to="/publishing/store" className="mt-4 inline-block text-xs underline">Back to the store</Link></Wrap>;
  if (!o) return <Wrap><p className="flex items-center gap-2 font-mono text-sm"><FiLoader className="animate-spin" /> Loading your order…</p></Wrap>;

  const c = o.contact || {};
  const a = o.access;
  const bookCard = (
    <div className="flex gap-4">
      <div className="w-16 shrink-0"><Cover src={o.book.coverUrl} alt={o.titleSnapshot} className="rounded" /></div>
      <div>
        <p className={`${mono} text-red-400`}>Order {o.reference}</p>
        <p className="mt-1 font-bold leading-snug">{o.titleSnapshot}</p>
        <p className="text-xs text-white/50">{o.book.authorName}</p>
        <p className="mt-1 text-sm font-black">{fmtKobo(o.priceKobo)}</p>
      </div>
    </div>
  );
  const support = c.email && <a href={`mailto:${c.email}`} className="font-bold underline">{c.email}</a>;
  const receipt = <a href={publishingApi.store.receiptUrl(token)} target="_blank" rel="noreferrer" className="text-[11px] font-bold uppercase tracking-wider text-red-400 hover:text-red-300">Download receipt (PDF)</a>;
  const drmChecked = formatNames.length > 0 && formatNames.every((f) => drmState[f]);
  const openReader = (format) => setReading({
    scope: customerEntitlementId ? 'customer' : 'guest',
    subject: customerEntitlementId || token,
    format,
    title: o.titleSnapshot,
  });

  if (o.status === 'PAID') {
    return (
      <Wrap>
        <Card className="space-y-6 p-7">
          <div className="flex items-center gap-3"><FiCheckCircle className="shrink-0 text-3xl text-emerald-400" /><h1 className="text-2xl font-black leading-tight">Payment confirmed. Enjoy your book.</h1></div>
          {bookCard}

          {a.canDownload ? (
            <div className="space-y-3">
              <p className={`${mono} text-white/45`}>Read & download</p>
              {!drmChecked && <p className="flex items-center gap-2 font-mono text-xs text-white/55"><FiLoader className="animate-spin" /> Checking protected access…</p>}
              {(drmPreparing || drmAggregateStatus === 'FAILED') && <DrmPreparationIndicator status={drmAggregateStatus} />}
              {drmChecked && formatNames.map((format) => {
                const info = drmState[format];
                if (drmPreparing && ['QUEUED', 'BUILDING'].includes(info.status)) {
                  return <div key={format}><DrmPreparationIndicator status={info.status} format={format} compact /></div>;
                }
                if (['FAILED', 'RESTRICTED'].includes(info.status)) {
                  return (
                    <div key={format} className="space-y-2">
                      <DrmPreparationIndicator status={info.status} format={format} compact />
                      <p className="text-[11px] leading-relaxed text-white/50">Your purchase is still here. Contact {support || 'the Publishing desk'} with reference <b>{o.reference}</b> if this does not clear.</p>
                    </div>
                  );
                }
                if (info.available || info.status === 'ACTIVE') return (
                  <button key={format} type="button" onClick={() => openReader(format)}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border border-red-500/25 bg-red-500/10 px-4 py-3 text-left text-sm transition hover:bg-red-500/15">
                    <span><b>{format}</b> <span className="text-white/45">· protected edition</span></span>
                    <span className="flex items-center gap-2 text-xs font-bold text-red-300">Read securely <FiBookOpen /></span>
                  </button>
                );
                if (info.error) return <p key={format} className="rounded-lg border border-red-500/25 bg-red-500/10 p-3 text-xs text-red-300">{format}: {info.error}</p>;
                const f = o.formats.find((item) => (typeof item === 'string' ? item : item?.format) === format) || {};
                return (
                  <button key={format} type="button" disabled={!!busy} onClick={() => download(format)}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg bg-white/5 px-4 py-3 text-left text-sm transition hover:bg-white/9 disabled:opacity-60">
                    <span><b>{format}</b> <span className="text-white/45">· {fmtBytes(f.sizeBytes)}</span></span>
                    <span className="flex items-center gap-2 text-xs font-bold">{busy === format ? 'Preparing…' : 'Download'} <FiDownload /></span>
                  </button>
                );
              })}
              <p className="text-[11px] leading-relaxed text-white/45">
                {formatNames.some((f) => drmState[f]?.available || drmState[f]?.status === 'ACTIVE')
                  ? <>Protected editions open in the secure reader and do not use downloads. Link valid until {fmtDate(a.expiresAt, true)}.</>
                  : <>Downloads used: <b className="text-white/70">{a.downloadsUsed} of {a.maxDownloads}</b>. Link valid until {fmtDate(a.expiresAt, true)}. Each tap on Download counts once.</>}
              </p>
            </div>
          ) : a.revoked ? (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">Access to this order has been turned off. Please contact {support || 'the Publishing desk'} with reference <b>{o.reference}</b>.</p>
          ) : a.exhausted ? (
            <p className="rounded-lg border border-amber-500/30 bg-black p-4 text-sm text-amber-200">You have used all {a.maxDownloads} downloads for this order. Contact {support || 'the Publishing desk'} with reference <b>{o.reference}</b> and we will help.</p>
          ) : (
            <div className="space-y-3 rounded-lg border border-amber-500/30 bg-black p-4">
              <p className="text-sm text-amber-200">Your download window has ended. Request a new link: it reopens your downloads and is emailed to you.</p>
              <Btn onClick={resend} disabled={!!busy}>{busy === 'resend' ? 'Sending…' : 'Get a new link'}</Btn>
            </div>
          )}

          <div className="space-y-2 border-t border-white/10 pt-4 text-[11px] text-white/45">
            <p className="flex items-start gap-2"><FiMail className="mt-0.5 shrink-0" />{o.emailed ? <>We also emailed this link to <b className="text-white/70">{o.buyerEmail}</b>. Check spam if you cannot see it.</> : <>Save this page’s address: it is your way back to your book.</>}</p>
            {a.canDownload && o.emailed && <button type="button" onClick={resend} disabled={!!busy} className="cursor-pointer font-bold uppercase tracking-wider text-red-400 hover:text-red-300">{busy === 'resend' ? 'Sending…' : 'Email me the link again'}</button>}
            <div>{receipt}</div>
            <p>For your personal use. Please don’t share this page, since it links to your download.</p>
          </div>
        </Card>
        <div className="mt-6 flex flex-wrap gap-3"><LinkBtn to="/publishing/store">Browse more books</LinkBtn><LinkBtn to={`/publishing/store/books/${o.book.slug}`} variant="outline">Back to the book</LinkBtn></div>
        {reading && (
          <ProtectedReader open onClose={() => setReading(null)} scope={reading.scope} subject={reading.subject}
            format={reading.format} title={reading.title} />
        )}
      </Wrap>
    );
  }

  if (o.status === 'REFUNDED') {
    return (
      <Wrap><Card className="space-y-5 p-7">
        <h1 className="text-2xl font-black">This order was refunded</h1>
        {bookCard}
        <p className="text-sm text-white/60">Downloads for this order are no longer available. Questions? Contact {support || 'the Publishing desk'}.</p>
        {receipt}
      </Card></Wrap>
    );
  }

  const failed = o.status === 'FAILED' || verdict === 'failed';
  if (failed) {
    return (
      <Wrap><Card className="space-y-5 p-7">
        <div className="flex items-center gap-3"><FiAlertTriangle className="shrink-0 text-3xl text-amber-300" /><h1 className="text-2xl font-black leading-tight">Payment wasn’t completed</h1></div>
        {bookCard}
        <p className="text-sm text-white/60">You haven’t been charged for order {o.reference}. You can try again.</p>
        <LinkBtn to={`/publishing/store/checkout/${o.book.slug}`}>Try again</LinkBtn>
      </Card></Wrap>
    );
  }

  if (verdict === 'mismatch') {
    return (
      <Wrap><Card className="space-y-5 p-7">
        <div className="flex items-center gap-3"><FiAlertTriangle className="shrink-0 text-3xl text-amber-300" /><h1 className="text-2xl font-black leading-tight">We need to check your payment</h1></div>
        <p className="text-sm text-white/60">The amount we received for order <b>{o.reference}</b> doesn’t match the price, so we’ve paused it for a manual check. Please contact {support || 'us'} with this reference.</p>
      </Card></Wrap>
    );
  }

  if (verdict === 'unknown') {
    return (
      <Wrap><Card className="space-y-5 p-7">
        <div className="flex items-center gap-3"><FiAlertTriangle className="shrink-0 text-3xl text-amber-300" /><h1 className="text-xl font-black">We could not confirm this payment</h1></div>
        <p className="text-sm text-white/60">We could not verify order <b>{o.reference}</b> with Paystack yet, so nothing has been marked as paid. Check again shortly or contact {support || 'the Publishing desk'} if you were charged.</p>
        <Btn variant="soft" onClick={() => window.location.reload()}>Check again</Btn>
      </Card></Wrap>
    );
  }

  const noRef = !(paystackRef || o.paymentReference);
  return (
    <Wrap><Card className="space-y-5 p-7">
      {bookCard}
      {noRef ? (
        <>
          <p className="text-sm text-white/60">This order hasn’t been paid. If you didn’t get as far as Paystack’s page, you can start again.</p>
          <LinkBtn to={`/publishing/store/checkout/${o.book.slug}`}>Continue to payment</LinkBtn>
        </>
      ) : waited ? (
        <>
          <div className="flex items-center gap-3"><FiAlertTriangle className="shrink-0 text-3xl text-amber-300" /><h1 className="text-xl font-black">Still waiting for confirmation</h1></div>
          <p className="text-sm text-white/60">We haven’t received confirmation for order <b>{o.reference}</b> yet. If you were charged, your download appears on this page as soon as the payment is confirmed, and your link is emailed to you. If nothing shows within an hour, contact {support || 'us'} with this reference.</p>
          <Btn variant="soft" onClick={() => window.location.reload()}>Check again</Btn>
        </>
      ) : (
        <p className="flex items-center gap-2 font-mono text-sm"><FiLoader className="animate-spin" /> Confirming your payment…</p>
      )}
    </Card></Wrap>
  );
}