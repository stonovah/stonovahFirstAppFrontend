import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { publishingSellerApi } from '../../api/publishingSeller';
import { apiErrorMessage, apiFieldErrors } from '../../api/apiClient';
import { Card, Btn, FormField, inputCls, ErrorLine, Eyebrow, Heading } from '../admin/publishing/pubUi';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function SellerRegister() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [f, setF] = useState({ email: '', password: '', accept: false });
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  if (user?.role === 'SELLER') return <Navigate to="/seller" replace />;

  const submit = async (e) => {
    e.preventDefault();
    const found = {
      email: !EMAIL.test(f.email.trim()) && 'Enter a valid email address',
      password: (f.password.length < 8 || f.password.length > 72) && 'Use 8 to 72 characters',
      accept: !f.accept && 'You must accept the seller agreement',
    };
    if (Object.values(found).some(Boolean)) return setErrors(found);
    setErrors({}); setMsg(''); setBusy(true);
    try {
      await publishingSellerApi.register({ email: f.email.trim(), password: f.password, acceptTerms: true });
      await login(f.email, f.password); // register does not sign you in
      toast.success('Account created. Let’s set up your profile.');
      navigate('/seller', { replace: true });
    } catch (err) {
      setErrors(apiFieldErrors(err));
      setMsg(err.response?.status === 409 ? 'That email already has an account. Sign in instead. (An organizer email cannot also be a seller.)' : apiErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <section className="mx-auto max-w-xl px-6 py-14">
      <Card className="space-y-6 border-t-2 border-t-red-600 p-7 md:p-9">
        <div className="space-y-3"><Eyebrow>Seller account</Eyebrow><Heading className="text-4xl!">Start selling</Heading></div>
        <form onSubmit={submit} noValidate className="space-y-5">
          <FormField label="Email" required error={errors.email}>
            <input type="email" autoComplete="username" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className={inputCls} />
          </FormField>
          <FormField label="Password" required error={errors.password} hint="At least 8 characters.">
            <input type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} className={inputCls} />
          </FormField>
          <label className="flex items-start gap-3 text-xs text-white/70">
            <input type="checkbox" className="mt-0.5 accent-red-600" checked={f.accept} onChange={(e) => setF({ ...f, accept: e.target.checked })} />
            <span>I accept the Stonovah seller agreement. You can read it in full in your seller account after signing up.</span>
          </label>
          {errors.accept && <p className="text-[10px] font-semibold text-red-400">{errors.accept}</p>}
          <ErrorLine>{msg}</ErrorLine>
          <Btn type="submit" disabled={busy} className="w-full">{busy ? 'Creating account…' : 'Create seller account'}</Btn>
        </form>
        <p className="text-[11px] text-white/45">Already selling? <Link to="/login" className="font-bold text-red-400">Sign in</Link></p>
      </Card>
    </section>
  );
}