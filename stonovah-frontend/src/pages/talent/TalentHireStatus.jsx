// /talent/hire/:token — the private page behind the emailed link
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiCalendar, FiFileText, FiUsers } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { talentApi } from '../../api/talent';
import { apiErrorMessage } from '../../api/apiClient';
import { formatKobo } from '../../utils/talentMoney';
import { container, btnGhost, ErrorBox, Notice, EmptyState, downloadFile, pretty, when } from './publicKit';

export default function TalentHireStatus() {
  const { token } = useParams();
  const q = useLoad(() => talentApi.hire.get(token), [token]);
  const h = q.data;

  if (q.error) return <div className={`${container} py-14`}><ErrorBox>This link is invalid or has expired. Contact our desk if you need a new one.</ErrorBox></div>;
  if (!h) return <div className={`${container} py-14 text-white/45`}>Loading…</div>;

  const pdf = () => downloadFile(talentApi.hire.pdfPath(token), `hire-${h.ref}.pdf`).catch((e) => toast.error(apiErrorMessage(e)));
  const c = h.totals?.currency || 'NGN';

  return (
    <div className={`${container} max-w-3xl space-y-8 py-12`}>
      <header>
        <p className="text-sm text-white/45">Reference {h.ref}</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">We’ve received your booking request</h1>
        <p className="mt-3 text-white/60">
          Status: <strong className="text-white">{pretty(h.status)}</strong>
          {h.slaDueAt && <> • we’ll respond by {when(h.slaDueAt)}</>}
        </p>
      </header>

      <section className="space-y-3 rounded-xl border border-white/10 bg-[#141414] p-5">
        <h2 className="text-lg font-black">{h.title || 'Your request'}</h2>
        {(h.dates || []).length > 0
          ? <ul className="space-y-1 text-sm text-white/65">
            {h.dates.map((d, i) => <li key={i}>{d.label ? `${d.label}: ` : ''}{when(d.startsAt)} – {when(d.endsAt)}</li>)}
          </ul>
          : <div className="mt-3"><EmptyState compact icon={FiCalendar} eyebrow="Schedule" title="No dates are listed" description="The booking team will add the confirmed shoot dates here." /></div>}
      </section>

      <section className="rounded-xl border border-white/10 bg-[#141414] p-5">
        <h2 className="text-lg font-black">Talent</h2>
        {(h.items || []).length > 0
          ? <>
            <ul className="mt-3 divide-y divide-white/10 text-sm">
              {h.items.map((i) => (
                <li key={i.talentId} className="flex justify-between gap-3 py-2">
                  <span>{i.role || 'Booking'} <span className="text-white/45">• {i.days} day(s), {i.sessions} session(s)</span></span>
                  <span>{formatKobo(i.totalKobo, { currency: c })}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex justify-between border-t border-white/10 pt-3 text-base font-black"><span>Estimated total</span><span>{formatKobo(h.totals?.totalKobo, { currency: c })}</span></p>
          </>
          : <div className="mt-3"><EmptyState compact icon={FiUsers} eyebrow="Talent" title="No talent is listed yet" description="Confirmed talent will appear here when the desk finishes this request." /></div>}
      </section>

      <section className="rounded-xl border border-white/10 bg-[#141414] p-5">
        <h2 className="text-lg font-black">Invoices</h2>
        {(h.invoices || []).length > 0
          ? <ul className="mt-3 space-y-2 text-sm">
            {h.invoices.map((v) => <li key={v.id || v.number} className="flex justify-between"><span>{v.number}</span><span>{pretty(v.status)} • {formatKobo(v.totalKobo, { currency: c })}</span></li>)}
          </ul>
          : <div className="mt-3"><EmptyState compact icon={FiFileText} eyebrow="Invoices" title="No invoices yet" description="An invoice will appear here after the booking is confirmed." /></div>}
      </section>

      <Notice>Keep this link private. Anyone with it can view this request.</Notice>
      <button type="button" className={btnGhost} onClick={pdf}>Download summary (PDF)</button>
    </div>
  );
}