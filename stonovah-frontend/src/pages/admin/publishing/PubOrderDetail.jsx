import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiArrowLeft, FiCopy } from 'react-icons/fi';
import { Card, Pill, Btn, Modal } from '../ui';
import { FormField, inputCls } from '../ui2';
import { useLoad, ErrorLine, KV } from '../adminBits';
import { fmtDate, ago } from '../adminLive';
import { apiErrorMessage } from '../../../api/apiClient';
import { adminPublishingApi as A } from '../../../api/adminPublishing';
import { usePubAccess } from './usePubAccess';
import { mono, ngn, pct, ORDER_STATUS, PAYOUT_STATUS } from './pubAdmin';
import { Tag } from './pubAdminBits';
import { NoteModal } from './pubAdminKit';
import { LINKS } from './PubOrders';

function RefundModal({ o, onClose, onDone }) {
  const [f, setF] = useState({ reference: '', note: '', revokeAccess: true, done: false });
  const [busy, setBusy] = useState(false);
  const paidOut = !!o.money.payout;
  const go = async () => {
    setBusy(true);
    try { await A.orders.refund(o.id, { reference: f.reference.trim(), ...(f.note.trim() ? { note: f.note.trim() } : {}), revokeAccess: f.revokeAccess }); toast.success('Refund recorded'); onDone(); }
    catch (e) { toast.error(apiErrorMessage(e)); setBusy(false); }
  };
  return (
    <Modal open onClose={() => !busy && onClose()} width="max-w-lg">
      <div className="space-y-4 p-6">
        <div className="pr-10"><h2 className="text-xl font-black">Record a refund</h2><p className="mt-1 text-xs leading-relaxed text-white/60">This only <b>records</b> a refund. Nothing is sent back to the buyer from here. Refund {ngn(o.money.priceKobo, true)} on Paystack first, then enter its reference. Refunds are always for the full amount.</p></div>
        <FormField label="Paystack refund reference" required><input className={inputCls} maxLength={80} value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></FormField>
        <FormField label="Note (optional)"><input className={inputCls} maxLength={500} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></FormField>
        <label className="flex cursor-pointer items-start gap-2 text-xs"><input type="checkbox" checked={f.revokeAccess} onChange={(e) => setF({ ...f, revokeAccess: e.target.checked })} className="mt-0.5 accent-red-600" />Turn off the buyer’s downloads (recommended)</label>
        {paidOut && <p className="rounded-lg bg-neutral-900 p-3 text-xs text-amber-300">The seller was already paid for this sale. Their share ({ngn(o.money.sellerShareKobo, true)}) will be taken off their next statement, and they are notified.</p>}
        <label className="flex cursor-pointer items-start gap-2 text-xs"><input type="checkbox" checked={f.done} onChange={(e) => setF({ ...f, done: e.target.checked })} className="mt-0.5 accent-red-600" />I have already refunded this payment on Paystack.</label>
        <div className="flex gap-2"><Btn variant="soft" disabled={busy} onClick={onClose}>Cancel</Btn><Btn disabled={busy || f.reference.trim().length < 3 || !f.done} onClick={go}>{busy ? 'Saving…' : 'Record refund'}</Btn></div>
      </div>
    </Modal>
  );
}

export default function PubOrderDetail() {
  const { id } = useParams();
  const { can } = usePubAccess();
  const d = useLoad(() => A.orders.get(id), [id]);
  const [dlg, setDlg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState('');
  const o = d.data;

  if (!o) return d.error ? <Card className="p-10 text-center">{d.error} <Link to="/admin/publishing/orders" className="text-red-400 underline">Back to orders</Link></Card> : <p className="font-mono text-xs font-bold">LOADING…</p>;

  const a = o.access;
  const m = o.money;
  const paid = o.status === 'PAID';
  const done = () => { setDlg(null); d.reload(); };
  const resend = async () => {
    setBusy(true);
    try { const r = await A.orders.resend(id); setLink(r.link); r.emailSent ? toast.success('Link emailed and downloads reset') : toast.error('Downloads reset, but the email could not be sent. Copy the link below.'); setDlg(null); d.reload(); }
    catch (e) { toast.error(apiErrorMessage(e)); }
    setBusy(false);
  };
  const copy = async () => { try { await navigator.clipboard.writeText(link); toast.success('Link copied'); } catch { toast.error('Could not copy'); } };

  return (
    <>
      <Card className="flex flex-wrap items-center gap-3 p-3 text-[11px]">
        <Link to="/admin/publishing/orders" className="flex items-center gap-2 font-bold hover:text-red-400"><FiArrowLeft /> Back to orders</Link>
        <span className="text-white/40">/</span><b className="rounded bg-neutral-900 px-2 py-1 font-mono">{o.reference}</b>
      </Card>

      <Card className="space-y-3 border-l-4 border-l-red-600 p-6">
        <div className="flex flex-wrap items-center gap-2"><Tag map={ORDER_STATUS} value={o.status} />{(paid || a.revoked) && <Tag map={LINKS} value={a.link} />}</div>
        <h1 className="text-2xl font-black md:text-4xl">{o.titleSnapshot}</h1>
        <p className="text-sm text-white/55">{o.buyer.name} · {o.buyer.email} · ordered {fmtDate(o.createdAt)}{o.paidAt && ` · paid ${fmtDate(o.paidAt)}`}</p>
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-8">
          <Card className="space-y-4 p-6">
            <h2 className="text-xl font-black">Money</h2>
            <div className="grid gap-2 md:grid-cols-2">
              <KV k="PRICE PAID" v={ngn(m.priceKobo, true)} />
              <KV k="COMMISSION RATE (FIXED AT SALE)" v={pct(m.commissionRate)} />
              <KV k="STONOVAH" v={ngn(m.commissionKobo, true)} />
              <KV k="SELLER’S SHARE" v={o.seller ? ngn(m.sellerShareKobo, true) : 'Imprint: none'} />
              <KV k="PAYSTACK REFERENCE" v={m.paystackReference} mono />
              <KV k="SELLER STATEMENT" v={m.payout ? `${m.payout.reference} (${PAYOUT_STATUS[m.payout.status]?.label ?? m.payout.status})` : o.seller && paid ? 'Not in a statement yet' : '—'} mono />
              {m.clawbackPayout && <KV k="REFUND DEDUCTED IN" v={`${m.clawbackPayout.reference}`} mono />}
            </div>
            {o.refund && <p className="rounded-lg bg-neutral-900 p-4 text-xs text-white/70"><b>Refunded {fmtDate(o.refund.at)}</b> by {o.refund.by}. Reference <span className="font-mono">{o.refund.reference}</span>.{o.refund.note && ` ${o.refund.note}`}</p>}
          </Card>

          <Card className="space-y-4 p-6">
            <h2 className="text-xl font-black">Download access</h2>
            <div className="grid gap-2 md:grid-cols-2">
              <KV k="LINK STATE" v={LINKS[a.link]?.label ?? a.link} />
              <KV k="DOWNLOADS USED" v={`${a.downloadsUsed} of ${a.maxDownloads}`} />
              <KV k="VALID UNTIL" v={a.expiresAt ? `${fmtDate(a.expiresAt)}${a.expired ? ' (expired)' : ''}` : '—'} />
              <KV k="LAST EMAILED" v={a.emailedAt ? fmtDate(a.emailedAt) : 'Not emailed'} />
              {a.revokedAt && <KV k="REVOKED" v={fmtDate(a.revokedAt)} />}
            </div>
            {o.downloads.length > 0 && (
              <div className="overflow-x-auto"><table className="w-full min-w-[460px] text-left text-xs"><thead><tr className={`${mono} text-[9px] text-white/40`}><th className="py-2">When</th><th>Format</th><th>IP</th><th>Device</th></tr></thead>
                <tbody>{o.downloads.map((x) => <tr key={x.id} className="border-t border-white/5"><td className="py-2 text-white/60">{fmtDate(x.createdAt)}</td><td>{x.format}</td><td className="font-mono text-white/50">{x.ip ?? '—'}</td><td className="max-w-56 truncate text-white/45">{x.userAgent ?? '—'}</td></tr>)}</tbody></table></div>
            )}
          </Card>

          <Card className="space-y-2 p-6"><h2 className="text-xl font-black">Activity</h2><div className="max-h-96 space-y-2 overflow-y-auto">{o.activity.map((x) => <div key={x.id} className="border-l-2 border-red-600 bg-neutral-900 px-3 py-2"><div className="flex justify-between gap-2 text-[10px]"><b className="break-all">{x.actor}</b><span className="shrink-0 text-white/40">{ago(x.createdAt)}</span></div><p className="mt-1 text-xs text-white/70">{x.message}</p></div>)}</div></Card>
        </div>

        <div className="space-y-6 xl:col-span-4">
          <Card className="space-y-3 p-5">
            <span className={`${mono} text-white/45`}>Actions</span>
            <Btn variant="soft" className="w-full" disabled={!can.write || !paid || a.revoked || busy} onClick={() => setDlg('resend')}>Renew and resend the link</Btn>
            <Btn variant="soft" className="w-full" disabled={!can.write || a.revoked || !['PAID', 'REFUNDED'].includes(o.status)} onClick={() => setDlg('revoke')}>Turn off downloads</Btn>
            <Btn variant="soft" className="w-full" disabled={!can.finance || !paid} onClick={() => setDlg('refund')}>Record a refund</Btn>
            {!can.finance && <p className="text-[10px] text-white/35">Recording a refund needs finance access.</p>}
            {a.revoked && <p className="text-[11px] text-white/40">Downloads are off for this order. It cannot be turned back on or resent.</p>}
            {link && <div className="space-y-2 rounded-lg bg-neutral-900 p-3"><p className="text-[10px] text-white/45">Buyer’s link (shown now only):</p><p className="break-all font-mono text-[11px]">{link}</p><Btn variant="soft" onClick={copy}><FiCopy /> Copy link</Btn></div>}
          </Card>
          <Card className="space-y-2 p-5 text-xs">
            <span className={`${mono} text-white/45`}>Book and seller</span>
            {o.book && <Link to={`/admin/publishing/catalogue/${o.book.id}`} className="block font-bold hover:text-red-400">{o.book.title}</Link>}
            {o.seller ? <Link to={`/admin/publishing/sellers/${o.seller.id}`} className="block text-white/65 hover:text-white">Seller: {o.seller.name}</Link> : <Pill tone="red">Stonovah imprint</Pill>}
          </Card>
        </div>
      </div>

      <ErrorLine>{d.error}</ErrorLine>
      {dlg === 'resend' && <NoteModal title="Renew and resend this link?" confirmLabel="Renew and resend" onClose={() => setDlg(null)} onConfirm={resend}><p>The download window restarts, the used-download count goes back to zero, and the same link is emailed to {o.buyer.email}.</p></NoteModal>}
      {dlg === 'revoke' && <NoteModal title="Turn off downloads?" label="Reason" min={3} max={500} confirmLabel="Turn off" onClose={() => setDlg(null)} onConfirm={async (n) => { try { await A.orders.revoke(id, n); toast.success('Downloads turned off'); done(); } catch (e) { toast.error(apiErrorMessage(e)); } }}><p>The buyer’s link stops working straight away. The order stays paid, and there is no refund.</p></NoteModal>}
      {dlg === 'refund' && <RefundModal o={o} onClose={() => setDlg(null)} onDone={done} />}
    </>
  );
}