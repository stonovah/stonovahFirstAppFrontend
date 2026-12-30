import { Link, useParams } from 'react-router-dom';
import { FiCalendar, FiCheckCircle } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { distributionApi } from '../../api/distribution';
import { container, LinkButton, ErrorBox, Spinner } from '../talent/publicKit';
import { fmtDay, fmtTime } from './distributionBits';

export default function DistributionConfirmation() {
  const { reference } = useParams();
  const q = useLoad(() => distributionApi.confirmation(reference), [reference]);
  const result = q.data;

  return (
    <div className={`${container} max-w-3xl py-16`}>
      {q.loading && <div className="flex items-center gap-2 text-white/50"><Spinner /> Loading your submission...</div>}
      {q.error && <ErrorBox>{q.error}</ErrorBox>}
      {result && (
        <div>
          <div className="flex items-center gap-3 text-[#e10613]"><FiCheckCircle size={28} /><span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em]">Submission received</span></div>
          <h1 className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">Thank you. We have it.</h1>
          <p className="mt-3 max-w-2xl text-white/60">Our team will review the submission and contact you by email with the next step. Keep this reference for follow-ups.</p>

          <div className="mt-8 rounded-xl border border-white/10 bg-[#141414] p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">Reference</span>
              <span className="font-mono text-lg font-black text-[#e10613]">{result.reference}</span>
            </div>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-white/50">Title</dt><dd className="text-right font-bold">{result.title}</dd></div>
              {result.reviewDays != null && <div className="flex justify-between gap-4"><dt className="text-white/50">Review window</dt><dd className="text-right">{result.reviewDays === 0 ? 'Same day' : `${result.reviewDays} working day${result.reviewDays === 1 ? '' : 's'}`}</dd></div>}
              {result.meeting && (
                <div className="flex justify-between gap-4">
                  <dt className="flex items-center gap-1 text-white/50"><FiCalendar /> Meeting</dt>
                  <dd className="text-right">{fmtDay(result.meeting.slotStart.slice(0, 10))}, {fmtTime(result.meeting.slotStart)} - {fmtTime(result.meeting.slotEnd)}</dd>
                </div>
              )}
            </dl>
            {!result.meeting && <p className="mt-4 rounded-lg border border-white/10 bg-black/30 p-3 text-xs text-white/50">No meeting was booked. If the team needs one, they will arrange it with you by email.</p>}
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <LinkButton to="/distribution">Back to Distribution</LinkButton>
            <LinkButton to="/distribution/submit" variant="ghost">Submit another work</LinkButton>
          </div>
          <p className="mt-6 text-xs text-white/40">Bookmark this page to check your submission: <Link to={`/distribution/confirmation/${encodeURIComponent(result.reference)}`} className="text-[#e10613]">status link</Link>.</p>
        </div>
      )}
    </div>
  );
}
