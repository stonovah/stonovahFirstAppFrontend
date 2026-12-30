import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { publishingApi } from '../../api/publishing';
import { apiErrorMessage, apiFieldErrors } from '../../api/apiClient';
import { Btn, FormField, Select, inputCls, FilePicker, ErrorLine } from '../admin/publishing/pubUi';
import { ChipChoice, CheckList } from './pubBits';
import { SERVICE_FORMS } from './pubForms';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^[+0-9()\s-]{7,20}$/;

const optionsOf = (f, config) => {
  const o = typeof f.options === 'function' ? f.options(config) : typeof f.options === 'string' ? config.intake?.[f.options] : f.options;
  return o || [];
};

const initialValues = (fields, config) => {
  const v = {};
  for (const f of fields) {
    if (f.type === 'files') continue;
    if (f.def === 'ALL') v[f.name] = optionsOf(f, config).map((o) => o.key);
    else if (f.def) v[f.name] = f.def;
    else v[f.name] = f.type === 'multi' ? [] : '';
  }
  return v;
};

const isEmpty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);

function validate(fields, values, files) {
  const err = {};
  for (const f of fields) {
    if (f.showIf && !f.showIf(values)) continue;
    if (f.type === 'files') { if (f.required && !files.length) err[f.name] = 'Attach your file to continue'; continue; }
    const v = values[f.name];
    if (isEmpty(v)) { if (f.required) err[f.name] = 'This field is required'; continue; }
    const s = Array.isArray(v) ? v : String(v).trim();
    if (typeof s === 'string') {
      if (f.min && s.length < f.min) err[f.name] = `Write at least ${f.min} characters`;
      else if (f.max && s.length > f.max) err[f.name] = `Keep this under ${f.max} characters`;
      else if (f.type === 'email' && !EMAIL.test(s)) err[f.name] = 'Enter a valid email address';
      else if (f.type === 'tel' && !PHONE.test(s)) err[f.name] = 'Enter a valid phone number';
      else if (f.type === 'number' && (!/^\d+$/.test(s) || Number(s) < 1)) err[f.name] = 'Enter a whole number';
    }
  }
  return err;
}

function payloadOf(serviceType, fields, values) {
  const top = { serviceType };
  const details = {};
  for (const f of fields) {
    if (f.type === 'files' || (f.showIf && !f.showIf(values))) continue;
    const v = values[f.name];
    if (isEmpty(v)) continue;
    const val = f.type === 'number' ? Number(v) : Array.isArray(v) ? v : String(v).trim();
    (f.path === 'details' ? details : top)[f.name] = val;
  }
  if (Object.keys(details).length) top.details = details;
  return top;
}

export default function IntakeForm({ service, config }) {
  const navigate = useNavigate();
  const form = SERVICE_FORMS[service];
  const [values, setValues] = useState(() => initialValues(form.fields, config));
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const att = config.intake?.attachments ?? { maxBytes: 26214400, maxCount: 3, types: ['pdf', 'docx', 'txt', 'epub', 'rtf', 'png', 'jpg', 'jpeg'] };
  const set = (name, v) => { setValues((p) => ({ ...p, [name]: v })); if (errors[name]) setErrors((e) => ({ ...e, [name]: undefined })); };

  const submit = async (e) => {
    e.preventDefault();
    setFormError('');
    const found = validate(form.fields, values, files);
    if (Object.keys(found).length) {
      setErrors(found);
      toast.error('Please fix the highlighted fields.');
      const first = form.fields.find((f) => found[f.name]);
      document.getElementById(`f-${first.name}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setBusy(true);
    try {
      const res = await publishingApi.submitRequest(payloadOf(service, form.fields, values), files);
      navigate(`/publishing/request/confirmation/${res.accessToken}`, { replace: true });
    } catch (err) {
      const fe = apiFieldErrors(err);
      if (Object.keys(fe).length) setErrors(fe);
      const msg = fe.details ? 'Please check the options you selected and try again.' : apiErrorMessage(err);
      setFormError(msg);
      toast.error(msg);
      setBusy(false);
    }
  };

  const render = (f) => {
    const v = values[f.name];
    if (f.type === 'textarea') {
      return <textarea rows={f.rows ?? 4} maxLength={f.max} placeholder={f.placeholder} value={v} onChange={(e) => set(f.name, e.target.value)} className={inputCls} />;
    }
    if (f.type === 'select') return <Select value={v} onChange={(x) => set(f.name, x)} options={optionsOf(f, config).map((o) => ({ value: o.key, label: o.label }))} placeholder="Select…" />;
    if (f.type === 'chips') return <ChipChoice value={v} onChange={(x) => set(f.name, x)} options={optionsOf(f, config)} clearable={f.clearable} />;
    if (f.type === 'multi') return <CheckList value={v} onChange={(x) => set(f.name, x)} options={optionsOf(f, config)} />;
    if (f.type === 'files') {
      return (
        <FilePicker files={files} onChange={setFiles} multiple maxFiles={att.maxCount} maxBytes={att.maxBytes} types={att.types}
          title="Drop files here or browse" hint={`${att.types.map((t) => t.toUpperCase()).join(', ')} · up to ${Math.round(att.maxBytes / 1048576)} MB each · max ${att.maxCount} files`} />
      );
    }
    return <input type={f.type === 'number' ? 'text' : f.type} inputMode={f.type === 'number' ? 'numeric' : undefined} maxLength={f.max} placeholder={f.placeholder} value={v} onChange={(e) => set(f.name, e.target.value)} className={inputCls} />;
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <div className="grid gap-5 sm:grid-cols-2">
        {form.fields.filter((f) => !f.showIf || f.showIf(values)).map((f) => (
          <div key={f.name} id={`f-${f.name}`} className={f.half ? '' : 'sm:col-span-2'}>
            <FormField label={f.label} required={f.required} hint={f.hint} error={errors[f.name]}
              right={f.type === 'textarea' && f.max ? <span className="font-normal normal-case tracking-normal text-white/30">{String(values[f.name] ?? '').length} / {f.max}</span> : undefined}>
              {render(f)}
            </FormField>
          </div>
        ))}
      </div>
      <ErrorLine>{formError}</ErrorLine>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-md text-[11px] leading-relaxed text-white/40">Your submission is kept confidential. We use your details only to respond to this request.</p>
        <Btn type="submit" disabled={busy}>{busy ? (files.length ? 'Uploading…' : 'Submitting…') : `${form.submitLabel} →`}</Btn>
      </div>
    </form>
  );
}