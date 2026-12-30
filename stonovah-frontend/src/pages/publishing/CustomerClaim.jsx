import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiKey, FiMail, FiShield } from 'react-icons/fi';
import { publishingApi } from '../../api/publishing';
import { useAuth } from '../../context/AuthContext';
import { ROUTES } from '../../config/routes';
import { Card, Btn, ErrorLine, Eyebrow, FormField, Heading, inputCls, mono } from '../admin/publishing/pubUi';
import { EMAIL_RE, buildClaimRequest, buildClaimVerification, claimCode, claimMessage, isSixDigitCode, retrySeconds } from '../../utils/publishingCustomer';

export default function CustomerClaim() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stage, setStage] = useState('request');
  const [f, setF] = useState({ email: user?.email || '', code: '' });
  const [feedback, setFeedback] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!cooldown) return undefined;
    const timer = setTimeout(() => setCooldown((n) => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const request = async (e) => {
    e.preventDefault();
    if (!EMAIL_RE.test(f.email.trim()) || busy || cooldown) return;
    setBusy(true); setFeedback('');
    try {
      const r = await publishingApi.customer.requestClaimCode(buildClaimRequest(f));
      setStage('verify');
      setFeedback(claimMessage('request'));
      const seconds = Number(r?.cooldownSeconds ?? r?.retryAfter);
      setCooldown(Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds, 300) : 30);
    } catch (err) {
      setFeedback(claimMessage('request', err));
      const seconds = retrySeconds(err);
      if (seconds) setCooldown(seconds);
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e) => {
    e.preventDefault();
    if (!isSixDigitCode(f.code) || busy) return;
    setBusy(true); setFeedback('');
    try {
      await publishingApi.customer.verifyClaim(buildClaimVerification(f));
      toast.success('Purchase claimed. Your library is ready.');
      navigate(ROUTES.customerLibrary, { replace: true });
    } catch (err) {
      setFeedback(claimMessage('verify', err));
      const seconds = retrySeconds(err);
      if (seconds) setCooldown(seconds);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto max-w-xl px-6 py-14">
      <Card className="space-y-6 border-t-2 border-t-red-600 p-7 md:p-9">
        <div className="space-y-3">
          <Eyebrow>Purchase claim</Eyebrow>
          <Heading className="text-4xl!">Bought a book before opening an account?</Heading>
          <p className="text-sm leading-relaxed text-white/60">Enter the email used at checkout. We will send a code if it matches an existing purchase.</p>
        </div>

        <div className={`${mono} flex gap-2 text-white/40`}>
          <span className={stage === 'request' ? 'text-red-400' : ''}>01 Request code</span>
          <span>/</span>
          <span className={stage === 'verify' ? 'text-red-400' : ''}>02 Verify</span>
        </div>

        {stage === 'request' ? (
          <form onSubmit={request} noValidate className="space-y-5">
            <FormField label="Email used at checkout" required>
              <input type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className={inputCls} />
            </FormField>
            <Btn type="submit" disabled={busy || cooldown > 0 || !EMAIL_RE.test(f.email.trim())} className="w-full">
              {cooldown > 0 ? `Wait ${cooldown}s` : busy ? 'Sending…' : <><FiMail /> Send verification code</>}
            </Btn>
          </form>
        ) : (
          <form onSubmit={verify} noValidate className="space-y-5">
            <FormField label="Verification code" required hint="Check the email address you used at checkout.">
              <input value={f.code} onChange={(e) => setF({ ...f, code: claimCode(e.target.value).slice(0, 6) })} className={inputCls} autoComplete="one-time-code" inputMode="numeric" maxLength={6} />
            </FormField>
            <Btn type="submit" disabled={busy || !isSixDigitCode(f.code)} className="w-full">
              {busy ? 'Checking…' : <><FiKey /> Claim purchase</>}
            </Btn>
            <button type="button" onClick={() => { setStage('request'); setFeedback(''); setF({ ...f, code: '' }); }} className="cursor-pointer text-[11px] font-bold text-red-400">Use a different email</button>
          </form>
        )}

        <ErrorLine>{feedback}</ErrorLine>
        <p className="flex items-start gap-2 text-[11px] leading-relaxed text-white/45"><FiShield className="mt-0.5 shrink-0" /> We never show which purchases exist. Codes are single-use and expire quickly.</p>
        <p className="text-[11px] text-white/45">Already claimed your books? <Link to={ROUTES.customerLibrary} className="font-bold text-red-400">Open your library</Link></p>
      </Card>
    </section>
  );
}
