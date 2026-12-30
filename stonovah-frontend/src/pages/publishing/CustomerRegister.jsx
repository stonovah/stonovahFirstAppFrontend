import React, { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { ROUTES } from '../../config/routes';
import { apiErrorMessage, apiFieldErrors } from '../../api/apiClient';
import { Btn, Card, ErrorLine, Eyebrow, FormField, Heading, inputCls } from '../admin/publishing/pubUi';
import { EMAIL_RE, PASSWORD_MAX, PASSWORD_MIN, buildCustomerRegistration } from '../../utils/publishingCustomer';

export default function CustomerRegister() {
  const { user, registerCustomer } = useAuth();
  const [f, setF] = useState({ email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  if (user?.role === 'CUSTOMER') return <Navigate to={ROUTES.customerLibrary} replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const found = {
      email: !EMAIL_RE.test(f.email.trim()) && 'Enter a valid email address',
      password: (f.password.length < PASSWORD_MIN || f.password.length > PASSWORD_MAX) && `Use ${PASSWORD_MIN} to ${PASSWORD_MAX} characters`,
      confirm: f.confirm !== f.password && 'The passwords do not match',
    };
    if (Object.values(found).some(Boolean)) return setErrors(found);
    setErrors({}); setMsg(''); setBusy(true);
    try {
      await registerCustomer(buildCustomerRegistration({ email: f.email, password: f.password }));
      setDone(true);
      toast.success('Customer account created. Sign in to open your library.');
    } catch (err) {
      setErrors(apiFieldErrors(err));
      setMsg(err.response?.status === 409 ? 'That email already has an account. Sign in instead.' : apiErrorMessage(err, 'We could not create your account.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto max-w-xl px-6 py-14">
      <Card className="space-y-6 border-t-2 border-t-red-600 p-7 md:p-9">
        <div className="space-y-3"><Eyebrow>Customer account</Eyebrow><Heading className="text-4xl!">Keep your books together</Heading></div>
        {done ? (
          <div className="space-y-5">
            <p className="rounded-lg border border-emerald-500/25 bg-emerald-500/8 p-4 text-sm text-emerald-100">Your account is ready. Sign in with the same email and password to see your purchases, downloads and claims.</p>
            <Link to={ROUTES.login} state={{ from: ROUTES.customerLibrary, message: 'Customer account created. Sign in to open your library.' }} className="font-bold text-red-400">Sign in to your library</Link>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-5">
            <FormField label="Email" required error={errors.email}>
              <input type="email" autoComplete="username" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className={inputCls} />
            </FormField>
            <FormField label="Password" required error={errors.password} hint={`At least ${PASSWORD_MIN} characters.`}>
              <input type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} className={inputCls} />
            </FormField>
            <FormField label="Confirm password" required error={errors.confirm}>
              <input type="password" autoComplete="new-password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} className={inputCls} />
            </FormField>
            <ErrorLine>{msg}</ErrorLine>
            <Btn type="submit" disabled={busy} className="w-full">{busy ? 'Creating account…' : 'Create customer account'}</Btn>
          </form>
        )}
        <p className="text-[11px] text-white/45">Already have an account? <Link to={ROUTES.login} state={{ from: ROUTES.customerLibrary }} className="font-bold text-red-400">Sign in</Link></p>
      </Card>
    </section>
  );
}
