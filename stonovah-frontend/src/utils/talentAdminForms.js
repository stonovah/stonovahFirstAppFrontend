// Pure helpers for the Roster editor and Settings forms (covered by talentAdminForms.test.js)
import { nairaToKobo } from './talentMoney.js';

const NULLABLE = ['stageName', 'bio', 'location', 'nationality', 'guild', 'commissionNote'];

// API talent -> editable form values (everything a string/boolean so inputs stay controlled)
export function formFromTalent(t = {}) {
  const kobo = t.rates?.dayKobo;
  return {
    name: t.name || '', stageName: t.stageName || '', slug: t.slug || '', category: t.category || '',
    bio: t.bio || '', location: t.location || '', nationality: t.nationality || '', guild: t.guild || '',
    languages: (t.languages || []).join(', '),
    dateOfBirth: String(t.dateOfBirth || '').slice(0, 10),
    minCallDays: String(t.minCallDays ?? 0),
    rateCurrency: t.rateCurrency || 'NGN',
    dayRate: kobo === undefined || kobo === null ? '' : String(Number(kobo) / 100),
    rateVisible: !!t.rateVisible,
    commissionRate: t.commissionRate === undefined || t.commissionRate === null ? '' : String(t.commissionRate),
    commissionNote: t.commissionNote || '',
    specs: { ...(t.specs || {}) },
  };
}

const cleanSpecs = (s = {}) => Object.fromEntries(Object.entries(s).filter(([, v]) => String(v ?? '').trim() !== ''));

// Talent flags are stored as JSON; surface the accepted application link safely.
export function applicationSourceFromFlags(flags) {
  if (!flags || typeof flags !== 'object' || Array.isArray(flags)) return null;
  const ref = typeof flags.applicationRef === 'string' ? flags.applicationRef.trim() : '';
  const id = typeof flags.applicationId === 'string' ? flags.applicationId.trim() : '';
  if (!ref && !id) return null;
  return { ref, id, source: typeof flags.source === 'string' ? flags.source : '' };
}

// Only the fields that changed, shaped for PATCH. Returns { patch } or { error }.
export function buildTalentPatch(t, form) {
  const base = formFromTalent(t);
  const same = (k) => JSON.stringify(base[k]) === JSON.stringify(form[k]);
  const patch = {};

  for (const k of ['name', 'slug']) {
    if (same(k)) continue;
    const v = String(form[k]).trim();
    if (!v) return { error: `${k === 'name' ? 'Name' : 'Slug'} can’t be empty.` };
    patch[k] = v;
  }
  for (const k of NULLABLE) if (!same(k)) patch[k] = String(form[k]).trim() || null;

  if (!same('category')) {
    if (!form.category) return { error: 'Choose a category.' };
    patch.category = form.category; patch.categories = [form.category];
  }
  if (!same('languages')) patch.languages = form.languages.split(',').map((s) => s.trim()).filter(Boolean);
  if (!same('dateOfBirth') && form.dateOfBirth) patch.dateOfBirth = form.dateOfBirth;
  if (!same('minCallDays')) {
    const n = Number(form.minCallDays);
    if (!Number.isInteger(n) || n < 0) return { error: 'Minimum call days must be a whole number, 0 or more.' };
    patch.minCallDays = n;
  }
  if (!same('rateCurrency')) patch.rateCurrency = form.rateCurrency;
  if (!same('rateVisible')) patch.rateVisible = !!form.rateVisible;
  if (!same('dayRate')) {
    const rates = { ...(t.rates || {}) };
    if (String(form.dayRate).trim() === '') delete rates.dayKobo;
    else {
      const k = nairaToKobo(form.dayRate);
      if (k === null) return { error: 'Enter the day rate as a number, for example 850,000.' };
      rates.dayKobo = k;
    }
    patch.rates = rates;
  }
  if (!same('commissionRate')) {
    const s = String(form.commissionRate).trim();
    if (s === '') patch.commissionRate = null;
    else {
      const n = Number(s);
      if (!Number.isFinite(n) || n < 0 || n > 100) return { error: 'Commission must be between 0 and 100.' };
      patch.commissionRate = n;
    }
  }
  if (JSON.stringify(cleanSpecs(base.specs)) !== JSON.stringify(cleanSpecs(form.specs))) patch.specs = cleanSpecs(form.specs);
  return { patch };
}

// ── settings sections: field defs <-> form values ──
export function settingsToForm(defs, obj = {}) {
  const out = {};
  for (const d of defs) {
    const v = obj[d.key];
    if (d.type === 'bool') out[d.key] = !!v;
    else if (d.type === 'number') out[d.key] = v === undefined || v === null ? '' : String(v);
    else if (d.type === 'list') out[d.key] = (v || []).join('\n');
    else out[d.key] = v ?? '';
  }
  return out;
}

// Returns { value } (the complete section: original keys preserved) or { error }.
export function settingsFromForm(defs, form, original = {}) {
  const value = { ...original };
  for (const d of defs) {
    const raw = form[d.key];
    if (d.type === 'bool') value[d.key] = !!raw;
    else if (d.type === 'number') {
      const s = String(raw).trim();
      const n = Number(s);
      if (s === '' || !Number.isFinite(n)) return { error: `${d.label} must be a number.` };
      if (d.int && !Number.isInteger(n)) return { error: `${d.label} must be a whole number.` };
      if (d.min !== undefined && n < d.min) return { error: `${d.label} must be at least ${d.min}.` };
      if (d.max !== undefined && n > d.max) return { error: `${d.label} must be at most ${d.max}.` };
      value[d.key] = n;
    } else if (d.type === 'list') {
      value[d.key] = String(raw).split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
    } else {
      const v = String(raw).trim();
      if (!v && d.required) return { error: `${d.label} is required.` };
      value[d.key] = !v && d.nullable ? null : v;
    }
  }
  return { value };
}

// Fields we sent that the server did not keep (null/undefined/'' count as the same "empty").
export function changedSettingsKeys(sent = {}, saved = {}) {
  const norm = (v) => (v === undefined || v === '' ? null : v);
  return Object.keys(sent).filter((k) => JSON.stringify(norm(sent[k])) !== JSON.stringify(norm(saved?.[k])));
}