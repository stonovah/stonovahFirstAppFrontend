import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FiCheck, FiPaperclip, FiX } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { Select } from '../admin/ui2';
import { musicApi } from '../../api/music';
import { container, inputCls, btnPrimary, btnGhost, Field, ErrorBox, Notice, Spinner } from '../talent/publicKit';
import { asArray } from './musicBits';
import { confirmDialog } from '../../components/ConfirmDialog';

const MAX_FILES = 5;

function projectTypeOptions(raw) {
  return asArray(raw)
    .map((item) => (typeof item === 'string' ? { value: item, label: item } : {
      value: item?.value ?? item?.slug ?? item?.name ?? item?.label ?? '',
      label: item?.label ?? item?.name ?? item?.value ?? '',
    }))
    .filter((o) => o.value && o.label);
}

export default function MusicRequest() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const q = useLoad(() => musicApi.builderOptions(), []);
  const opts = q.data;

  const [stageId, setStageId] = useState('');
  const [selected, setSelected] = useState({});
  const [form, setForm] = useState({ name: '', email: '', phone: '', projectType: '', genreId: '', description: '', budgetText: '', timeline: '', companyWebsite: '' });
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const services = asArray(opts?.services);
  const stages = asArray(opts?.stages);
  const genres = asArray(opts?.genres);
  const types = useMemo(() => projectTypeOptions(opts?.projectTypes), [opts]);
  const fullPackageId = useMemo(() => services.find((s) => s.isFullPackage)?.id || null, [services]);
  const fullSelected = !!fullPackageId && fullPackageId in selected;

  // Preselect a service coming from a detail page (?service=slug).
  useEffect(() => {
    const slug = params.get('service');
    if (!slug || !services.length) return;
    const match = services.find((s) => s.slug === slug);
    if (!match) return;
    setSelected((prev) => {
      if (match.isFullPackage) return prev[match.id] ? prev : { [match.id]: [] };
      const next = { ...prev };
      if (fullPackageId) delete next[fullPackageId];
      if (!next[match.id]) next[match.id] = [];
      return next;
    });
  }, [params, services, fullPackageId]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const toggleService = async (id) => {
    const service = services.find((s) => s.id === id);
    if (!service) return;
    const on = id in selected;
    const hasOthers = Object.keys(selected).some((serviceId) => serviceId !== id);

    if (!on && service.isFullPackage && hasOthers) {
      if (!(await confirmDialog({ title: 'Select the Full Music Package?', message: 'It replaces your individual service selections.', confirmLabel: 'Continue' }))) return;
      setSelected({ [id]: [] });
      return;
    }

    if (!on && !service.isFullPackage && fullPackageId && selected[fullPackageId]) {
      if (!(await confirmDialog({ title: 'Select individual services?', message: 'This removes the Full Music Package from your selection.', confirmLabel: 'Continue' }))) return;
    }

    setSelected((prev) => {
      const next = { ...prev };
      if (next[id]) {
        delete next[id];
      } else {
        if (fullPackageId) delete next[fullPackageId];
        next[id] = [];
      }
      return next;
    });
  };

  const toggleOption = (serviceId, optionId) => setSelected((prev) => {
    const current = prev[serviceId] || [];
    const next = current.includes(optionId) ? current.filter((x) => x !== optionId) : [...current, optionId];
    return { ...prev, [serviceId]: next };
  });

  const onFiles = (e) => {
    const picked = Array.from(e.target.files || []);
    setFiles((prev) => [...prev, ...picked].slice(0, MAX_FILES));
    e.target.value = '';
  };

  const selectedServices = Object.entries(selected).map(([serviceId, optionIds]) => ({ serviceId, optionIds }));

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!form.name.trim() || !form.email.trim()) return setError('Add your name and email so we can reply.');
    if (form.companyWebsite) return; // honeypot filled: silently ignore bots
    if (selectedServices.length === 0) return setError('Select at least one service.');

    setBusy(true);
    try {
      let uploadTokens;
      if (files.length) {
        const uploaded = await musicApi.upload(files);
        uploadTokens = asArray(uploaded?.files).map((f) => f.token).filter(Boolean);
      }
      const result = await musicApi.submit({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        projectType: form.projectType || undefined,
        currentStageId: stageId || undefined,
        genreId: form.genreId || undefined,
        description: form.description.trim() || undefined,
        budgetText: form.budgetText.trim() || undefined,
        timeline: form.timeline.trim() || undefined,
        services: selectedServices,
        uploadTokens,
      });
      navigate(`/music/confirmation/${result.confirmationToken}`);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Could not send your request. Please try again.');
      setBusy(false);
    }
  };

  if (q.loading) return <div className={`${container} flex items-center gap-2 py-20 text-white/50`}><Spinner /> Loading the builder…</div>;
  if (q.error) return <div className={`${container} py-16`}><ErrorBox>{q.error}</ErrorBox></div>;

  const byStage = stages.map((stage) => ({ stage, items: services.filter((s) => s.stageId === stage.id) })).filter((g) => g.items.length > 0);
  const ungrouped = services.filter((s) => !stages.some((st) => st.id === s.stageId));

  return (
    <div className={`${container} py-14`}>
      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-[#e10613]">Build a package</p>
      <h1 className="mt-3 text-4xl font-black tracking-tight">Start a music project</h1>
      <p className="mt-3 max-w-2xl text-white/60">Tell us where you are, what you need and share references. We review every request personally and reply by email.</p>

      <form onSubmit={submit} className="mt-8 grid gap-8 lg:grid-cols-[1.4fr_0.6fr]">
        <div className="space-y-8">
          {stages.length > 0 && (
            <section>
              <h2 className="text-lg font-black">Where are you now?</h2>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {stages.map((s) => (
                  <button type="button" key={s.id} onClick={() => setStageId((v) => (v === s.id ? '' : s.id))}
                    className={`rounded-lg border px-4 py-3 text-left text-sm transition-colors ${stageId === s.id ? 'border-[#e10613] bg-[#e10613]/10 text-white' : 'border-white/10 bg-[#141414] text-white/60 hover:border-white/25'}`}>
                    {s.name}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section>
            <h2 className="text-lg font-black">Services</h2>
            <p className="mt-1 text-sm text-white/50">Select everything you need. You can add options inside each service.</p>
            {fullSelected && <p className="mt-3 rounded-lg border border-[#e10613]/40 bg-[#e10613]/10 px-4 py-3 text-sm text-white/70">Full Music Package selected. This covers every service, so individual selections are locked until you deselect it.</p>}
            {services.length === 0 && <p className="mt-4 text-sm text-white/50">No services are published yet. You can still describe your project below.</p>}
            <div className="mt-4 space-y-5">
              {[...byStage, { stage: null, items: ungrouped }].map((group, gi) => (
                group.items.length === 0 ? null : (
                  <div key={group.stage?.id || `ungrouped-${gi}`}>
                    {group.stage && <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">{group.stage.name}</p>}
                    <div className="space-y-2">
                      {group.items.map((s) => {
                        const on = s.id in selected;
                        const locked = fullSelected && !s.isFullPackage;
                        return (
                          <div key={s.id} className={`rounded-lg border ${on ? 'border-[#e10613]/60 bg-[#1a0204]' : 'border-white/10 bg-[#141414]'} ${locked ? 'opacity-45' : ''}`}>
                            <button type="button" disabled={locked} onClick={() => toggleService(s.id)} className="flex w-full items-start gap-3 p-4 text-left disabled:cursor-not-allowed">
                              <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded border ${on ? 'border-[#e10613] bg-[#e10613]' : 'border-white/25'}`}>{on && <FiCheck size={13} />}</span>
                              <span className="flex-1">
                                <span className="block text-sm font-bold">{s.name}{s.isFullPackage ? ' - Full package' : ''}</span>
                                {s.summary && <span className="mt-0.5 block text-xs text-white/45">{s.summary}</span>}
                                {locked && <span className="mt-1 block text-[11px] font-semibold uppercase tracking-wider text-[#ff5c66]">Included in the Full Music Package</span>}
                              </span>
                            </button>
                            {on && asArray(s.options).length > 0 && (
                              <div className="space-y-1 border-t border-white/10 px-4 py-3 pl-11">
                                {asArray(s.options).map((o) => {
                                  const picked = (selected[s.id] || []).includes(o.id);
                                  return (
                                    <label key={o.id} className="flex cursor-pointer items-center gap-2 text-xs text-white/65">
                                      <input type="checkbox" checked={picked} onChange={() => toggleOption(s.id, o.id)} className="accent-[#e10613]" />
                                      <span>{o.name}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-lg font-black">Your project</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Project type">
                {types.length > 0 ? (
                  <Select value={form.projectType} onChange={(value) => setForm((f) => ({ ...f, projectType: value }))}
                    options={[{ value: '', label: 'Select…' }, ...types.map((t) => ({ value: t.value, label: t.label }))]} />
                ) : (
                  <input value={form.projectType} onChange={set('projectType')} className={inputCls} placeholder="e.g. Film score, EP, single" />
                )}
              </Field>
              <Field label="Genre">
                <Select value={form.genreId} onChange={(value) => setForm((f) => ({ ...f, genreId: value }))}
                  options={[{ value: '', label: 'Select…' }, ...genres.map((g) => ({ value: g.id, label: g.name }))]} />
              </Field>
              <Field label="Budget (optional)"><input value={form.budgetText} onChange={set('budgetText')} className={inputCls} placeholder="Range or figure" /></Field>
              <Field label="Timeline (optional)"><input value={form.timeline} onChange={set('timeline')} className={inputCls} placeholder="Target dates" /></Field>
            </div>
            <Field label="Project details" hint="References, goals, mood, deliverables — anything useful.">
              <textarea value={form.description} onChange={set('description')} rows={5} className={inputCls} placeholder="Describe what you are building…" />
            </Field>
          </section>

          <section>
            <h2 className="text-lg font-black">Files</h2>
            <p className="mt-1 text-sm text-white/50">Optional. Demos, lyrics, voice notes or references. Up to {MAX_FILES} files, 25 MB each.</p>
            <label className={`${btnGhost} mt-3 inline-flex cursor-pointer items-center gap-2`}>
              <FiPaperclip /> Add files
              <input type="file" multiple className="hidden" onChange={onFiles} accept="audio/*,video/*,image/*,.pdf,.doc,.docx,.txt" />
            </label>
            {files.length > 0 && (
              <ul className="mt-3 space-y-2">
                {files.map((f, i) => (
                  <li key={`${f.name}-${i}`} className="flex items-center justify-between gap-3 rounded border border-white/10 bg-[#141414] px-3 py-2 text-xs text-white/70">
                    <span className="truncate">{f.name}</span>
                    <button type="button" onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))} className="text-white/40 hover:text-[#e10613]"><FiX /></button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="space-y-4 rounded-xl border border-white/10 bg-[#141414] p-5">
            <h2 className="text-lg font-black">Contact</h2>
            <Field label="Full name" required><input value={form.name} onChange={set('name')} className={inputCls} autoComplete="name" /></Field>
            <Field label="Email" required><input type="email" value={form.email} onChange={set('email')} className={inputCls} autoComplete="email" /></Field>
            <Field label="Phone (optional)"><input value={form.phone} onChange={set('phone')} className={inputCls} autoComplete="tel" /></Field>
            <input tabIndex={-1} autoComplete="off" value={form.companyWebsite} onChange={set('companyWebsite')} className="hidden" aria-hidden="true" />
            {error && <ErrorBox>{error}</ErrorBox>}
            <button type="submit" disabled={busy} className={`${btnPrimary} w-full justify-center ${busy ? 'opacity-60' : ''}`}>
              {busy ? 'Sending…' : 'Send request'}
            </button>
            <Notice>We only use your details to respond to this request.</Notice>
            <div className="border-t border-white/10 pt-4">
              <p className="text-xs text-white/45">Selected services</p>
              <p className="mt-1 text-sm font-bold">{selectedServices.length || 'None selected'}</p>
              {files.length > 0 && <p className="mt-1 text-xs text-white/45">{files.length} file{files.length === 1 ? '' : 's'} attached</p>}
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
