import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { FiAlertTriangle, FiBookOpen, FiCheckCircle, FiLoader } from 'react-icons/fi';
import { publishingApi } from '../../api/publishing';
import { drmCustomerApi, drmGuestApi } from '../../api/drm';
import { apiErrorMessage } from '../../api/apiClient';
import { useAuth } from '../../context/AuthContext';
import useStatusPolling from '../../hooks/useStatusPolling';
import { fmtKobo } from '../admin/publishing/pubLive';
import { Card, LinkBtn, Btn, ErrorLine } from '../admin/publishing/pubUi';
import DrmPreparationIndicator from './DrmPreparationIndicator';
import ProtectedReader from './ProtectedReader';
import { aggregateDrmPreparationStatus, customerDrmPreparationStatus, guestDrmPreparationStatus, paymentVerdict } from '../../utils/publishingCustomer';

const Wrap = ({ children }) => <div className="mx-auto max-w-2xl px-6 pb-8 pt-14">{children}</div>;
const MAX_VERIFY_ATTEMPTS = 12;

export default function StorePaymentReturn() {
  const { token } = useParams();
  const [sp] = useSearchParams();
  const { user } = useAuth();
  const returnedReference = sp.get('reference') || sp.get('trxref') || '';
  const title = order?.titleSnapshot || order?.book?.title || 'Your book';
  const [order, setOrder] = useState(null);
  const [verdict, setVerdict] = useState(null);
  const [error, setError] = useState('');
  const [waited, setWaited] = useState(false);
  const [reading, setReading] = useState(null);
  const [preparation, setPreparation] = useState({ key: '', formats: {} });

  const preparationFormats = useMemo(
    () => (order?.formats || []).map((item) => (typeof item === 'string' ? item : item?.format)).filter(Boolean),
    [order?.formats]
  );
  const preparationKey = `${token}:${preparationFormats.join(',')}`;
  const preparationStatuses = preparation.key === preparationKey ? Object.values(preparation.formats) : [];
  const preparationStatus = aggregateDrmPreparationStatus(preparationStatuses);
  const activeFormat = preparationFormats.find((format) => preparation.formats?.[format] === 'ACTIVE');

  const checkPreparation = useCallback(async () => {
    if (!preparationFormats.length) return;
    let customerItems = null;
    if (user?.role === 'CUSTOMER') {
      try { customerItems = await drmCustomerApi.library(); } catch { customerItems = null; }
    }
    const row = { id: '', bookId: order?.book?.id, title, formats: preparationFormats };
    const entries = await Promise.all(preparationFormats.map(async (format) => {
      if (customerItems) return [format, customerDrmPreparationStatus(customerItems, row, format)];
      try {
        const result = await drmGuestApi.bootstrap({ orderToken: token, format });
        return [format, guestDrmPreparationStatus(result)];
      } catch (err) {
        return [format, guestDrmPreparationStatus(null, err)];
      }
    }));
    setPreparation({ key: preparationKey, formats: Object.fromEntries(entries) });
  }, [token, preparationKey, preparationFormats, user?.role, order?.book?.id, title]);

  useStatusPolling({
    enabled: verdict === 'paid' && preparationFormats.length > 0 && preparationStatus !== 'ACTIVE' && preparationStatus !== 'FAILED',
    check: checkPreparation,
    immediate: true,
  });

  useEffect(() => {
    let live = true;
    let timer;
    const run = async (attempt) => {
      try {
        const ord = await publishingApi.store.order(token);
        const reference = returnedReference
          || ord.paymentReference
          || sessionStorage.getItem(`publishing:order:${ord.reference}`);
        let verification = null;
        let result = paymentVerdict({ order: ord, verification: {}, returnedReference: reference });
        if (reference && result !== 'paid') {
          verification = await publishingApi.store.verify(reference).catch(() => null);
          if (verification) result = paymentVerdict({ order: ord, verification, returnedReference: reference });
        }
        if (!live) return;
        setOrder(ord);
        setVerdict(result);
        setError('');
        if (result === 'paid' || result === 'failed' || result === 'mismatch' || result === 'unknown') return;
        if (attempt >= MAX_VERIFY_ATTEMPTS) {
          if (live) { setVerdict('unknown'); setWaited(true); }
          return;
        }
        timer = setTimeout(() => run(attempt + 1), attempt < 5 ? 2500 : 5000);
      } catch (err) {
        if (live) setError(apiErrorMessage(err, 'We could not confirm this payment yet.'));
      }
    };
    run(0);
    return () => { live = false; clearTimeout(timer); };
  }, [token, returnedReference]);

  if (error && !order) return <Wrap><ErrorLine>{error}</ErrorLine><Link to="/publishing/store" className="mt-4 inline-block text-xs underline">Back to the store</Link></Wrap>;
  if (!order) return <Wrap><p className="flex items-center gap-2 font-mono text-sm"><FiLoader className="animate-spin" /> Checking your payment…</p></Wrap>;

  const download = async () => {
    try {
      const result = await publishingApi.store.download(token, order.formats?.[0]?.format || 'pdf');
      if (result?.url) window.location.assign(result.url);
    } catch (err) {
      setError(apiErrorMessage(err, 'We could not prepare your download.'));
    }
  };

  if (verdict === 'paid') {
    return (
      <Wrap>
        <Card className="space-y-5 p-7">
          <div className="flex items-center gap-3"><FiCheckCircle className="shrink-0 text-3xl text-emerald-400" /><h1 className="text-2xl font-black">Payment confirmed</h1></div>
          <p className="text-sm text-white/60">We have received your payment for {title}. Your secure reading access is being finalized.</p>
          <p className="font-mono text-[11px] text-white/40">{order.reference} · {fmtKobo(order.priceKobo)}</p>
          {preparationStatus
            ? <DrmPreparationIndicator status={preparationStatus} />
            : preparationFormats.length > 0 && <p className="flex items-center gap-2 font-mono text-xs text-white/55"><FiLoader className="animate-spin" /> Checking your book’s preparation…</p>}
          <div className="flex flex-wrap gap-3">
            {preparationStatus === 'ACTIVE' && activeFormat && user?.role !== 'CUSTOMER' && (
              <Btn onClick={() => setReading({ format: activeFormat, title, scope: 'guest', subject: token })}><FiBookOpen /> Read securely</Btn>
            )}
            {!preparationStatus && <Btn onClick={download}>Download now</Btn>}
            <LinkBtn to={`/publishing/store/order/${token}`} variant="outline">Open order page</LinkBtn>
            {user?.role === 'CUSTOMER' && <LinkBtn to="/publishing/library" variant="outline">Go to library</LinkBtn>}
          </div>
        </Card>
        {reading && <ProtectedReader open onClose={() => setReading(null)} scope={reading.scope} subject={reading.subject}
          format={reading.format} title={reading.title} />}
      </Wrap>
    );
  }

  if (verdict === 'failed') {
    return (
      <Wrap><Card className="space-y-5 p-7">
        <div className="flex items-center gap-3"><FiAlertTriangle className="shrink-0 text-3xl text-amber-300" /><h1 className="text-2xl font-black">Payment was not completed</h1></div>
        <p className="text-sm text-white/60">You have not been charged for {title}. You can start again whenever you are ready.</p>
        <ErrorLine>{error}</ErrorLine>
        <LinkBtn to={`/publishing/store/checkout/${order.book?.slug || ''}`}>Try again</LinkBtn>
      </Card></Wrap>
    );
  }

  if (verdict === 'mismatch') {
    return (
      <Wrap><Card className="space-y-5 p-7">
        <div className="flex items-center gap-3"><FiAlertTriangle className="shrink-0 text-3xl text-amber-300" /><h1 className="text-2xl font-black">We need to check this payment</h1></div>
        <p className="text-sm text-white/60">The payment reference for {title} does not match this order, so we have paused it. Contact the Publishing desk with reference {order.reference}.</p>
      </Card></Wrap>
    );
  }

  const stillWaiting = !waited && verdict !== 'unknown';
  const StatusIcon = stillWaiting ? FiLoader : FiAlertTriangle;
  return (
    <Wrap><Card className="space-y-5 p-7">
      <div className="flex items-center gap-3"><StatusIcon className={`shrink-0 text-3xl ${stillWaiting ? 'animate-spin text-red-400' : 'text-amber-300'}`} /><h1 className="text-2xl font-black">{verdict === 'unknown' ? 'We could not confirm this payment' : 'Still waiting for confirmation'}</h1></div>
      <p className="text-sm text-white/60">{verdict === 'unknown' ? 'Paystack did not return a recognised status yet, so this order is not marked as paid. Check the order page again shortly.' : waited ? 'We have not received confirmation yet. If you were charged, this page and your order will update as soon as the payment is confirmed.' : 'We are checking the payment with Paystack. This usually takes a few seconds.'}</p>
      <p className="font-mono text-[11px] text-white/40">{order.reference}</p>
      <div className="flex flex-wrap gap-3">
        <LinkBtn to={`/publishing/store/order/${token}`} variant="outline">Open order page</LinkBtn>
        {(waited || verdict === 'unknown') && <Btn variant="soft" onClick={() => window.location.reload()}>Check again</Btn>}
      </div>
    </Card></Wrap>
  );
}
