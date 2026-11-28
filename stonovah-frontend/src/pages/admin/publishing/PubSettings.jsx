import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiPlus, FiRotateCcw, FiTrash2 } from 'react-icons/fi';
import { Card, Btn, PageHeader } from '../ui';
import { FormField, Toggle, inputCls } from '../ui2';
import { useLoad, ErrorLine, ConfirmModal } from '../adminBits';
import { apiErrorMessage } from '../../../api/apiClient';
import { adminPublishingApi as A } from '../../../api/adminPublishing';
import { usePubAccess } from './usePubAccess';
import { pct as pctOf } from './pubAdmin';
import { Sec, Problems, SaveBar } from './pubAdminKit';
import { TermsTab, TemplatesTab, StaffTab, AuditTab } from './pubSettingsTabs';
import {
  coverEnforcementState,
  coverEnforcementPatch,
  coverEnforcementAfterSave,
  coverEnforcementAfterFailure,
} from '../../../utils/publishingSettings';

const MB = 1048576;
const TABS = [['general', 'General & SLAs'], ['store', 'Store & selling'], ['terms', 'Legal terms'], ['email', 'Email templates'], ['staff', 'Staff roles'], ['audit', 'Audit trail']];
const FORM_TABS = ['general', 'store'];
const naira = (k) => String(Number(k) / 100);

const toForm = (s) => ({
  notifyEmails: (s.notifyEmails ?? []).join('\n'), contactEmail: s.contactEmail ?? '', contactPhone: s.contactPhone ?? '', whatsappNumber: s.whatsappNumber ?? '',
  quoteSlaHours: String(s.quoteSlaHours), reviewSlaHours: String(s.reviewSlaHours), quoteValidityDays: String(s.quoteValidityDays), defaultRevisionRounds: String(s.defaultRevisionRounds),
  extraRevisionFeeNaira: naira(s.extraRevisionFeeKobo), vatPct: String(Math.round(s.vatRate * 10000) / 100),
  minPriceNaira: naira(s.minPriceKobo), maxPriceNaira: naira(s.maxPriceKobo), minPayoutNaira: naira(s.minPayoutKobo),
  maxManuscriptMb: String(Math.round(s.maxManuscriptBytes / MB)), minCoverWidth: String(s.minCoverWidth), minCoverHeight: String(s.minCoverHeight),
  allowedFormats: [...s.allowedFormats], downloadWindowHours: String(s.downloadWindowHours), maxDownloads: String(s.maxDownloads), genres: [...s.genres],
});

function toBody(f, lim) {
  const errors = [];
  const int = (v, lo, hi, label) => { const n = Number(v); if (v === '' || !Number.isInteger(n) || n < lo || n > hi) { errors.push(`${label} must be a whole number from ${lo} to ${hi}`); return lo; } return n; };
  const money = (v, label) => { const n = Number(v); if (v === '' || !(n >= 0) || n > 100000000) { errors.push(`${label} must be from 0 to 100,000,000`); return 0; } return n; };
  const emails = f.notifyEmails.split(/[\n,]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
  if (!emails.length || emails.length > 10) errors.push('Add 1 to 10 notification emails');
  if (emails.some((e) => !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e))) errors.push('One of the notification emails is not valid');
  if (new Set(emails).size !== emails.length) errors.push('Notification emails must be different');
  const contactEmail = f.contactEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contactEmail)) errors.push('Enter a valid contact email');
  if (!f.contactPhone.trim()) errors.push('Contact phone is required');
  if (!f.whatsappNumber.trim()) errors.push('WhatsApp number is required');
  const vat = Number(f.vatPct);
  if (f.vatPct === '' || !(vat >= 0 && vat <= 30)) errors.push('VAT must be from 0 to 30%');
  const minP = money(f.minPriceNaira, 'Minimum price'); const maxP = money(f.maxPriceNaira, 'Maximum price');
  if (maxP < minP) errors.push('The maximum price must be at least the minimum price');
  if (!f.allowedFormats.length) errors.push('Allow at least one book format');
  const genres = f.genres.map((g) => g.trim()).filter(Boolean);
  if (!genres.length || genres.length > 40) errors.push('Keep 1 to 40 genres');
  if (genres.some((g) => g.length > 50)) errors.push('A genre is over 50 characters');
  if (new Set(genres.map((g) => g.toLowerCase())).size !== genres.length) errors.push('Genres must be different from each other');
  return {
    errors,
    body: {
      notifyEmails: emails, contactEmail, contactPhone: f.contactPhone.trim(), whatsappNumber: f.whatsappNumber.trim(),
      quoteSlaHours: int(f.quoteSlaHours, 1, 720, 'Quote response target'), reviewSlaHours: int(f.reviewSlaHours, 1, 720, 'Review target'),
      quoteValidityDays: int(f.quoteValidityDays, 1, 180, 'Quote validity'), defaultRevisionRounds: int(f.defaultRevisionRounds, 0, 10, 'Revision rounds'),
      extraRevisionFeeNaira: money(f.extraRevisionFeeNaira, 'Extra revision fee'), vatRate: Number((vat / 100).toFixed(4)),
      minPriceNaira: minP, maxPriceNaira: maxP, minPayoutNaira: money(f.minPayoutNaira, 'Minimum payout'),
      maxManuscriptMb: int(f.maxManuscriptMb, lim.min / MB, lim.max / MB, 'Manuscript limit'),
      minCoverWidth: int(f.minCoverWidth, 400, 6000, 'Cover width'), minCoverHeight: int(f.minCoverHeight, 400, 9000, 'Cover height'),
      allowedFormats: ['EPUB', 'PDF'].filter((x) => f.allowedFormats.includes(x)),
      downloadWindowHours: int(f.downloadWindowHours, 1, 720, 'Download window'), maxDownloads: int(f.maxDownloads, 1, 50, 'Downloads per order'), genres,
    },
  };
}

export default function PubSettings() {
  const { can } = usePubAccess();
  const q = useLoad(() => A.settings.get());
  const [tab, setTab] = useState('general');
  const [f, setF] = useState(null);
  const [coverEnforcement, setCoverEnforcement] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dlg, setDlg] = useState(null);
  const s = q.data;
  useEffect(() => {
    if (!s) return;
    setF(toForm(s));
    const next = coverEnforcementState(s);
    if (next.ready) setCoverEnforcement(next.value);
  }, [s]);

  const head = <PageHeader eyebrow="CONFIGURATION" title="Publishing settings" desc="Notifications, turnaround targets, store rules, legal text, email wording and who can do what." />;
  if (!f || coverEnforcement === null) return <>{head}{q.error ? <ErrorLine>{q.error}</ErrorLine> : <p className="font-mono text-xs font-bold">LOADING…</p>}</>;

  const lim = s.limits.manuscript;
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const cur = toBody(f, lim);
  const saved = toBody(toForm(s), lim).body;
  const changed = Object.keys(cur.body).filter((k) => JSON.stringify(cur.body[k]) !== JSON.stringify(saved[k]));
  const dirty = changed.length > 0;
  const off = !can.lead;
  const showForm = FORM_TABS.includes(tab);
  const run = async (fn, ok) => { setBusy(true); try { await fn(); if (ok) toast.success(ok); q.reload(); } catch (e) { toast.error(apiErrorMessage(e)); } setBusy(false); };
  const save = () => run(() => A.settings.update(Object.fromEntries(changed.map((k) => [k, cur.body[k]]))), 'Settings saved');
  const saveCoverEnforcement = async (value) => {
    const previous = coverEnforcement;
    setCoverEnforcement(value);
    setBusy(true);
    try {
      const saved = await A.settings.update(coverEnforcementPatch(value));
      setCoverEnforcement(coverEnforcementAfterSave(saved, value));
      toast.success('Settings saved');
    } catch (e) {
      setCoverEnforcement(coverEnforcementAfterFailure(previous));
      toast.error(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const input = (k, extra = {}) => <input value={f[k]} disabled={off} onChange={(e) => set(k, e.target.value)} className={inputCls} {...extra} />;
  const num = (k, min, max, step) => input(k, { type: 'number', min, max, step });
  const toggleFmt = (x) => set('allowedFormats', f.allowedFormats.includes(x) ? f.allowedFormats.filter((y) => y !== x) : [...f.allowedFormats, x]);

  return (
    <>
      <PageHeader eyebrow="CONFIGURATION" title="Publishing settings" desc="Notifications, turnaround targets, store rules, legal text, email wording and who can do what.">
        <Btn variant="soft" disabled={!can.lead || busy} onClick={() => setDlg('reset')}><FiRotateCcw /> Reset to defaults</Btn>
      </PageHeader>
      <div className="flex flex-wrap gap-2">{TABS.map(([k, l]) => <button key={k} type="button" onClick={() => setTab(k)} className={`cursor-pointer rounded-lg px-4 py-2.5 text-xs font-bold ${tab === k ? 'bg-red-600' : 'bg-neutral-900 text-neutral-300 hover:bg-neutral-800'}`}>{l}{FORM_TABS.includes(k) && dirty ? ' •' : ''}</button>)}</div>

      {showForm && <SaveBar dirty={dirty} changed={changed} errors={cur.errors} busy={busy} canSave={can.lead} onDiscard={() => setF(toForm(s))} onSave={save} />}
      {showForm && <Problems list={cur.errors} />}
      {showForm && !can.lead && <p className="text-[11px] text-white/40">You can look, but only a Lead editor can change these settings.</p>}

      {tab === 'general' && (
        <div className="space-y-6">
          <Sec title="Contact & notifications" sub="Shown to authors on confirmation pages, and where new-work alerts are emailed.">
            <FormField label="Notification emails" required hint="One per line, up to 10. They receive new requests, accepted quotes, KYC and book submissions."><textarea rows={3} disabled={off} value={f.notifyEmails} onChange={(e) => set('notifyEmails', e.target.value)} className={inputCls} /></FormField>
            <div className="grid gap-3 md:grid-cols-3">
              <FormField label="Contact email" required>{input('contactEmail', { type: 'email' })}</FormField>
              <FormField label="Contact phone" required>{input('contactPhone', { maxLength: 40 })}</FormField>
              <FormField label="WhatsApp number" required>{input('whatsappNumber', { maxLength: 40 })}</FormField>
            </div>
          </Sec>
          <Sec title="Turnaround & quotes">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              <FormField label="Reply to a new request (hours)" hint="Shown to authors; unreviewed requests past it alert the team.">{num('reviewSlaHours', 1, 720)}</FormField>
              <FormField label="Client reply to a quote (hours)" hint="Quotes with no response after this alert the team.">{num('quoteSlaHours', 1, 720)}</FormField>
              <FormField label="Quote validity (days)">{num('quoteValidityDays', 1, 180)}</FormField>
              <FormField label="Included revision rounds">{num('defaultRevisionRounds', 0, 10)}</FormField>
              <FormField label="Extra revision fee (₦)">{num('extraRevisionFeeNaira', 0, 100000000)}</FormField>
              <FormField label="VAT (%)" hint="Used on new quotes unless a quote overrides it.">{num('vatPct', 0, 30, 0.1)}</FormField>
            </div>
          </Sec>
        </div>
      )}

      {tab === 'store' && (
        <div className="space-y-6">
          <Sec title="Pricing & payouts" sub="Prices are per ebook, in naira. A change affects new orders only.">
            <div className="grid gap-3 md:grid-cols-3">
              <FormField label="Minimum book price (₦)">{num('minPriceNaira', 0, 100000000)}</FormField>
              <FormField label="Maximum book price (₦)">{num('maxPriceNaira', 0, 100000000)}</FormField>
              <FormField label="Minimum payout (₦)" hint="A seller’s statement is created once they reach this.">{num('minPayoutNaira', 0, 100000000)}</FormField>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-neutral-950 p-3 text-xs">
              <span className="text-white/60">Standard commission: <b className="text-white">{pctOf(s.defaultCommissionRate)}</b> (sellers keep the rest). It is changed under Payouts & commission, where finance can also set a rate for one seller.</span>
              <Link to="/admin/publishing/payouts" className="font-bold uppercase tracking-wider text-red-400">Open →</Link>
            </div>
          </Sec>
          <Sec title="Book uploads">
            <div className="grid gap-3 md:grid-cols-3">
              <FormField label="Largest book file (MB)" hint={`Between ${lim.min / MB} and ${lim.max / MB} MB. Also the limit for project files.`}>{num('maxManuscriptMb', lim.min / MB, lim.max / MB)}</FormField>
              <FormField label="Smallest cover width (px)">{num('minCoverWidth', 400, 6000)}</FormField>
              <FormField label="Smallest cover height (px)">{num('minCoverHeight', 400, 9000)}</FormField>
            </div>
            <div className="flex items-start justify-between gap-3 rounded-lg bg-neutral-950 p-3">
              <div className="min-w-0">
                <b className="block text-xs">Enforce recommended cover dimensions</b>
                <span className="mt-1 block text-[10px] leading-relaxed text-white/40">Enabled: covers must meet the minimum pixel dimensions and 2:3 aspect ratio. Disabled: those dimension and aspect-ratio checks are skipped; file size, image validity, and allowed formats still apply.</span>
              </div>
              <Toggle on={coverEnforcement} label="Enforce recommended cover dimensions" disabled={off || busy || coverEnforcement === null} onChange={saveCoverEnforcement} />
            </div>
            <FormField label="Accepted book formats">
              <div className="flex gap-4">{['EPUB', 'PDF'].map((x) => <label key={x} className="flex cursor-pointer items-center gap-2 text-xs"><input type="checkbox" disabled={off} checked={f.allowedFormats.includes(x)} onChange={() => toggleFmt(x)} className="accent-red-600" />{x}</label>)}</div>
            </FormField>
          </Sec>
          <Sec title="Delivery to buyers" sub="Each order’s download link works for this long and this many downloads. Buyers can ask for a fresh link.">
            <div className="grid gap-3 md:grid-cols-2">
              <FormField label="Link valid for (hours)">{num('downloadWindowHours', 1, 720)}</FormField>
              <FormField label="Downloads per order">{num('maxDownloads', 1, 50)}</FormField>
            </div>
          </Sec>
          <Sec title="Genres" sub="The genres sellers choose from and the store filters by. A book already using a removed genre keeps it, but the store stops listing that genre.">
            <div className="grid gap-2 md:grid-cols-2">
              {f.genres.map((g, i) => (
                <div key={i} className="flex gap-2"><input value={g} disabled={off} maxLength={50} onChange={(e) => set('genres', f.genres.map((x, n) => (n === i ? e.target.value : x)))} className={inputCls} /><Btn variant="soft" className="px-3" disabled={off || f.genres.length <= 1} onClick={() => set('genres', f.genres.filter((_, n) => n !== i))}><FiTrash2 /></Btn></div>
              ))}
            </div>
            {f.genres.length < 40 && <Btn variant="soft" disabled={off} onClick={() => set('genres', [...f.genres, ''])}><FiPlus /> Add genre</Btn>}
          </Sec>
        </div>
      )}

      {tab === 'terms' && <TermsTab can={can} />}
      {tab === 'email' && <TemplatesTab can={can} />}
      {tab === 'staff' && <StaffTab can={can} />}
      {tab === 'audit' && <AuditTab />}

      {dlg === 'reset' && (
        <ConfirmModal open title="Reset every Publishing setting to its default?" confirmLabel="Reset to defaults" checkLabel="I understand this overwrites all settings, including email templates and genres." onClose={() => setDlg(null)}
          onConfirm={async () => { try { await A.settings.reset(); toast.success('Settings reset'); setDlg(null); q.reload(); } catch (e) { toast.error(apiErrorMessage(e)); } }}>
          <p>Contact details, targets, prices, payout minimum, commission, upload limits, genres and every email template return to the built-in values. Legal terms are not touched. The change is logged.</p>
        </ConfirmModal>
      )}
    </>
  );
}