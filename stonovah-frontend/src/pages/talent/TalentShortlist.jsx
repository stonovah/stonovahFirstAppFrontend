import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiBookmark } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { talentApi } from '../../api/talent';
import { apiErrorMessage } from '../../api/apiClient';
import { formatKobo } from '../../utils/talentMoney';
import { container, inputCls, btnPrimary, btnGhost, ErrorBox, Notice, EmptyState, Spinner } from './publicKit';

export default function TalentShortlist() {
  const sl = useOutletContext();
  const items = sl.data?.items || [];
  // Re-fetch totals whenever the items change (server computes everything).
  const est = useLoad(
    () => (sl.ref && items.length ? talentApi.shortlist.estimateSaved(sl.ref.id, sl.ref.token) : Promise.resolve(null)),
    [sl.ref?.id, JSON.stringify(items.map((i) => [i.talentId, i.days, i.sessions]))]
  );
  const [email, setEmail] = useState('');
  const [shareUrl, setShareUrl] = useState('');
  const [sharing, setSharing] = useState(false);

  const act = async (fn, ok) => {
    try { await fn(); if (ok) toast.success(ok); } catch (e) { toast.error(apiErrorMessage(e)); }
  };
  const line = (id) => est.data?.lines?.find((l) => l.talentId === id);

  const share = () => {
    setSharing(true);
    act(async () => {
      const r = await talentApi.shortlist.share(sl.ref.id, email.trim() || undefined, sl.ref.token);
      setShareUrl(r.url);
      try { await navigator.clipboard.writeText(r.url); } catch { /* clipboard blocked: link is shown below */ }
    }, 'Share link created').finally(() => setSharing(false));
  };

  if (!sl.ref || items.length === 0) {
    return (
      <div className={`${container} py-16`}>
        <EmptyState icon={FiBookmark} eyebrow="Saved talent" title="Your shortlist is empty"
          description="Add talent as you browse. We’ll total the cost for you and you can send one booking request for everyone.">
          <Link to="/talent/browse" className={btnPrimary}>Explore talent</Link>
        </EmptyState>
      </div>
    );
  }

  const e = est.data;
  return (
    <div className={`${container} py-10`}>
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Your shortlist</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_20rem]">
        <ul className="space-y-4">
          {items.map((i) => {
            const t = i.talent;
            const photo = t?.media?.find((m) => m.kind === 'PHOTO');
            const l = line(i.talentId);
            return (
              <li key={i.talentId} className="flex gap-4 rounded-xl border border-white/10 bg-[#141414] p-4">
                <div className="h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-black">
                  {photo && <img src={photo.url} alt="" className="h-full w-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <Link to={`/talent/profile/${t?.slug}`} className="text-lg font-black hover:text-[#e10613]">{t?.stageName || t?.name}</Link>
                  <p className="text-xs text-white/45">{t?.category}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                    <label className="flex items-center gap-2 text-white/55">Days
                      <input type="number" min="1" max="60" className={`${inputCls} w-20`} value={i.days} disabled={sl.isBusy?.(i.talentId)}
                        onChange={(ev) => act(() => sl.update(i, { days: Math.max(1, Number(ev.target.value) || 1) }))} aria-busy={sl.isBusy?.(i.talentId) || undefined} />
                    </label>
                    <button type="button" className="text-xs text-red-400 hover:underline cursor-pointer disabled:cursor-not-allowed" disabled={sl.isBusy?.(i.talentId) || sl.busy}
                      onClick={() => act(() => sl.remove(i.talentId), 'Removed')}>Remove</button>
                  </div>
                </div>
                <p className="shrink-0 text-right text-sm font-bold">{l ? formatKobo(l.baseKobo) : '—'}</p>
              </li>
            );
          })}
        </ul>

        <aside className="h-fit space-y-4 rounded-xl border border-white/10 bg-[#141414] p-5">
          <h2 className="text-lg font-black">Estimate</h2>
          {est.error && <ErrorBox>{est.error}</ErrorBox>}
          {e && (
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-white/50">Subtotal</dt><dd>{formatKobo(e.subtotalKobo, { currency: e.currency })}</dd></div>
              {e.commissionKobo !== null && e.commissionKobo !== undefined && (
                <div className="flex justify-between"><dt className="text-white/50">Agency commission</dt><dd>{formatKobo(e.commissionKobo, { currency: e.currency })}</dd></div>
              )}
              <div className="flex justify-between"><dt className="text-white/50">Fees</dt><dd>{formatKobo(e.feesKobo, { currency: e.currency })}</dd></div>
              <div className="flex justify-between border-t border-white/10 pt-3 text-base font-black"><dt>Total</dt><dd>{formatKobo(e.totalKobo, { currency: e.currency })}</dd></div>
            </dl>
          )}
          {e?.disclaimer && <p className="text-xs leading-relaxed text-white/40">{e.disclaimer}</p>}

          <Link to="/talent/hire?shortlist=1" className={`${btnPrimary} w-full`}>Request booking</Link>

          <div className="space-y-2 border-t border-white/10 pt-4">
            <label className="block text-xs text-white/50">Share with a co-producer (optional email)
              <input type="email" className={`${inputCls} mt-1`} value={email} onChange={(ev) => setEmail(ev.target.value)} placeholder="name@studio.com" />
            </label>
            <button type="button" className={`${btnGhost} w-full`} disabled={sharing} aria-busy={sharing || undefined} onClick={share}>
              {sharing ? <><Spinner /> Creating…</> : 'Create share link'}
            </button>
            {shareUrl && <Notice>Link copied: <span className="break-all text-white/80">{shareUrl}</span></Notice>}
          </div>
        </aside>
      </div>
    </div>
  );
}