// /talent/apply — membership application. Under-18s are asked for guardian details.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiFileText } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { Select } from '../admin/ui2';
import { talentApi } from '../../api/talent';
import { apiErrorMessage, apiFieldErrors } from '../../api/apiClient';
import { ageFrom, validateFiles } from '../../utils/talentForms';
import { container, inputCls, btnPrimary, btnGhost, Field, FormSection, ErrorBox, Notice, EmptyState, Spinner } from './publicKit';

const MIN_AGE = 18; // display only: the server enforces the configured minimum

export default function TalentApply() {
  const navigate = useNavigate();
  const cats = useLoad(() => talentApi.categories(), []);
  const [f, setF] = useState({
    fullName: '', stageName: '', email: '', phone: '', state: '', dateOfBirth: '', category: '',
    experience: '', credits: '', languages: '', instagram: '', showreel: '', statement: '',
  });
  const [g, setG] = useState({ fullName: '', relationship: '', email: '', phone: '', nin: '', affidavitUrl: '' });
  const [consent, setConsent] = useState({ applicant: false, guardian: false, dataUse: false, terms: false });
  const [files, setFiles] = useState([]);
  const [errs, setErrs] = useState({});
  const [formError, setFormError] = useState('');
  const [busyAction, setBusyAction] = useState(''); const busy = !!busyAction;
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const setGuardian = (k) => (e) => setG((p) => ({ ...p, [k]: e.target.value }));

  const age = ageFrom(f.dateOfBirth);
  const isMinor = age !== null && age < MIN_AGE;

  const pickFiles = (e) => {
    const next = [...files, ...Array.from(e.target.files || [])];
    const problem = validateFiles(next);
    e.target.value = '';
    if (problem) { setFormError(problem); return; }
    setFormError(''); setFiles(next);
  };

  const build = () => ({
    fullName: f.fullName.trim(), email: f.email.trim(), phone: f.phone.trim(), state: f.state.trim(),
    dateOfBirth: f.dateOfBirth, category: f.category,
    data: Object.fromEntries(Object.entries({
      stageName: f.stageName, experience: f.experience, credits: f.credits, instagram: f.instagram,
      showreel: f.showreel, statement: f.statement,
      languages: f.languages.split(',').map((s) => s.trim()).filter(Boolean),
    }).filter(([, v]) => (Array.isArray(v) ? v.length : String(v).trim()))),
    materials: [f.showreel, f.instagram].map((s) => s.trim()).filter(Boolean),
    ...(isMinor ? { guardian: Object.fromEntries(Object.entries(g).filter(([, v]) => String(v).trim())) } : {}),
    consent: isMinor ? consent : { applicant: consent.applicant, dataUse: consent.dataUse, terms: consent.terms },
  });

  const send = async (draft) => {
    setErrs({}); setFormError('');
    if (!draft) {
      if (!f.fullName.trim() || !f.email.trim() || !f.dateOfBirth || !f.category) { setFormError('Add your name, email, date of birth and discipline.'); return; }
      if (!consent.applicant || !consent.dataUse || !consent.terms) { setFormError('Please accept all required confirmations to submit.'); return; }
      if (isMinor && (!consent.guardian || !g.fullName.trim() || !g.relationship.trim() || !g.nin.trim() || !g.affidavitUrl.trim())) { setFormError('Applicants under 18 need guardian consent, full name, relationship, NIN and an affidavit URL.'); return; }
      if (isMinor && !/^https?:\/\//i.test(g.affidavitUrl.trim())) { setFormError('Enter a valid affidavit URL beginning with http:// or https://.'); return; }
    } else if (!f.email.trim()) { setFormError('Add your email so we can save your draft.'); return; }

    setBusyAction('submit');
    try {
      const r = draft ? await talentApi.applications.saveDraft(build(), files) : await talentApi.applications.submit(build(), files);
      toast.success(draft ? 'Draft saved' : 'Application submitted');
      navigate(`/talent/apply/${r.token}`, { replace: true });
    } catch (e) {
      setErrs(apiFieldErrors(e)); setFormError(apiErrorMessage(e));
    } finally { setBusyAction(''); }
  };

  return (
    <div className={`${container} max-w-3xl py-10`}>
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Join the roster</h1>
      <p className="mt-2 text-white/55">Applications are free. We review every submission and reply within 5 business days.</p>

      <form onSubmit={(e) => { e.preventDefault(); send(false); }} className="mt-8 space-y-6" noValidate>
        <FormSection title="About you">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full legal name" error={errs.fullName}><input required className={inputCls} value={f.fullName} onChange={set('fullName')} autoComplete="name" /></Field>
            <Field label="Stage or professional name"><input className={inputCls} value={f.stageName} onChange={set('stageName')} /></Field>
            <Field label="Email" error={errs.email}><input required type="email" className={inputCls} value={f.email} onChange={set('email')} autoComplete="email" /></Field>
            <Field label="Phone (WhatsApp)" error={errs.phone}><input type="tel" className={inputCls} value={f.phone} onChange={set('phone')} autoComplete="tel" /></Field>
            <Field label="Date of birth" error={errs.dateOfBirth}><input required type="date" className={inputCls} value={f.dateOfBirth} onChange={set('dateOfBirth')} /></Field>
            <Field label="Base city or state" error={errs.state}><input className={inputCls} value={f.state} onChange={set('state')} placeholder="Lagos" /></Field>
          </div>
        </FormSection>

        {isMinor && (
          <FormSection title="Parent or guardian" desc="Applicants under 18 need a parent or legal guardian’s details and consent.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Guardian full name" error={errs['guardian.fullName']}><input className={inputCls} value={g.fullName} onChange={setGuardian('fullName')} /></Field>
              <Field label="Relationship" error={errs['guardian.relationship']}><input className={inputCls} value={g.relationship} onChange={setGuardian('relationship')} placeholder="Mother" /></Field>
              <Field label="Guardian email"><input type="email" className={inputCls} value={g.email} onChange={setGuardian('email')} /></Field>
              <Field label="Guardian phone"><input type="tel" className={inputCls} value={g.phone} onChange={setGuardian('phone')} /></Field>
              <Field label="Guardian NIN" error={errs['guardian.nin']}><input inputMode="numeric" className={inputCls} value={g.nin} onChange={setGuardian('nin')} /></Field>
              <Field label="Affidavit URL" hint="Paste a secure link to the signed guardian consent or affidavit." error={errs['guardian.affidavitUrl']}><input type="url" className={inputCls} value={g.affidavitUrl} onChange={setGuardian('affidavitUrl')} placeholder="https://…" /></Field>
            </div>
            <Notice>You can also attach copies in the documents section below.</Notice>
          </FormSection>
        )}

        <FormSection title="Your craft">
          <Field label="Discipline" error={errs.category}>
            <Select value={f.category} onChange={(v) => setF((p) => ({ ...p, category: v }))} placeholder="Choose one"
              options={[{ value: '', label: 'Choose one' }, ...(cats.data || []).map((c) => ({ value: c.name, label: c.name }))]} />
          </Field>
          {cats.data && !cats.loading && (cats.data || []).length === 0 && (
            <EmptyState compact eyebrow="Disciplines" title="No disciplines are published yet"
              description="Applications will open as soon as the roster categories are live. You can still prepare your documents." />
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Years of experience"><input className={inputCls} value={f.experience} onChange={set('experience')} placeholder="5 years" /></Field>
            <Field label="Languages and accents" hint="Separate with commas."><input className={inputCls} value={f.languages} onChange={set('languages')} placeholder="English, Yoruba, Pidgin" /></Field>
          </div>
          <Field label="Notable credits"><textarea rows={3} className={inputCls} value={f.credits} onChange={set('credits')} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Showreel link"><input type="url" className={inputCls} value={f.showreel} onChange={set('showreel')} placeholder="https://vimeo.com/…" /></Field>
            <Field label="Instagram"><input type="url" className={inputCls} value={f.instagram} onChange={set('instagram')} placeholder="https://instagram.com/…" /></Field>
          </div>
          <Field label="Artistic statement" hint="What sets you apart and where you want your career to go."><textarea rows={4} className={inputCls} value={f.statement} onChange={set('statement')} /></Field>
        </FormSection>

        <FormSection title="Documents" desc="Include a headshot/profile photo, CV, reel stills, and any guardian documents. If you are accepted, your images are imported to your public profile. Up to 10 files, 15 MB each (PDF, PNG, JPG, WEBP, DOC, DOCX).">
          <input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx" onChange={pickFiles} aria-label="Attach documents" className="text-sm text-white/60 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-xs file:font-bold file:text-white" />
          {files.length > 0
            ? <ul className="space-y-1 text-sm">
              {files.map((x, i) => (
                <li key={`${x.name}-${i}`} className="flex justify-between gap-3 text-white/70">
                  <span className="truncate">{x.name}</span>
                  <button type="button" className="shrink-0 text-xs text-red-400 hover:underline" onClick={() => setFiles((p) => p.filter((_, j) => j !== i))}>Remove</button>
                </li>
              ))}
            </ul>
            : <EmptyState compact icon={FiFileText} eyebrow="Documents" title="No documents attached"
              description="Add a headshot, CV, reel stills, or guardian documents above. These are optional until you submit." />}
        </FormSection>

        <FormSection title="Confirm">
          {[['applicant', 'I confirm the information and work I have submitted is mine and accurate.'],
            ['dataUse', 'I agree to Stonovah using my details to review my application.'],
            ['terms', 'I accept the Terms of Representation.'],
            ...(isMinor ? [['guardian', 'I confirm I am the parent or legal guardian and consent to this application.']] : [])].map(([k, text]) => (
            <label key={k} className="flex items-start gap-3 text-sm text-white/75">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-[#e10613]" checked={consent[k]} onChange={(e) => setConsent((p) => ({ ...p, [k]: e.target.checked }))} />
              <span>{text}{errs[`consent.${k}`] && <span className="mt-1 block text-xs text-red-300">{errs[`consent.${k}`]}</span>}</span>
            </label>
          ))}
        </FormSection>

        {formError && <ErrorBox>{formError}</ErrorBox>}
        <div className="flex flex-wrap gap-3">
          <button type="submit" className={btnPrimary} disabled={busy} aria-busy={busy || undefined}>
            {busy ? <><Spinner /> Sending…</> : 'Submit application'}
          </button>
          <button type="button" className={btnGhost} disabled={busy} onClick={() => send(true)}>Save draft</button>
        </div>
      </form>
    </div>
  );
}