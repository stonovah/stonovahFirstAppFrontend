import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiArrowLeft, FiDownload, FiMail, FiSave } from 'react-icons/fi';
import { Card, Pill, Btn, Modal } from '../ui';
import { FormField, inputCls } from '../ui2';
import { useLoad, ErrorLine, KV } from '../adminBits';
import { fmtDate, ago } from '../adminLive';
import { apiErrorMessage } from '../../../api/apiClient';
import { openSigned } from '../../../api/pubHttp';
import { adminPublishingApi as A } from '../../../api/adminPublishing';
import { fmtBytes, fmtKobo } from './pubLive';
import { usePubAccess } from './usePubAccess';
import { mono, ngn, pct, SELLER_STATUS, KYC_STATUS, BOOK_STATUS, PAYOUT_STATUS } from './pubAdmin';
import { Tag } from './pubAdminBits';
import { Sec, NoteModal } from './pubAdminKit';

const FIELDS = ['legalName', 'penName', 'bio', 'publicEmail', 'whatsapp', 'website', 'xHandle', 'linkedin', 'newsletter'];
const words = (s) => (s.trim() ? s.trim().split(/\s+/).length : 0);

function MessageModal({ s, onClose }) {
  const [f, setF] = useState({ subject: '', message: '' });
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { await A.sellers.message(s.id, { subject: f.subject.trim(), message: f.message.trim() }); toast.success('Email sent'); onClose(); }
    catch (e) { toast.error(apiErrorMessage(e)); setBusy(false); }
  };
  return (
    <Modal open onClose={() => !busy && onClose()} width="max-w-lg">
      <div className="space-y-4 p-6">
        <div className="pr-10"><h2 className="text-xl font-black">Email {s.email}</h2><p className="mt-1 text-[11px] text-white/45">Signed “The Stonovah Publishing Desk” automatically. If the email fails you are told, and nothing is logged as sent.</p></div>
        <FormField label="Subject" required><input className={inputCls} maxLength={200} value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></FormField>
        <FormField label="Message" required right={<span>{f.message.length} / 5000</span>}><textarea rows={7} maxLength={5000} className={inputCls} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></FormField>
        <div className="flex gap-2"><Btn variant="soft" disabled={busy} onClick={onClose}>Cancel</Btn><Btn disabled={busy || !f.subject.trim() || !f.message.trim()} onClick={go}>{busy ? 'Sending…' : 'Send email'}</Btn></div>
      </div>
    </Modal>
  );
}

export default function PubSellerDetail() {
  const { id } = useParams();
  const { can } = usePubAccess();
  const d = useLoad(() => A.sellers.get(id), [id]);
  const [h, setH] = useState(null);
  const [rate, setRate] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dlg, setDlg] = useState(null);
  const s = d.data;

  if (!s) return d.error ? <Card className="p-10 text-center">{d.error} <Link to="/admin/publishing/sellers" className="text-red-400 underline">Back to sellers</Link></Card> : <p className="font-mono text-xs font-bold">LOADING…</p>;

  const p = s.profile ?? {};
  const base = Object.fromEntries(FIELDS.map((k) => [k, p[k] ?? '']));
  const f = h ?? base;
  const set = (k, v) => setH({ ...f, [k]: v });
  const changed = FIELDS.filter((k) => f[k].trim() !== base[k] && !(k === 'legalName' && !f[k].trim()));
  const kyc = s.kyc ?? {};
  const commission = s.commission ?? {};
  const ratePct = rate ?? (commission.override == null ? '' : String(Math.round(commission.override * 10000) / 100));
  const ratePct0 = commission.override == null ? '' : String(Math.round(commission.override * 10000) / 100);
  const rateOk = ratePct === '' || (Number(ratePct) >= 0 && Number(ratePct) <= 50);
  const run = async (fn, ok) => { setBusy(true); try { const r = await fn(); if (ok) toast.success(ok); setH(null); setRate(null); d.reload(); return r; } catch (e) { toast.error(apiErrorMessage(e)); return null; } finally { setBusy(false); } };
  const txt = (k, label, props = {}, hint) => <FormField label={label} hint={hint}><input className={inputCls} value={f[k]} disabled={!can.write} onChange={(e) => set(k, e.target.value)} {...props} /></FormField>;

  return (
    <>
      <Card className="flex flex-wrap items-center gap-3 p-3 text-[11px]">
        <Link to="/admin/publishing/sellers" className="flex items-center gap-2 font-bold hover:text-red-400"><FiArrowLeft /> Back to sellers</Link>
        <span className="text-white/40">/</span><b className="rounded bg-neutral-900 px-2 py-1 font-mono">{s.slug}</b>
        {s.status === 'ACTIVE' && <Link to={`/publishing/store/authors/${s.slug}`} target="_blank" className="text-white/55 hover:text-white">Public author page ↗</Link>}
      </Card>

      <Card className="space-y-3 border-l-4 border-l-red-600 p-6">
        <div className="flex flex-wrap items-center gap-2"><Tag map={SELLER_STATUS} value={s.status} /><Tag map={KYC_STATUS} value={kyc.status} />{!s.canSignIn && <Pill tone="red">Cannot sign in</Pill>}</div>
        <h1 className="text-2xl font-black md:text-4xl">{p.penName || p.legalName || s.email}</h1>
        <p className="text-sm text-white/55">{s.email}{s.phone && ` · ${s.phone}`} · joined {fmtDate(s.createdAt, false)}</p>
        {s.status === 'SUSPENDED' && s.suspendedReason && <p className="rounded-lg bg-neutral-900 p-3 text-xs text-white/70"><b>Suspended:</b> {s.suspendedReason}</p>}
        <div className="grid gap-2 sm:grid-cols-3"><KV k="COPIES SOLD" v={s.totals?.copiesSold} /><KV k="SALES VALUE" v={s.totals ? ngn(s.totals.grossKobo, true) : null} /><KV k="SELLER EARNED" v={s.totals ? ngn(s.totals.earnedKobo, true) : null} /></div>
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-8">
          <Sec title="Profile" sub="Shown on the public author page. Editing here is logged.">
            <div className="grid gap-3 md:grid-cols-2">
              {txt('legalName', 'Legal name', { maxLength: 120 }, 'As on their ID. Not shown publicly.')}
              {txt('penName', 'Pen name', { maxLength: 120 })}
              {txt('publicEmail', 'Public email', { type: 'email' })}
              {txt('whatsapp', 'WhatsApp')}
              {txt('website', 'Website')}
              {txt('xHandle', 'X handle')}
              {txt('linkedin', 'LinkedIn')}
              {txt('newsletter', 'Newsletter')}
            </div>
            <FormField label="Biography" right={<span className={words(f.bio) > 300 ? 'text-red-400' : ''}>{words(f.bio)} / 300 words</span>}><textarea rows={5} maxLength={3000} className={inputCls} disabled={!can.write} value={f.bio} onChange={(e) => set('bio', e.target.value)} /></FormField>
            {can.write && <div className="flex gap-2"><Btn disabled={!changed.length || words(f.bio) > 300 || busy} onClick={() => run(() => A.sellers.update(id, Object.fromEntries(changed.map((k) => [k, f[k].trim()]))), 'Profile saved')}><FiSave /> Save profile</Btn>{changed.length > 0 && <Btn variant="soft" onClick={() => setH(null)}>Discard</Btn>}</div>}
          </Sec>

          <Sec title={`Books (${s.books?.length ?? 0})`}>
            {!s.books?.length && <p className="text-xs text-white/40">No books yet.</p>}
            {(s.books ?? []).map((b) => (
              <Link key={b.id} to={`/admin/publishing/catalogue/${b.id}`} className="flex items-center justify-between gap-3 rounded-lg bg-neutral-900 p-3 text-xs hover:bg-neutral-800"><span className="min-w-0"><b className="block truncate text-sm">{b.title}</b><span className="text-white/45">{fmtKobo(b.priceKobo)} · {b.copiesSold} sold</span></span><Tag map={BOOK_STATUS} value={b.status} /></Link>
            ))}
          </Sec>

          <Sec title="Payout statements">
            {!s.payouts?.length && <p className="text-xs text-white/40">No statements yet.</p>}
            {(s.payouts ?? []).map((x) => (
              <div key={x.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-neutral-900 p-3 text-xs"><span><b className="font-mono">{x.reference}</b><span className="ml-3 text-white/45">{fmtDate(x.periodStart, false)} – {fmtDate(x.periodEnd, false)}</span>{x.bankReference && <span className="block font-mono text-white/40">Ref {x.bankReference}</span>}</span><span className="flex items-center gap-3"><b>{ngn(x.netKobo, true)}</b><Tag map={PAYOUT_STATUS} value={x.status} /></span></div>
            ))}
            <Link to="/admin/publishing/payouts" className="inline-block text-[11px] font-bold uppercase tracking-wider text-red-400">Open payouts →</Link>
          </Sec>

          <Card className="space-y-2 p-6"><h2 className="text-xl font-black">Activity</h2><div className="max-h-96 space-y-2 overflow-y-auto">{(s.activity ?? []).map((a) => <div key={a.id} className="border-l-2 border-red-600 bg-neutral-900 px-3 py-2"><div className="flex justify-between gap-2 text-[10px]"><b className="break-all">{a.actor}</b><span className="shrink-0 text-white/40">{ago(a.createdAt)}</span></div><p className="mt-1 text-xs text-white/70">{a.message}</p></div>)}</div></Card>
        </div>

        <div className="space-y-6 xl:col-span-4">
          <Card className="space-y-3 p-5">
            <span className={`${mono} text-white/45`}>Account</span>
            {s.status === 'SUSPENDED'
              ? <Btn className="w-full" disabled={!can.write || busy} onClick={() => run(() => A.sellers.reactivate(id), 'Seller reactivated')}>Reactivate</Btn>
              : <Btn variant="soft" className="w-full" disabled={!can.write || busy} onClick={() => setDlg('suspend')}>Suspend seller</Btn>}
            <Btn variant="soft" className="w-full" disabled={!can.write} onClick={() => setDlg('message')}><FiMail /> Email the seller</Btn>
            <p className="text-[10px] leading-relaxed text-white/40">Suspending signs them out, blocks sign-in and hides their books from the store. Reactivating restores sign-in, and sets them to Pending if they never accepted the agreement.</p>
          </Card>

          <Card className="space-y-3 p-5 text-xs">
            <span className={`${mono} text-white/45`}>Identity check</span>
            <div className="flex items-center gap-2"><Tag map={KYC_STATUS} value={kyc.status} />{kyc.submittedAt && <span className="text-white/45">Submitted {fmtDate(kyc.submittedAt, false)}</span>}</div>
            {kyc.reviewedBy && <p className="text-white/50">Reviewed by {kyc.reviewedBy}{kyc.reviewedAt && ` · ${fmtDate(kyc.reviewedAt, false)}`}</p>}
            {kyc.note && <p className="rounded-lg bg-neutral-900 p-3 text-white/70"><b>Note:</b> {kyc.note}</p>}
            {kyc.file && (
              <div className="rounded-lg bg-neutral-900 p-3"><b className="block truncate">{kyc.file.name}</b><span className="text-white/45">{fmtBytes(kyc.file.sizeBytes)}</span>
                <Btn variant="soft" className="mt-2 w-full" onClick={async () => { try { openSigned(await A.sellers.kycFileUrl(id)); } catch (e) { toast.error(apiErrorMessage(e)); } }}><FiDownload /> Open ID document</Btn>
                <p className="mt-1 text-[10px] text-white/35">A 5-minute link. Each opening is logged.</p></div>
            )}
            {kyc.status === 'PENDING' && (
              <div className="grid grid-cols-2 gap-2"><Btn disabled={!can.write || busy} onClick={() => run(() => A.sellers.approveKyc(id), 'ID verified')}>Verify</Btn><Btn variant="soft" disabled={!can.write || busy} onClick={() => setDlg('reject')}>Reject</Btn></div>
            )}
          </Card>

          <Card className="space-y-3 p-5 text-xs">
            <span className={`${mono} text-white/45`}>Payout account</span>
            {s.payoutAccount ? (
              <div className="space-y-1"><b className="text-sm">{s.payoutAccount.accountName}</b><p className="text-white/55">{s.payoutAccount.bankName} · {s.payoutAccount.accountNumber}</p>
                {s.payoutAccount.verifiedAt && <p className="text-emerald-400">Verified {fmtDate(s.payoutAccount.verifiedAt, false)}</p>}
                {s.payoutAccount.nameMatchesLegalName === false && <p className="rounded-lg bg-neutral-900 p-3 text-amber-300">The account name does not match the legal name. Check before paying.</p>}</div>
            ) : <p className="text-white/45">No account added yet. No statement can be generated until they add and verify one.</p>}
          </Card>

          <Card className="space-y-3 p-5 text-xs">
            <span className={`${mono} text-white/45`}>Commission</span>
            <p className="text-white/60">Effective rate <b className="text-white">{pct(commission.effective)}</b> · standard rate {pct(commission.platformDefault)}{commission.override != null && ' · own rate set'}</p>
            <FormField label="Own rate (%)" hint="Blank means the standard rate. Applies to new sales only; past orders keep the rate they were sold at."><input type="number" min="0" max="50" step="0.1" disabled={!can.finance} className={inputCls} value={ratePct} onChange={(e) => setRate(e.target.value)} /></FormField>
            {!can.finance && <p className="text-[10px] text-white/35">Changing a rate needs finance access.</p>}
            <Btn variant="soft" className="w-full" disabled={!can.finance || ratePct === ratePct0 || !rateOk || busy} onClick={() => run(() => A.sellers.setCommission(id, ratePct === '' ? null : Number(ratePct) / 100), 'Commission updated')}>Save rate</Btn>
          </Card>

          <Card className="space-y-1 p-5 text-xs">
            <span className={`${mono} text-white/45`}>Seller agreement</span>
            <p className="text-white/65">{s.terms?.acceptedVersion ? `Accepted version ${s.terms.acceptedVersion}${s.terms.acceptedAt ? ` on ${fmtDate(s.terms.acceptedAt, false)}` : ''}` : 'Not accepted yet'}</p>
            {s.terms?.needsAcceptance && <p className="text-amber-300">Needs to accept version {s.terms.latestVersion}.</p>}
          </Card>
        </div>
      </div>

      <ErrorLine>{d.error}</ErrorLine>
      {dlg === 'message' && <MessageModal s={s} onClose={() => setDlg(null)} />}
      {dlg === 'suspend' && <NoteModal title="Suspend this seller?" label="Reason (shown to the seller)" min={3} max={500} confirmLabel="Suspend" onClose={() => setDlg(null)} onConfirm={async (n) => { const r = await run(() => A.sellers.suspend(id, n), 'Seller suspended'); if (r) setDlg(null); }}><p>They are signed out of every device and their books disappear from the store. They are notified and emailed.</p></NoteModal>}
      {dlg === 'reject' && <NoteModal title="Reject this ID" label="What should they fix?" min={10} max={500} confirmLabel="Reject" onClose={() => setDlg(null)} onConfirm={async (n) => { const r = await run(() => A.sellers.rejectKyc(id, n), 'ID rejected'); if (r) setDlg(null); }}><p>The seller sees this note, is emailed it, and can upload the document again.</p></NoteModal>}
    </>
  );
}