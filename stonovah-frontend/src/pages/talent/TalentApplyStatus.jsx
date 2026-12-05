// /talent/apply/:token — applicant confirmation + status. Also lets them add more documents.
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiFileText } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { talentApi } from '../../api/talent';
import { apiErrorMessage } from '../../api/apiClient';
import { validateFiles } from '../../utils/talentForms';
import { container, btnGhost, ErrorBox, Notice, EmptyState, downloadFile, pretty, when } from './publicKit';

export default function TalentApplyStatus() {
  const { token } = useParams();
  const q = useLoad(() => talentApi.applications.get(token), [token]);
  const [busyAction, setBusyAction] = useState('');
  const busy = !!busyAction;
  const a = q.data;

  if (q.error) return <div className={`${container} py-14`}><ErrorBox>This link is invalid or has expired. Contact our desk if you need a new one.</ErrorBox></div>;
  if (!a) return <div className={`${container} py-14 text-white/45`}>Loading…</div>;

  const upload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    const problem = validateFiles(files);
    if (problem) { toast.error(problem); return; }
    setBusyAction('upload');
    try { await talentApi.applications.addMaterials(token, files); toast.success('Documents added'); q.reload(); }
    catch (err) { toast.error(apiErrorMessage(err)); } finally { setBusyAction(''); }
  };
  const pdf = () => downloadFile(talentApi.applications.pdfUrl(token), `stonovah-${a.ref}.pdf`).catch((e) => toast.error(apiErrorMessage(e)));
  const draft = a.status === 'DRAFT';

  return (
    <div className={`${container} max-w-3xl space-y-8 py-12`}>
      <header>
        <p className="text-sm text-white/45">Reference {a.ref}</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">{draft ? 'Your draft is saved' : 'Thank you. We’ll review your application'}</h1>
        <p className="mt-3 text-white/60">
          Status: <strong className="text-white">{pretty(a.status)}</strong>
          {a.submittedAt && <> • submitted {when(a.submittedAt)}</>}
        </p>
        {draft && <p className="mt-2 text-sm text-amber-300">Your draft has not been submitted yet. Start a new application to submit.</p>}
      </header>

      <section className="rounded-xl border border-white/10 bg-[#141414] p-5">
        <h2 className="text-lg font-black">{a.fullName}</h2>
        <p className="text-sm text-white/55">{[a.category, a.state].filter(Boolean).join(' • ')}</p>
      </section>

      {a.compliance?.checks?.length > 0 && (
        <section className="rounded-xl border border-white/10 bg-[#141414] p-5">
          <h2 className="text-lg font-black">Checklist</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {a.compliance.checks.filter((c) => c.required).map((c) => (
              <li key={c.key} className="flex justify-between gap-3">
                <span className="text-white/70">{c.label}</span>
                <span className={c.ok ? 'text-emerald-400' : 'text-amber-300'}>{c.ok ? 'Complete' : 'Needed'}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-xl border border-white/10 bg-[#141414] p-5">
        <h2 className="text-lg font-black">Documents ({a.documents?.length || 0})</h2>
        {(a.documents || []).length > 0
          ? <ul className="mt-3 space-y-1 text-sm text-white/65">
            {a.documents.map((d) => <li key={d.id}>{pretty(d.kind)} • {Math.max(1, Math.round(d.sizeBytes / 1024))} KB</li>)}
          </ul>
          : <div className="mt-3"><EmptyState compact icon={FiFileText} eyebrow="Documents" title="No documents attached yet"
            description="Add a headshot, CV, or portfolio files any time from this private page." /></div>}
        <label className="mt-4 inline-block">
          <span className={`${btnGhost} cursor-pointer ${busy ? 'opacity-50' : ''}`}>{busy ? 'Uploading…' : 'Add more documents'}</span>
          <input type="file" multiple hidden disabled={busy} accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx" onChange={upload} />
        </label>
      </section>

      <Notice>Keep this link private. You can come back to it to check your status{a.contact?.email ? ` or write to ${a.contact.email}` : ''}.</Notice>
      <button type="button" className={btnGhost} onClick={pdf}>Download confirmation (PDF)</button>
    </div>
  );
}