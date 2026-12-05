// /talent/hire?talent=<id>&slug=<slug>   (single talent)   or   /talent/hire?shortlist=1   (whole shortlist)
import { useState } from 'react';
import { Link, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiCalendar } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { talentApi } from '../../api/talent';
import { apiErrorMessage, apiFieldErrors } from '../../api/apiClient';
import { toIso, validateDates } from '../../utils/talentForms';
import { container, inputCls, btnPrimary, btnGhost, Field, FormSection, EstimateSummary, ErrorBox, EmptyState, Spinner, useDebounced } from './publicKit';

const emptyDate = () => ({ startsAt: '', endsAt: '', label: '' });

export default function TalentHire() {
  const sl = useOutletContext();
  const navigate = useNavigate();
  const [sp] = useSearchParams();
  const talentId = sp.get('talent') || '';
  const slug = sp.get('slug') || '';
  const wholeList = sp.get('shortlist') === '1';

  const [f, setF] = useState({ clientName: '', clientEmail: '', title: '', role: '', days: 1, sessions: 1, notes: '' });
  const [dates, setDates] = useState([emptyDate()]);
  const [errs, setErrs] = useState({});
  const [formError, setFormError] = useState('');
  const [busyAction, setBusyAction] = useState(''); const busy = !!busyAction;
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const profile = useLoad(() => (slug ? talentApi.profile(slug) : Promise.resolve(null)), [slug]);
  const days = useDebounced(f.days);
  const sessions = useDebounced(f.sessions);
  const est = useLoad(() => {
    if (talentId) return talentApi.shortlist.estimate([{ talentId, days: Math.max(1, Number(days) || 1), sessions: Math.max(1, Number(sessions) || 1) }]);
    if (wholeList && sl.ref && sl.count) return talentApi.shortlist.estimateSaved(sl.ref.id, sl.ref.token);
    return Promise.resolve(null);
  }, [talentId, days, sessions, wholeList, sl.ref?.id, sl.count]);

  if (!talentId && !(wholeList && sl.ref)) {
    return (
      <div className={`${container} py-16`}>
        <EmptyState icon={FiCalendar} eyebrow="Booking request" title="Choose who to book"
          description="Open a talent profile and choose “Request booking”, or add several people to a shortlist and book them together.">
          <Link to="/talent/browse" className={btnPrimary}>Explore talent</Link>
          <Link to="/talent/shortlist" className={btnGhost}>View shortlist</Link>
        </EmptyState>
      </div>
    );
  }

  if (wholeList && sl.data && !sl.count) {
    return (
      <div className={`${container} py-16`}>
        <EmptyState icon={FiCalendar} eyebrow="Booking request" title="Your shortlist is empty"
          description="Add talent to your shortlist before sending a group booking request. We’ll calculate the estimate once everyone is saved.">
          <Link to="/talent/browse" className={btnPrimary}>Explore talent</Link>
          <Link to="/talent/shortlist" className={btnGhost}>View shortlist</Link>
        </EmptyState>
      </div>
    );
  }

  const submit = async (ev) => {
    ev.preventDefault();
    setFormError(''); setErrs({});
    if (wholeList && sl.data && !sl.count) { setFormError('Add talent to your shortlist before sending a request.'); return; }
    const dateErr = validateDates(dates);
    if (dateErr) { setFormError(dateErr); return; }
    const details = {};
    if (talentId) {
      if (f.role.trim()) details.role = f.role.trim();
      details.days = Math.max(1, Number(f.days) || 1);
      details.sessions = Math.max(1, Number(f.sessions) || 1);
    }
    if (f.notes.trim()) details.notes = f.notes.trim();

    const body = {
      clientName: f.clientName.trim(), clientEmail: f.clientEmail.trim(), title: f.title.trim(),
      dates: dates.map((d) => ({ startsAt: toIso(d.startsAt), endsAt: toIso(d.endsAt), ...(d.label.trim() ? { label: d.label.trim() } : {}) })),
      details,
      ...(talentId ? { talentId } : { shortlistId: sl.ref.id, shortlistToken: sl.ref.token }),
    };
    setBusyAction('submit');
    try {
      const r = await talentApi.hire.create(body);
      toast.success('Booking request sent');
      navigate(`/talent/hire/${r.token}`, { replace: true });
    } catch (e) {
      setErrs(apiFieldErrors(e));
      setFormError(apiErrorMessage(e));
    } finally { setBusyAction(''); }
  };

  const who = talentId ? (profile.data?.stageName || profile.data?.name || 'this talent') : `${sl.count} talent on your shortlist`;

  return (
    <div className={`${container} py-10`}>
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Request a booking</h1>
      <p className="mt-2 text-white/55">For {who}. Our desk replies within 24 hours.</p>

      <form onSubmit={submit} className="mt-8 grid gap-8 lg:grid-cols-[1fr_20rem]" noValidate>
        <div className="space-y-6">
          <FormSection title="Your details">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" error={errs.clientName}><input required className={inputCls} value={f.clientName} onChange={set('clientName')} autoComplete="name" /></Field>
              <Field label="Work email" error={errs.clientEmail}><input required type="email" className={inputCls} value={f.clientEmail} onChange={set('clientEmail')} autoComplete="email" /></Field>
            </div>
          </FormSection>

          <FormSection title="Project">
            <Field label="Project title" error={errs.title}><input required className={inputCls} value={f.title} onChange={set('title')} placeholder="e.g. Echoes of the River (feature film)" /></Field>
            {talentId && (
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Role or character"><input className={inputCls} value={f.role} onChange={set('role')} /></Field>
                <Field label="Shoot days"><input type="number" min="1" max="60" className={inputCls} value={f.days} onChange={set('days')} /></Field>
                <Field label="Sessions"><input type="number" min="1" max="60" className={inputCls} value={f.sessions} onChange={set('sessions')} /></Field>
              </div>
            )}
            <Field label="Brief or notes" hint="Scene context, stunts, NDA needs, links to scripts."><textarea rows={4} className={inputCls} value={f.notes} onChange={set('notes')} /></Field>
          </FormSection>

          <FormSection title="Dates" desc="Add each block you need the talent for.">
            {dates.map((d, i) => (
              <div key={i} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
                <Field label="Starts"><input type="datetime-local" className={inputCls} value={d.startsAt} onChange={(e) => setDates((p) => p.map((x, j) => (j === i ? { ...x, startsAt: e.target.value } : x)))} /></Field>
                <Field label="Ends"><input type="datetime-local" className={inputCls} value={d.endsAt} onChange={(e) => setDates((p) => p.map((x, j) => (j === i ? { ...x, endsAt: e.target.value } : x)))} /></Field>
                <Field label="Label (optional)"><input className={inputCls} value={d.label} onChange={(e) => setDates((p) => p.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} placeholder="Shoot day" /></Field>
                {dates.length > 1 && <button type="button" className="pb-2 text-xs text-red-400 hover:underline" onClick={() => setDates((p) => p.filter((_, j) => j !== i))}>Remove</button>}
              </div>
            ))}
            {dates.length < 20 && <button type="button" className={btnGhost} onClick={() => setDates((p) => [...p, emptyDate()])}>Add another date</button>}
          </FormSection>
        </div>

        <aside className="h-fit space-y-4 lg:sticky lg:top-20">
          <h2 className="text-lg font-black">Estimate</h2>
          {est.data
            ? <EstimateSummary e={est.data} />
            : <EmptyState compact icon={FiCalendar} eyebrow="Estimate" title="No estimate yet"
              description="Your estimate appears once the talent’s rate is available." />}
          {formError && <ErrorBox>{formError}</ErrorBox>}
          <button type="submit" className={`${btnPrimary} w-full`} disabled={busy} aria-busy={busy || undefined}>
            {busy ? <><Spinner /> Sending…</> : 'Send booking request'}
          </button>
          <p className="text-xs text-white/40">Nothing is charged now. We confirm availability and send an invoice.</p>
        </aside>
      </form>
    </div>
  );
}