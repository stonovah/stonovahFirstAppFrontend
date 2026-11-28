import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiCheckCircle, FiClock, FiXCircle, FiPhone } from 'react-icons/fi';
import { publishingApi } from '../../api/publishing';
import { apiErrorMessage } from '../../api/apiClient';
import { usePubLoad, fmtKobo, fmtDate } from '../admin/publishing/pubLive';
import { Card, Btn, Loading, ErrorLine, FormField, inputCls, mono } from '../admin/publishing/pubUi';

function Banner({ q }) {
  const states = {
    ACCEPTED: { I: FiCheckCircle, cls: 'border-green-500/30 bg-green-500/10 text-green-200', t: `You accepted this quote${q.respondedAt ? ` on ${fmtDate(q.respondedAt)}` : ''}. Your lead editor will contact you shortly to confirm the schedule and begin work.` },
    DECLINED: { I: FiXCircle, cls: 'border-white/15 bg-white/5 text-white/70', t: `This quote was declined${q.respondedAt ? ` on ${fmtDate(q.respondedAt)}` : ''}. Contact us if you would like a revised version.` },
  };
  const b = states[q.status] ?? (q.expired || q.status === 'EXPIRED' ? { I: FiClock, cls: 'border-amber-500/30 bg-brand-black text-amber-200', t: 'This quote has expired. Please contact us for a new one.' } : null);
  if (!b) return null;
  return <div className={`mt-8 flex items-start gap-3 rounded-lg border p-4 text-sm ${b.cls}`}><b.I className="mt-0.5 shrink-0" />{b.t}</div>;
}

export default function ClientQuote() {
  const { token } = useParams();
  const { data: q, loading, error, reload } = usePubLoad(() => publishingApi.quote(token), [token]);
  const [name, setName] = useState('');
  const [agree, setAgree] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading && !q) return <Loading />;
  if (error && !q) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-6 py-20">
        <ErrorLine>We could not find this quote. The link may have expired or been replaced by a newer version.</ErrorLine>
        <Link to="/publishing" className="text-xs underline">Back to Publishing</Link>
      </div>
    );
  }

  const run = async (fn, ok) => {
    setBusy(true);
    try { await fn(); toast.success(ok); reload(); }
    catch (e) { toast.error(apiErrorMessage(e)); }
    setBusy(false);
  };
  const L = q.ledger;

  return (
    <div className="mx-auto max-w-4xl px-6 pb-12 pt-12">
      <p className={`${mono} text-red-400`}>Commercial quote{q.version > 1 ? ` • V${q.version}` : ''} • {q.reference}</p>
      <h1 className="mt-4 text-4xl font-black tracking-tight sm:text-5xl">{q.title}</h1>
      <p className="mt-4 text-sm text-white/60">Prepared for <b className="text-white">{q.clientName}</b>. {q.serviceName}</p>
      <p className="mt-1 text-xs text-white/45">{q.sentAt && `Issued ${fmtDate(q.sentAt)}`}{q.validUntil && ` • Valid until ${fmtDate(q.validUntil)}`}</p>
      <p className="mt-1 text-xs text-white/35">A PDF copy was attached to the email we sent you.</p>
      <Banner q={q} />

      <h2 className="mt-12 text-2xl font-bold">Scope of services</h2>
      <Card className="mt-5 divide-y divide-white/5 p-2">
        {q.items.map((i) => (
          <div key={i.id} className="flex items-start justify-between gap-4 p-4">
            <div className="min-w-0">
              <p className="font-semibold">{i.title}{i.quantity && <span className="ml-2 text-xs font-normal text-white/40">({i.quantity})</span>}</p>
              {i.description && <p className="mt-1 text-sm text-white/55">{i.description}</p>}
            </div>
            <p className="shrink-0 text-sm font-bold">{fmtKobo(i.valueKobo)}</p>
          </div>
        ))}
      </Card>

      <Card className="mt-4 p-6">
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between"><dt className="text-white/55">Subtotal</dt><dd>{fmtKobo(L.subtotalKobo)}</dd></div>
          <div className="flex justify-between"><dt className="text-white/55">VAT ({L.vatRatePct}%)</dt><dd>{fmtKobo(L.vatKobo)}</dd></div>
          <div className="flex justify-between border-t border-white/10 pt-3 text-lg font-black"><dt>Total</dt><dd className="text-[#e10613]">{fmtKobo(L.totalKobo)}</dd></div>
        </dl>
      </Card>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Card className="p-6">
          <h2 className="text-lg font-bold">Payment milestones</h2>
          <ul className="mt-4 divide-y divide-white/5">
            {q.paymentPlan.map((t) => <li key={t.sequence} className="flex justify-between py-2.5 text-sm"><span className="text-white/65">{t.label} ({t.pct}%)</span><b>{fmtKobo(t.amountKobo)}</b></li>)}
          </ul>
        </Card>
        <Card className="p-6">
          <h2 className="text-lg font-bold">Terms</h2>
          <ul className="mt-4 space-y-2 text-sm text-white/65">
            {q.terms.deliveryWeeks && <li>Estimated delivery: <b className="text-white">{q.terms.deliveryWeeks} weeks</b></li>}
            {q.terms.phases.map((p) => <li key={p.label}>{p.label}: weeks {p.startWeek} to {p.endWeek}</li>)}
            <li>Included revision rounds: <b className="text-white">{q.revisionRounds}</b>. Extra rounds are {fmtKobo(q.extraRevisionFeeKobo)} each.</li>
            {q.terms.handoverFormats.length > 0 && <li>Handover formats: {q.terms.handoverFormats.join(', ')}</li>}
          </ul>
        </Card>
      </div>

      {q.canRespond && (
        <Card className="mt-10 border-t-2 border-t-red-600 p-7">
          <h2 className="text-2xl font-bold">Your response</h2>
          {!declining ? (
            <div className="mt-4 space-y-4">
              <p className="text-sm text-white/55">Typing your name below acts as your acceptance of this quote. Your name, the time and your network address are recorded.</p>
              <FormField label="Full name" required>
                <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder="Your full name" />
              </FormField>
              <label className="flex items-start gap-3 text-sm text-white/70"><input type="checkbox" className="mt-1 accent-red-600" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I am authorised to accept this quote.</label>
              <div className="flex flex-wrap gap-3">
                <Btn disabled={busy || name.trim().length < 2 || !agree} onClick={() => run(() => publishingApi.acceptQuote(token, name.trim()), 'Quote accepted. Thank you.')}>{busy ? 'Submitting…' : 'Accept quote'}</Btn>
                <Btn variant="outline" onClick={() => setDeclining(true)}>Decline</Btn>
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <FormField label="Reason for declining" required>
                <textarea rows={4} className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} />
              </FormField>
              <div className="flex flex-wrap gap-3">
                <Btn disabled={busy || reason.trim().length < 3} onClick={() => run(() => publishingApi.declineQuote(token, reason.trim()), 'Your response has been recorded.')}>{busy ? 'Submitting…' : 'Confirm decline'}</Btn>
                <Btn variant="outline" onClick={() => setDeclining(false)}>Back</Btn>
              </div>
            </div>
          )}
        </Card>
      )}

      {q.contact?.phone && <p className="mt-8 text-center text-sm text-white/55">Questions? <a href={`tel:${q.contact.phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-1 font-semibold text-white"><FiPhone className="text-red-500" />{q.contact.phone}</a></p>}
    </div>
  );
}