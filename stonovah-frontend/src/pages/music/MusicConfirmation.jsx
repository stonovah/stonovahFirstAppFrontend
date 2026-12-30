import { Link, useParams } from 'react-router-dom';
import { FiCheckCircle } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { musicApi } from '../../api/music';
import { container, LinkButton, ErrorBox, Spinner } from '../talent/publicKit';
import { when } from './musicBits';

export default function MusicConfirmation() {
  const { token } = useParams();
  const q = useLoad(() => musicApi.confirmation(token), [token]);
  const r = q.data;

  return (
    <div className={`${container} py-16`}>
      {q.loading && <div className="flex items-center gap-2 text-white/50"><Spinner /> Loading your request…</div>}
      {q.error && <ErrorBox>{q.error}</ErrorBox>}
      {r && (
        <div className="mx-auto max-w-2xl">
          <div className="flex items-center gap-3 text-[#e10613]"><FiCheckCircle size={28} /><span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em]">Request received</span></div>
          <h1 className="mt-4 text-3xl font-black tracking-tight">Thanks, {r.name?.split(' ')[0] || 'we have your brief'}.</h1>
          <p className="mt-3 text-white/60">Your project request is in. Our music team will review it and reply by email. Keep this reference for follow-ups.</p>

          <div className="mt-8 rounded-xl border border-white/10 bg-[#141414] p-6">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">Reference</span>
              <span className="font-mono text-lg font-black text-[#e10613]">{r.reference}</span>
            </div>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4"><dt className="text-white/50">Status</dt><dd className="font-bold">{String(r.status || '').replaceAll('_', ' ')}</dd></div>
              {r.projectType && <div className="flex justify-between gap-4"><dt className="text-white/50">Project type</dt><dd className="text-right">{r.projectType}</dd></div>}
              {r.reviewDays != null && <div className="flex justify-between gap-4"><dt className="text-white/50">Review window</dt><dd className="text-right">{r.reviewDays === 0 ? 'Same day' : `${r.reviewDays} day${r.reviewDays === 1 ? '' : 's'}`}</dd></div>}
              <div className="flex justify-between gap-4"><dt className="text-white/50">Submitted</dt><dd className="text-right">{when(r.submittedAt)}</dd></div>
            </dl>
            {r.services?.length > 0 && (
              <div className="mt-5 border-t border-white/10 pt-4">
                <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">Services</p>
                <ul className="mt-2 space-y-2">
                  {r.services.map((s, i) => (
                    <li key={`${s.name}-${i}`}>
                      <p className="text-sm font-bold">{s.name}</p>
                      {s.options?.length > 0 && <p className="text-xs text-white/45">{s.options.join(', ')}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <LinkButton to="/music">Back to Music</LinkButton>
            <LinkButton to="/music/work" variant="ghost">Hear our work</LinkButton>
          </div>
          <p className="mt-6 text-xs text-white/40">Bookmark this page to check your request later: <Link to={`/music/confirmation/${token}`} className="text-[#e10613]">status link</Link>.</p>
        </div>
      )}
    </div>
  );
}
