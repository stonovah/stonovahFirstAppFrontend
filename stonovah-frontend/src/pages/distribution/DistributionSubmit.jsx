import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiArrowLeft, FiArrowRight, FiCheck, FiFileText, FiTrash2, FiUploadCloud } from 'react-icons/fi';
import { apiErrorMessage } from '../../api/apiClient';
import { distributionApi } from '../../api/distribution';
import { container, Field, ErrorBox, Spinner, inputCls } from '../talent/publicKit';
import { Select } from '../admin/ui2';
import { asArray, fmtDay, fmtTime, isEmail, sizeLabel } from './distributionBits';

const KEY = 'stonovah-distribution-draft';
const MAX_MB = 20;
const MAX_FILES = 5;
const ACCEPT = 'image/*,audio/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt';
const STEPS = ['Work type', 'Project', 'Delivery', 'Contact & meeting'];

const normalizeOptions = (options) =>
  asArray(options).map((option) => (typeof option === 'string' ? { value: option, label: option } : { value: option?.value ?? option?.label ?? '', label: option?.label ?? option?.value ?? '' })).filter((option) => option.value);

function StepBar({ step, onBack }) {
  return (
    <ol className="grid gap-2 sm:grid-cols-4">
      {STEPS.map((label, i) => {
        const n = i + 1;
        const done = n < step;
        const active = n === step;
        return (
          <li key={label}>
            <button
              type="button"
              disabled={n >= step}
              onClick={() => n < step && onBack(n)}
              className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-xs font-bold uppercase tracking-wider transition-colors ${active ? 'border-[#e10613] bg-[#e10613]/10 text-white' : done ? 'border-white/15 bg-white/[0.04] text-white/70 hover:border-white/30' : 'border-white/10 text-white/30'}`}
            >
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10px] ${active ? 'bg-[#e10613] text-white' : done ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-white/40'}`}>{done ? <FiCheck /> : n}</span>
              {label}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export default function DistributionSubmit() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [meta, setMeta] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [step, setStep] = useState(1);
  const [workTypeId, setWorkTypeId] = useState('');
  const [form, setForm] = useState({ title: '', phase: '', region: '', description: '', goals: '', name: '', email: '', phone: '', company: '', details: {} });
  const [files, setFiles] = useState([]);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [requirements, setRequirements] = useState(null);
  const [availability, setAvailability] = useState(null);
  const [availabilityBusy, setAvailabilityBusy] = useState(false);
  const [slot, setSlot] = useState(null);
  const [rights, setRights] = useState(false);
  const [submitBusy, setSubmitBusy] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const draftToken = useRef('');

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [page, workTypes, formConfig, settings] = await Promise.all([
          distributionApi.page(),
          distributionApi.workTypes(),
          distributionApi.formConfig(),
          distributionApi.settings(),
        ]);
        if (!live) return;
        setMeta({ page, workTypes: asArray(workTypes), formConfig, settings });

        let draft = null;
        const stored = localStorage.getItem(KEY);
        if (stored) {
          try {
            draft = await distributionApi.draft(stored);
            draftToken.current = stored;
          } catch {
            localStorage.removeItem(KEY);
          }
        }
        if (!live) return;

        const typeFromUrl = params.get('type');
        const urlType = asArray(workTypes).find((type) => type.slug === typeFromUrl || type.id === typeFromUrl);
        const draftType = draft?.workTypeId ? asArray(workTypes).find((type) => type.id === draft.workTypeId) : null;
        setWorkTypeId(draftType?.id || urlType?.id || '');

        if (draft?.data && typeof draft.data === 'object') {
          const { uploads, ...rest } = draft.data;
          setForm((prev) => ({ ...prev, ...rest, details: { ...prev.details, ...(rest.details || {}) } }));
          setFiles(asArray(uploads));
        }
        if (draft?.step) setStep(Math.min(Math.max(Number(draft.step) || 1, 1), 4));
        setSavedAt(draft ? new Date() : null);
      } catch (err) {
        if (live) setLoadError(apiErrorMessage(err));
      }
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const workTypes = meta?.workTypes || [];
  const formConfig = meta?.formConfig || {};
  const settings = meta?.settings || {};
  const selectedType = workTypes.find((type) => type.id === workTypeId) || null;
  const dynamicFields = asArray(formConfig.fields?.[selectedType?.slug]);
  const phaseOptions = normalizeOptions(formConfig.phases);
  const regionOptions = normalizeOptions(formConfig.regions);
  const maxFiles = requirements?.uploads?.maxFiles || MAX_FILES;
  const maxBytes = requirements?.uploads?.maxFileBytes || MAX_MB * 1024 * 1024;

  useEffect(() => {
    if (!selectedType) { setRequirements(null); return undefined; }
    let live = true;
    distributionApi.requirements(selectedType.slug)
      .then((data) => { if (live) setRequirements(data); })
      .catch(() => { if (live) setRequirements(null); });
    return () => { live = false; };
  }, [selectedType?.id]);

  useEffect(() => {
    if (step !== 4 || availability || availabilityBusy) return undefined;
    let live = true;
    setAvailabilityBusy(true);
    const from = new Date().toISOString();
    const to = new Date(Date.now() + 21 * 86_400_000).toISOString();
    distributionApi.availability({ from, to })
      .then((data) => { if (live) setAvailability(data); })
      .catch(() => { if (live) setAvailability({ slots: [], timezone: 'Africa/Lagos' }); })
      .finally(() => { if (live) setAvailabilityBusy(false); });
    return () => { live = false; };
  }, [step, availability]);

  const slotGroups = useMemo(() => {
    const map = new Map();
    for (const item of asArray(availability?.slots)) {
      if (!map.has(item.date)) map.set(item.date, []);
      map.get(item.date).push(item);
    }
    return [...map.entries()].slice(0, 14).map(([date, items]) => ({ date, items }));
  }, [availability]);

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const setDetail = (key, value) => setForm((prev) => ({ ...prev, details: { ...prev.details, [key]: value } }));

  const persist = async (nextStep, overrides = {}) => {
    const nextForm = overrides.form || form;
    const nextFiles = overrides.files || files;
    const nextType = overrides.workTypeId ?? workTypeId;
    const data = { ...nextForm, uploads: nextFiles };
    try {
      if (!draftToken.current) {
        const created = await distributionApi.createDraft({ workTypeId: nextType || null, data, step: nextStep });
        draftToken.current = created.token;
        localStorage.setItem(KEY, created.token);
      } else {
        await distributionApi.saveDraft(draftToken.current, { workTypeId: nextType || null, data, step: nextStep });
      }
      setSavedAt(new Date());
    } catch (err) {
      if (err?.response?.status === 404 || err?.response?.status === 410) {
        try {
          const created = await distributionApi.createDraft({ workTypeId: nextType || null, data, step: nextStep });
          draftToken.current = created.token;
          localStorage.setItem(KEY, created.token);
          setSavedAt(new Date());
        } catch { /* drafts are a convenience; do not block the form */ }
      }
    }
  };

  const validateStep = (target = step) => {
    if (target >= 1 && !workTypeId) { toast.error('Choose a work type to continue.'); return false; }
    if (target >= 2) {
      if (!form.title.trim()) { toast.error('Add a working title.'); return false; }
      const missing = dynamicFields.find((field) => field.required && !String(form.details?.[field.key] ?? '').trim());
      if (missing) { toast.error(`${missing.label} is required.`); return false; }
    }
    if (target >= 4) {
      if (!form.name.trim()) { toast.error('Add your name.'); return false; }
      if (!isEmail(form.email)) { toast.error('Add a valid email address.'); return false; }
      if (!rights) { toast.error('Confirm that you have the rights to submit this work.'); return false; }
    }
    return true;
  };

  const next = () => {
    if (!validateStep(step)) return;
    const target = Math.min(step + 1, 4);
    setStep(target);
    void persist(target);
  };

  const back = (target) => {
    setStep(target);
    void persist(target);
  };

  const pickFiles = async (event) => {
    const picked = Array.from(event.target.files || []);
    event.target.value = '';
    if (!picked.length) return;
    if (files.length + picked.length > maxFiles) { toast.error(`You can attach up to ${maxFiles} files.`); return; }
    const tooBig = picked.find((file) => file.size > maxBytes);
    if (tooBig) { toast.error(`${tooBig.name} is larger than ${Math.round(maxBytes / (1024 * 1024))} MB.`); return; }
    setUploadBusy(true);
    try {
      const result = await distributionApi.upload(picked);
      const added = asArray(result?.attachments);
      setFiles((prev) => [...prev, ...added]);
      toast.success(`${added.length} file${added.length === 1 ? '' : 's'} uploaded`);
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setUploadBusy(false);
    }
  };

  const removeFile = (index) => setFiles((prev) => prev.filter((_, i) => i !== index));

  const submit = async () => {
    if (!validateStep(4)) return;
    setSubmitBusy(true);
    try {
      const body = {
        workTypeId,
        title: form.title.trim(),
        phase: form.phase || null,
        region: form.region || null,
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || null,
        company: form.company.trim() || null,
        description: form.description.trim() || null,
        goals: form.goals.trim() || null,
        details: form.details || {},
        rightsConfirmed: true,
        uploadTokens: files.map((file) => file.token).filter(Boolean),
        ...(draftToken.current ? { draftToken: draftToken.current } : {}),
        ...(slot ? { meetingSlotStart: slot.start, meetingSlotEnd: slot.end } : {}),
      };
      const result = await distributionApi.submit(body);
      localStorage.removeItem(KEY);
      draftToken.current = '';
      navigate(`/distribution/confirmation/${encodeURIComponent(result.reference)}`);
    } catch (err) {
      toast.error(apiErrorMessage(err));
      if (err?.response?.status === 409) { setSlot(null); setAvailability(null); }
    } finally {
      setSubmitBusy(false);
    }
  };

  if (loadError) {
    return <div className={`${container} max-w-3xl py-16`}><ErrorBox>{loadError}</ErrorBox></div>;
  }
  if (!meta) {
    return <div className={`${container} flex items-center gap-2 py-16 text-white/50`}><Spinner /> Loading the submission form...</div>;
  }

  return (
    <div className={`${container} max-w-5xl py-12 sm:py-16`}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-[#e10613]">Distribution submission</p>
          <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">Tell us about the work</h1>
          <p className="mt-2 max-w-2xl text-sm text-white/55">
            {settings.reviewDays != null
              ? `We review every submission and aim to respond within ${settings.reviewDays} working day${settings.reviewDays === 1 ? '' : 's'}.`
              : 'We review every submission and respond by email with the next step.'}
          </p>
        </div>
        {savedAt && <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-300/80">Draft saved</p>}
      </div>

      <div className="mt-8"><StepBar step={step} onBack={back} /></div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="space-y-6">
          {step === 1 && (
            <section className="rounded-xl border border-white/10 bg-[#141414] p-5 sm:p-6">
              <h2 className="text-lg font-black">What are you submitting?</h2>
              <p className="mt-1 text-sm text-white/50">Pick the closest work type. You can describe the details in the next step.</p>
              {workTypes.length === 0 ? (
                <p className="mt-5 rounded-lg border border-dashed border-white/15 p-6 text-center text-sm text-white/45">Submissions are not open right now. Check back shortly.</p>
              ) : (
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {workTypes.map((type) => (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() => { setWorkTypeId(type.id); void persist(step, { workTypeId: type.id }); }}
                      className={`rounded-xl border p-4 text-left transition-colors ${workTypeId === type.id ? 'border-[#e10613] bg-[#e10613]/10' : 'border-white/10 bg-black/30 hover:border-white/25'}`}
                    >
                      <p className="font-bold text-white">{type.name}</p>
                      {type.description && <p className="mt-1 text-xs leading-relaxed text-white/50">{type.description}</p>}
                      {asArray(type.formats).length > 0 && <p className="mt-2 font-mono text-[10px] uppercase tracking-wider text-white/35">{asArray(type.formats).slice(0, 4).join(' / ')}</p>}
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {step === 2 && (
            <section className="space-y-4 rounded-xl border border-white/10 bg-[#141414] p-5 sm:p-6">
              <div>
                <h2 className="text-lg font-black">Project details</h2>
                <p className="mt-1 text-sm text-white/50">{selectedType?.name} selected. Give us enough to understand the work.</p>
              </div>
              <Field label="Working title *"><input className={inputCls} value={form.title} onChange={(e) => setField('title', e.target.value)} placeholder="The name you are using for now" /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Current stage">
                  <Select
                    value={form.phase}
                    onChange={(value) => setField('phase', value)}
                    options={[{ value: '', label: 'Select a stage' }, ...phaseOptions]}
                  />
                </Field>
                <Field label="Target region">
                  <Select
                    value={form.region}
                    onChange={(value) => setField('region', value)}
                    options={[{ value: '', label: 'Select a region' }, ...regionOptions]}
                  />
                </Field>
              </div>
              <Field label="Description" hint="What is it about? Keep it clear and specific."><textarea rows={5} className={inputCls} value={form.description} onChange={(e) => setField('description', e.target.value)} /></Field>
              <Field label="Goals" hint="What do you want this work to achieve?"><textarea rows={3} className={inputCls} value={form.goals} onChange={(e) => setField('goals', e.target.value)} /></Field>

              {dynamicFields.length > 0 && (
                <div className="grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-2">
                  {dynamicFields.map((field) => {
                    const value = form.details?.[field.key] ?? '';
                    const onChange = (e) => setDetail(field.key, e.target.value);
                    return (
                      <Field key={field.key} label={`${field.label}${field.required ? ' *' : ''}`} hint={field.placeholder}>
                        {field.type === 'textarea' ? (
                          <textarea rows={3} className={inputCls} value={value} onChange={onChange} placeholder={field.placeholder} />
                        ) : field.type === 'select' ? (
                          <Select
                            value={value}
                            onChange={(next) => setDetail(field.key, next)}
                            options={[{ value: '', label: 'Select' }, ...normalizeOptions(field.options)]}
                          />
                        ) : (
                          <input type={field.type === 'number' ? 'number' : field.type === 'url' ? 'url' : 'text'} className={inputCls} value={value} onChange={onChange} placeholder={field.placeholder} />
                        )}
                      </Field>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {step === 3 && (
            <section className="space-y-5 rounded-xl border border-white/10 bg-[#141414] p-5 sm:p-6">
              <div>
                <h2 className="text-lg font-black">Delivery requirements</h2>
                <p className="mt-1 text-sm text-white/50">These are the usual requirements for {selectedType?.name}. Share what you already have.</p>
              </div>

              {requirements?.requirements?.length > 0 ? (
                <ul className="space-y-2">
                  {requirements.requirements.map((item) => (
                    <li key={item.id} className="rounded-lg border border-white/10 bg-black/30 p-3">
                      <p className="text-sm font-bold text-white">{item.label}{item.required ? <span className="ml-1 text-[#e10613]">*</span> : null}</p>
                      {item.description && <p className="mt-0.5 text-xs leading-relaxed text-white/50">{item.description}</p>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-lg border border-dashed border-white/15 p-4 text-sm text-white/45">No specific requirements are listed for this work type. Attach anything that helps us review it.</p>
              )}

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-white">Attachments</p>
                  <span className="text-xs text-white/40">{files.length}/{maxFiles} files</span>
                </div>
                <label className={`mt-2 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-white/20 bg-black/30 px-4 py-8 text-center transition-colors hover:border-[#e10613] ${uploadBusy ? 'pointer-events-none opacity-60' : ''}`}>
                  <FiUploadCloud className="text-2xl text-[#e10613]" />
                  <span className="mt-2 text-sm font-bold">{uploadBusy ? 'Uploading...' : 'Choose files'}</span>
                  <span className="mt-1 text-xs text-white/40">Up to {maxFiles} files, {Math.round(maxBytes / (1024 * 1024))} MB each. Images, audio, video, PDF or Office documents.</span>
                  <input type="file" multiple accept={ACCEPT} className="hidden" onChange={pickFiles} disabled={uploadBusy || files.length >= maxFiles} />
                </label>

                {files.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {files.map((file, index) => (
                      <li key={`${file.token || file.name}-${index}`} className="flex items-center gap-3 rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs">
                        <FiFileText className="shrink-0 text-[#e10613]" />
                        <span className="min-w-0 flex-1 truncate"><span className="block truncate text-white/80">{file.name}</span><span className="text-[10px] uppercase tracking-wider text-white/35">{file.kind}{file.sizeBytes ? ` - ${sizeLabel(file.sizeBytes)}` : ''}</span></span>
                        <button type="button" aria-label={`Remove ${file.name}`} className="text-white/40 hover:text-red-400" onClick={() => removeFile(index)}><FiTrash2 /></button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <Field label="Anything else we should know?" hint="Optional. Links, notes or context about the files."><textarea rows={3} className={inputCls} value={form.details?.deliveryNotes ?? ''} onChange={(e) => setDetail('deliveryNotes', e.target.value)} /></Field>
            </section>
          )}

          {step === 4 && (
            <section className="space-y-6">
              <div className="space-y-4 rounded-xl border border-white/10 bg-[#141414] p-5 sm:p-6">
                <div>
                  <h2 className="text-lg font-black">Your details</h2>
                  <p className="mt-1 text-sm text-white/50">We use these only to review the submission and contact you.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Full name *"><input className={inputCls} value={form.name} onChange={(e) => setField('name', e.target.value)} autoComplete="name" /></Field>
                  <Field label="Email *"><input type="email" className={inputCls} value={form.email} onChange={(e) => setField('email', e.target.value)} autoComplete="email" /></Field>
                  <Field label="Phone"><input className={inputCls} value={form.phone} onChange={(e) => setField('phone', e.target.value)} autoComplete="tel" /></Field>
                  <Field label="Company / organisation"><input className={inputCls} value={form.company} onChange={(e) => setField('company', e.target.value)} autoComplete="organization" /></Field>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#141414] p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-black">Book a meeting</h2>
                    <p className="mt-1 text-sm text-white/50">Optional. Choose an available slot if you would like to talk it through.</p>
                  </div>
                  {slot && <button type="button" onClick={() => setSlot(null)} className="text-xs font-bold uppercase tracking-wider text-[#e10613]">Clear selection</button>}
                </div>

                {slot && (
                  <p className="mt-4 rounded-lg border border-[#e10613]/40 bg-[#e10613]/10 px-3 py-2 text-sm text-white">Selected: {fmtDay(slot.date)}, {fmtTime(slot.start, availability?.timezone)} - {fmtTime(slot.end, availability?.timezone)} ({availability?.timezone})</p>
                )}

                {availabilityBusy && <div className="mt-4 flex items-center gap-2 text-sm text-white/50"><Spinner /> Checking availability...</div>}
                {!availabilityBusy && slotGroups.length === 0 && <p className="mt-4 rounded-lg border border-dashed border-white/15 p-4 text-sm text-white/45">No meeting slots are open right now. You can still submit without a meeting.</p>}

                {!availabilityBusy && slotGroups.length > 0 && (
                  <div className="mt-4 space-y-3">
                    {slotGroups.map((group) => (
                      <div key={group.date}>
                        <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-white/40">{fmtDay(group.date)}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {group.items.map((item) => {
                            const active = slot?.start === item.start;
                            return (
                              <button
                                key={item.start}
                                type="button"
                                onClick={() => setSlot(active ? null : item)}
                                className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${active ? 'border-[#e10613] bg-[#e10613] text-white' : 'border-white/10 bg-black/30 text-white/70 hover:border-white/30'}`}
                              >
                                {fmtTime(item.start, availability?.timezone)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                    <p className="text-[10px] text-white/35">Times shown in {availability?.timezone}. No meeting selected means the team will arrange one if needed.</p>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-white/10 bg-[#141414] p-5 sm:p-6">
                <h2 className="text-lg font-black">Before you submit</h2>
                <div className="mt-3 space-y-2 text-sm text-white/60">
                  <p><span className="text-white/35">Work type:</span> {selectedType?.name || '-'}</p>
                  <p><span className="text-white/35">Title:</span> {form.title || '-'}</p>
                  <p><span className="text-white/35">Files:</span> {files.length ? `${files.length} attached` : 'None'}</p>
                  <p><span className="text-white/35">Meeting:</span> {slot ? `${fmtDay(slot.date)} at ${fmtTime(slot.start, availability?.timezone)}` : 'Not requested'}</p>
                </div>
                <label className="mt-4 flex items-start gap-3 rounded-lg border border-white/10 bg-black/30 p-3 text-sm text-white/65">
                  <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#e10613]" />
                  <span>I confirm I own or have permission to share this work and the attached material, and that the information is accurate.</span>
                </label>
              </div>
            </section>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            {step > 1 ? <button type="button" onClick={() => back(step - 1)} className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/20"><FiArrowLeft /> Back</button> : <span />}
            {step < 4 ? (
              <button type="button" onClick={next} disabled={step === 1 && !workTypeId} className="inline-flex items-center gap-2 rounded-lg bg-[#e10613] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#c40510] disabled:cursor-not-allowed disabled:opacity-50">
                Continue <FiArrowRight />
              </button>
            ) : (
              <button type="button" onClick={submit} disabled={submitBusy} className="inline-flex items-center gap-2 rounded-lg bg-[#e10613] px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#c40510] disabled:cursor-not-allowed disabled:opacity-50">
                {submitBusy ? <><Spinner /> Submitting...</> : 'Submit for review'}
              </button>
            )}
          </div>
        </div>

        <aside className="space-y-4 rounded-xl border border-white/10 bg-[#141414] p-5 text-sm">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e10613]">Your submission</p>
            <p className="mt-2 font-bold text-white">{form.title || 'Untitled project'}</p>
            <p className="mt-1 text-xs text-white/45">{selectedType?.name || 'No work type selected'}</p>
          </div>
          <dl className="space-y-2 border-t border-white/10 pt-3 text-xs">
            <div className="flex justify-between gap-2"><dt className="text-white/40">Stage</dt><dd className="text-right text-white/70">{phaseOptions.find((o) => o.value === form.phase)?.label || 'Not set'}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-white/40">Region</dt><dd className="text-right text-white/70">{regionOptions.find((o) => o.value === form.region)?.label || 'Not set'}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-white/40">Files</dt><dd className="text-right text-white/70">{files.length}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-white/40">Meeting</dt><dd className="text-right text-white/70">{slot ? 'Selected' : 'None'}</dd></div>
          </dl>
          <p className="border-t border-white/10 pt-3 text-xs leading-relaxed text-white/40">Your draft is saved on this device for 7 days while you work. Submitting clears it.</p>
          {settings.contactEmail && <p className="text-xs text-white/40">Questions? <a href={`mailto:${settings.contactEmail}`} className="text-[#e10613]">{settings.contactEmail}</a></p>}
        </aside>
      </div>
    </div>
  );
}
