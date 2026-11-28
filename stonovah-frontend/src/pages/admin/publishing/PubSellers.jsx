import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiDownload, FiSearch } from 'react-icons/fi';
import { Card, Btn, PageHeader, Modal } from '../ui';
import { Pagination, inputCls, Select, FormField } from '../ui2';
import { useLoad, ErrorLine } from '../adminBits';
import { fmtDate, useDebounced } from '../adminLive';
import { apiErrorMessage } from '../../../api/apiClient';
import { downloadBlob } from '../../../api/pubHttp';
import { adminPublishingApi as A } from '../../../api/adminPublishing';
import { usePubAccess } from './usePubAccess';
import { mono, ngn, pct, SELLER_STATUS, KYC_STATUS } from './pubAdmin';
import { Tag, Stat } from './pubAdminBits';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function Invite({ onClose, onDone }) {
  const [email, setEmail] = useState('');
  const [pen, setPen] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      const r = await A.sellers.invite({ email: email.trim(), ...(pen.trim() ? { penName: pen.trim() } : {}) });
      r.emailSent ? toast.success('Invitation sent') : toast.error('Account created, but the email could not be sent. Ask them to use “Forgot password”.');
      onDone();
    } catch (e) { toast.error(apiErrorMessage(e)); setBusy(false); }
  };
  return (
    <Modal open onClose={() => !busy && onClose()} width="max-w-lg">
      <div className="space-y-4 p-6">
        <div className="pr-10"><h2 className="text-xl font-black">Invite a seller</h2><p className="mt-1 text-[11px] text-white/45">Creates their account and emails a link to set a password. The link works for 7 days. They accept the seller agreement when they first sign in.</p></div>
        <FormField label="Email" required><input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} /></FormField>
        <FormField label="Pen name (optional)"><input className={inputCls} maxLength={120} value={pen} onChange={(e) => setPen(e.target.value)} /></FormField>
        <div className="flex gap-2"><Btn variant="soft" disabled={busy} onClick={onClose}>Cancel</Btn><Btn disabled={busy || !EMAIL.test(email.trim())} onClick={go}>{busy ? 'Sending…' : 'Send invitation'}</Btn></div>
      </div>
    </Modal>
  );
}

export default function PubSellers() {
  const navigate = useNavigate();
  const { can } = usePubAccess();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [kyc, setKyc] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const search = useDebounced(q.trim());
  const filters = { search, status, kyc, sort };
  const list = useLoad(() => A.sellers.list({ ...filters, page, limit: 15 }), [search, status, kyc, sort, page]);
  const rows = list.data?.data ?? [];
  const meta = list.data?.meta ?? { total: 0, pages: 1 };
  const counts = list.data?.counts ?? {};
  const s = list.data?.stats;
  const reset = () => setPage(1);
  const exportCsv = async () => { setBusy(true); try { await downloadBlob(A.sellers.exportCsv(filters), 'publishing-sellers.csv'); } catch (e) { toast.error(apiErrorMessage(e)); } setBusy(false); };

  return (
    <>
      <PageHeader eyebrow="AUTHORS" title="Sellers" desc="Authors who sell books in the store: who they are, whether they are verified, and what they earn.">
        <Btn variant="soft" disabled={busy} onClick={exportCsv}><FiDownload /> {busy ? 'Preparing…' : 'Export CSV'}</Btn>
        {can.write && <Btn onClick={() => setOpen(true)}>Invite a seller</Btn>}
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Sellers" value={counts.total ?? 0} sub={`${counts.active ?? 0} active · ${counts.pending ?? 0} pending · ${counts.suspended ?? 0} suspended`} />
        <Stat label="Live titles" value={s?.liveTitles ?? 0} />
        <Stat label="Copies sold" value={(s?.copiesSold ?? 0).toLocaleString('en-NG')} />
        <Stat label="Paid out to sellers" value={ngn(s?.disbursedKobo ?? 0, true)} sub="Recorded bank transfers" />
      </div>

      <Card className="flex flex-col gap-3 p-3 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="relative min-w-52 flex-1"><FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" /><input value={q} onChange={(e) => { setQ(e.target.value); reset(); }} placeholder="Search name, pen name, email…" className={`${inputCls} pl-9`} /></div>
        <Select className="lg:w-44" value={status} onChange={(v) => { setStatus(v); reset(); }} options={[{ value: '', label: 'Any status' }, ...Object.entries(SELLER_STATUS).map(([value, v]) => ({ value, label: v.label }))]} />
        <Select className="lg:w-48" value={kyc} onChange={(v) => { setKyc(v); reset(); }} options={[{ value: '', label: 'Any ID check' }, ...Object.entries(KYC_STATUS).map(([value, v]) => ({ value, label: v.label }))]} />
        <Select className="lg:w-40" value={sort} onChange={(v) => { setSort(v); reset(); }} options={[{ value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' }]} />
      </Card>
      <ErrorLine>{list.error}</ErrorLine>

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-left text-xs">
          <thead><tr className={`${mono} border-b border-white/10 text-[9px] text-white/40`}>{['Seller', 'Status', 'ID check', 'Rate', 'Titles', 'Sold', 'Earned', 'Joined'].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} onClick={() => navigate(`/admin/publishing/sellers/${r.id}`)} className="cursor-pointer border-b border-white/5 hover:bg-white/[0.04]">
                <td className="p-3"><b className="block">{r.name ?? 'Unnamed'}</b><span className="text-white/50">{r.email}</span></td>
                <td className="p-3"><Tag map={SELLER_STATUS} value={r.status} /></td>
                <td className="p-3"><Tag map={KYC_STATUS} value={r.kycStatus} /></td>
                <td className="p-3 text-white/65">{r.commissionRate == null ? 'Standard' : `${pct(r.commissionRate)} (own)`}</td>
                <td className="p-3">{r.titles.live} live / {r.titles.total}</td>
                <td className="p-3">{r.copiesSold}</td>
                <td className="p-3 font-bold">{ngn(r.earnedKobo, true)}</td>
                <td className="p-3 text-white/55">{fmtDate(r.createdAt, false)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.loading && !list.data && <p className="p-6 font-mono text-xs font-bold">LOADING…</p>}
        {list.data && !rows.length && <p className="p-10 text-center text-sm text-white/40">No sellers match these filters.</p>}
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-white/50"><span>Showing {rows.length} of {meta.total}</span>{meta.pages > 1 && <Pagination page={page} pages={meta.pages} onPage={setPage} />}</div>
      {open && <Invite onClose={() => setOpen(false)} onDone={() => { setOpen(false); list.reload(); }} />}
    </>
  );
}