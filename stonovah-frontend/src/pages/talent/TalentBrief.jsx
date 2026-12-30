// /talent/brief — "Can't find who you need?"
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useLoad } from '../admin/adminBits';
import { Select } from '../admin/ui2';
import { talentApi } from '../../api/talent';
import { apiErrorMessage, apiFieldErrors } from '../../api/apiClient';
import { nairaToKobo } from '../../utils/talentMoney';
import { toIso } from '../../utils/talentForms';
import { container, inputCls, btnPrimary, Field, FormSection, ErrorBox, EmptyState, Spinner } from './publicKit';

export default function TalentBrief() {
  const navigate = useNavigate();
  const cats = useLoad(() => talentApi.categories(), []);
  const [f, setF] = useState({ clientName: '', clientEmail: '', title: '', description: '', category: '', budgetMin: '', budgetMax: '', location: '', startsAt: '', endsAt: '', links: '' });
  const [errs, setErrs] = useState({});
  const [formError, setFormError] = useState('');
  const [busyAction, setBusyAction] = useState(''); const busy = !!busyAction;
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const submit = async (ev) => {
    ev.preventDefault();
    setErrs({}); setFormError('');
    const min = f.budgetMin ? nairaToKobo(f.budgetMin) : undefined;
    const max = f.budgetMax ? nairaToKobo(f.budgetMax) : undefined;
    if ((f.budgetMin && min === null) || (f.budgetMax && max === null)) { setFormError('Enter budgets as numbers, for example 1,500,000.'); return; }
    if (min !== undefined && max !== undefined && max < min) { setFormError('The maximum budget must be at least the minimum.'); return; }
    if (f.title.trim().length < 3) { setErrs({ title: 'Use at least 3 characters.' }); return; }
    if (f.description.trim().length < 20) { setErrs({ description: 'Describe the role in at least 20 characters.' }); return; }

    const scope = {};
    if (f.location.trim()) scope.location = f.location.trim();
    if (toIso(f.startsAt) && toIso(f.endsAt)) scope.dates = [{ startsAt: toIso(f.startsAt), endsAt: toIso(f.endsAt) }];
    const references = f.links.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 10).map((url) => ({ label: 'Reference', url }));

    const body = {
      clientName: f.clientName.trim(), clientEmail: f.clientEmail.trim(),
      title: f.title.trim(), description: f.description.trim(),
      ...(f.category ? { category: f.category } : {}),
      ...(min !== undefined ? { budgetMinKobo: min } : {}),
      ...(max !== undefined ? { budgetMaxKobo: max } : {}),
      ...(Object.keys(scope).length ? { scope } : {}),
      ...(references.length ? { references } : {}),
    };
    setBusyAction('submit');
    try {
      const r = await talentApi.briefs.create(body);
      toast.success('Brief sent');
      navigate(`/talent/custom-briefs/${r.token}`, { replace: true });
    } catch (e) {
      setErrs(apiFieldErrors(e)); setFormError(apiErrorMessage(e));
    } finally { setBusyAction(''); }
  };

  return (
    <div className={`${container} max-w-3xl py-10`}>
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Can’t find who you need?</h1>
      <p className="mt-2 text-white/55">Tell us about the role. We’ll return a curated shortlist from our wider network.</p>

      <form onSubmit={submit} className="mt-8 space-y-6" noValidate>
        <FormSection title="Your details">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" error={errs.clientName}><input required className={inputCls} value={f.clientName} onChange={set('clientName')} autoComplete="name" /></Field>
            <Field label="Work email" error={errs.clientEmail}><input required type="email" className={inputCls} value={f.clientEmail} onChange={set('clientEmail')} autoComplete="email" /></Field>
          </div>
        </FormSection>

        <FormSection title="The role">
          <Field label="Brief title" error={errs.title}><input required className={inputCls} value={f.title} onChange={set('title')} placeholder="e.g. Senior Yoruba dramatic actor" /></Field>
          <Field label="Description" error={errs.description} hint="Character, skills, dialects, special requirements. At least 20 characters.">
            <textarea required rows={5} className={inputCls} value={f.description} onChange={set('description')} />
          </Field>
          <Field label="Discipline">
            <Select value={f.category} onChange={(v) => setF((p) => ({ ...p, category: v }))} placeholder="Not sure"
              options={[{ value: '', label: 'Not sure' }, ...(cats.data || []).map((c) => ({ value: c.name, label: c.name }))]} />
          </Field>
          {cats.data && !cats.loading && (cats.data || []).length === 0 && (
            <EmptyState compact eyebrow="Disciplines" title="No disciplines are published yet"
              description="Leave this as “Not sure” and our casting team will match the brief manually." />
          )}
        </FormSection>

        <FormSection title="Budget and schedule">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Budget from (₦)" error={errs.budgetMinKobo}><input inputMode="numeric" className={inputCls} value={f.budgetMin} onChange={set('budgetMin')} placeholder="500,000" /></Field>
            <Field label="Budget up to (₦)" error={errs.budgetMaxKobo}><input inputMode="numeric" className={inputCls} value={f.budgetMax} onChange={set('budgetMax')} placeholder="1,500,000" /></Field>
          </div>
          <Field label="Location"><input className={inputCls} value={f.location} onChange={set('location')} placeholder="Lagos" /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Starts"><input type="datetime-local" className={inputCls} value={f.startsAt} onChange={set('startsAt')} /></Field>
            <Field label="Ends"><input type="datetime-local" className={inputCls} value={f.endsAt} onChange={set('endsAt')} /></Field>
          </div>
          <Field label="Reference links" hint="One link per line: lookbooks, past work, scripts."><textarea rows={3} className={inputCls} value={f.links} onChange={set('links')} /></Field>
        </FormSection>

        {formError && <ErrorBox>{formError}</ErrorBox>}
        <button type="submit" className={btnPrimary} disabled={busy} aria-busy={busy || undefined}>
          {busy ? <><Spinner /> Sending…</> : 'Send brief'}
        </button>
      </form>
    </div>
  );
}