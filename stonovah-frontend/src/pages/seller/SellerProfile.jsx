import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { publishingSellerApi } from '../../api/publishingSeller';
import { apiErrorMessage, apiFieldErrors } from '../../api/apiClient';
import { usePubLoad, fmtDate } from '../admin/publishing/pubLive';
import { Btn, FormField, Select, inputCls, FilePicker, Loading, ErrorLine } from '../admin/publishing/pubUi';
import { PageTitle, Section, StatusPill, KYC } from './sellerBits';

const FIELDS = ['legalName', 'penName', 'bio', 'publicEmail', 'whatsapp', 'website', 'xHandle', 'linkedin', 'newsletter'];
const ID_TYPES = [
  { value: 'NIN_SLIP', label: 'NIN slip' }, { value: 'NATIONAL_ID', label: 'National ID card' }, { value: 'PASSPORT', label: 'International passport' },
  { value: 'DRIVERS_LICENSE', label: 'Driver’s licence' }, { value: 'VOTERS_CARD', label: 'Voter’s card' },
];
const words = (s) => (s.trim() ? s.trim().split(/\s+/).length : 0);

function ProfileForm({ p, reload }) {
  const [f, setF] = useState(() => Object.fromEntries(FIELDS.map((k) => [k, p[k] ?? ''])));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  useEffect(() => { setF(Object.fromEntries(FIELDS.map((k) => [k, p[k] ?? '']))); }, [p]);

  const locked = p.kyc.status === 'VERIFIED';
  const changed = FIELDS.filter((k) => f[k] !== (p[k] ?? '') && !(k === 'legalName' && !f.legalName.trim()));
  const set = (k, v) => { setF((x) => ({ ...x, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };

  const save = async () => {
    setBusy(true);
    try { await publishingSellerApi.updateProfile(Object.fromEntries(changed.map((k) => [k, f[k]]))); toast.success('Profile saved'); await reload(); }
    catch (e) { setErrors(apiFieldErrors(e)); toast.error(apiErrorMessage(e)); }
    setBusy(false);
  };
  const photo = async (files) => {
    if (!files[0]) return;
    setPhotoBusy(true);
    try { await publishingSellerApi.uploadPhoto(files[0]); toast.success('Photo updated'); await reload(); }
    catch (e) { toast.error(apiErrorMessage(e)); }
    setPhotoBusy(false);
  };
  const txt = (k, label, props = {}, hint) => (
    <FormField label={label} error={errors[k]} hint={hint}><input className={inputCls} value={f[k]} onChange={(e) => set(k, e.target.value)} {...props} /></FormField>
  );

  return (
    <Section title="Public author profile" desc="Readers see your pen name, photo, bio and links on your author page.">
      <div className="flex items-center gap-4">
        {p.photoUrl ? <img src={p.photoUrl} alt="" className="h-20 w-20 rounded-xl object-cover" /> : <div className="flex h-20 w-20 items-center justify-center rounded-xl bg-white/5 text-2xl font-black text-red-500">{(p.displayName || '?')[0]}</div>}
        <div className="flex-1">
          <FilePicker files={[]} onChange={photo} types={['jpg', 'jpeg', 'png']} maxBytes={5 * 1048576} title={photoBusy ? 'Uploading…' : 'Upload a photo'} hint="Square JPG or PNG, at least 400 × 400 px, up to 5 MB" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {txt('legalName', 'Legal name', { maxLength: 120, disabled: locked }, locked ? 'Locked after verification. Contact the Publishing desk to change it.' : 'As it appears on your ID. Not shown publicly.')}
        {txt('penName', 'Pen name (shown to readers)', { maxLength: 120 })}
      </div>
      <FormField label="Biography" error={errors.bio} right={<span className="font-normal normal-case tracking-normal text-white/30">{words(f.bio)} / 300 words</span>}>
        <textarea rows={5} className={inputCls} value={f.bio} onChange={(e) => set('bio', e.target.value)} maxLength={3000} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        {txt('publicEmail', 'Public email (optional)', { type: 'email' })}
        {txt('whatsapp', 'WhatsApp (optional)', { placeholder: '+234 …' })}
        {txt('website', 'Website (optional)')}
        {txt('xHandle', 'X handle (optional)', { placeholder: '@yourname' })}
        {txt('linkedin', 'LinkedIn (optional)')}
        {txt('newsletter', 'Newsletter link (optional)')}
      </div>
      <Btn onClick={save} disabled={busy || !changed.length}>{busy ? 'Saving…' : 'Save profile'}</Btn>
    </Section>
  );
}

function PayoutAccount({ p, reload }) {
  const banks = usePubLoad(() => publishingSellerApi.banks(), []);
  const [bankCode, setBank] = useState('');
  const [acct, setAcct] = useState('');
  const [pw, setPw] = useState('');
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState('');
  const key = `${bankCode}:${acct}`;
  const ready = bankCode && /^\d{10}$/.test(acct);
  const has = !!p.payoutAccount;

  const resolve = async () => {
    setBusy('resolve'); setRes(null);
    try { setRes({ ...(await publishingSellerApi.resolveAccount(bankCode, acct)), key }); }
    catch (e) { toast.error(apiErrorMessage(e)); }
    setBusy('');
  };
  const save = async () => {
    setBusy('save');
    try { await publishingSellerApi.savePayoutAccount({ bankCode, accountNumber: acct, ...(has ? { password: pw } : {}) }); toast.success('Payout account saved'); setAcct(''); setPw(''); setRes(null); await reload(); }
    catch (e) { toast.error(apiErrorMessage(e)); }
    setBusy('');
  };

  return (
    <Section title="Payout account" desc="Where the Publishing team sends your money. We check the account name with your bank.">
      {has && (
        <div className="rounded-lg bg-white/4 p-4 text-sm">
          <b>{p.payoutAccount.accountName}</b><span className="text-white/50"> · {p.payoutAccount.bankName} · {p.payoutAccount.accountNumber}</span>
          {p.payoutAccount.verified && <span className="ml-2 text-xs text-emerald-400">Verified</span>}
          {p.payoutAccount.nameMatchesLegalName === false && <p className="mt-2 text-xs text-amber-300">The account name does not match your legal name. Payouts may be held until this is sorted out.</p>}
        </div>
      )}
      <ErrorLine>{banks.error}</ErrorLine>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={has ? 'New bank' : 'Bank'}>
          <Select value={bankCode} onChange={(v) => { setBank(v); setRes(null); }} placeholder="Choose your bank" options={(banks.data ?? []).map((b) => ({ value: b.code, label: b.name }))} />
        </FormField>
        <FormField label="Account number">
          <input inputMode="numeric" maxLength={10} className={inputCls} value={acct} onChange={(e) => { setAcct(e.target.value.replace(/\D/g, '')); setRes(null); }} />
        </FormField>
      </div>
      {res?.key === key && (
        <div className="rounded-lg border border-white/10 p-4 text-sm">
          Account name: <b>{res.accountName}</b> ({res.bankName})
          {res.nameMatchesLegalName === false && <p className="mt-1 text-xs text-amber-300">This name does not match your legal name. You can still save it, but payouts may be held.</p>}
        </div>
      )}
      {has && <FormField label="Your password" hint="Required to change a saved account."><input type="password" autoComplete="current-password" className={inputCls} value={pw} onChange={(e) => setPw(e.target.value)} /></FormField>}
      <div className="flex flex-wrap gap-3">
        <Btn variant="soft" onClick={resolve} disabled={!ready || !!busy}>{busy === 'resolve' ? 'Checking…' : 'Check account'}</Btn>
        <Btn onClick={save} disabled={res?.key !== key || !!busy || (has && !pw)}>{busy === 'save' ? 'Saving…' : 'Save account'}</Btn>
      </div>
    </Section>
  );
}

function Kyc({ p, reload }) {
  const [idType, setType] = useState('');
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const k = p.kyc;
  const submit = async () => {
    setBusy(true);
    try { await publishingSellerApi.submitKyc(idType, files[0]); toast.success('ID submitted for review'); setFiles([]); setType(''); await reload(); }
    catch (e) { toast.error(apiErrorMessage(e)); }
    setBusy(false);
  };
  return (
    <Section title="Identity verification" desc="One ID document, reviewed by our team. It is stored privately and never shown to readers.">
      <p className="flex items-center gap-3 text-sm">Status: <StatusPill map={KYC} value={k.status} />{k.submittedAt && <span className="text-xs text-white/40">Submitted {fmtDate(k.submittedAt)}</span>}</p>
      {k.status === 'REJECTED' && k.note && <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">Reason: {k.note}</p>}
      {k.status === 'VERIFIED' ? <p className="text-sm text-emerald-400">Your identity is verified.</p> : (
        <>
          <FormField label="Type of ID"><Select value={idType} onChange={setType} options={ID_TYPES} placeholder="Choose the ID you are uploading" /></FormField>
          <FilePicker files={files} onChange={setFiles} types={['pdf', 'jpg', 'jpeg', 'png', 'webp']} maxBytes={15 * 1048576} title="Upload your ID" hint="PDF, JPG, PNG or WebP, up to 15 MB" />
          <Btn onClick={submit} disabled={busy || !idType || !files.length}>{busy ? 'Uploading…' : k.status === 'PENDING' ? 'Replace submitted ID' : 'Submit ID'}</Btn>
          {!p.legalName && <p className="text-xs text-amber-300">Add your legal name above first.</p>}
        </>
      )}
    </Section>
  );
}

export default function SellerProfile() {
  const { data: p, error, loading, reload } = usePubLoad(() => publishingSellerApi.profile(), []);
  return (
    <>
      <PageTitle eyebrow="Account" title="Profile & payout account" desc="Everything we need to put your books on sale and pay you." />
      <ErrorLine>{error}</ErrorLine>
      {!p && loading && <Loading />}
      {p && <><ProfileForm p={p} reload={reload} /><PayoutAccount p={p} reload={reload} /><Kyc p={p} reload={reload} /></>}
    </>
  );
}