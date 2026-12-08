import toast from 'react-hot-toast';
import { FiAward, FiDownload } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { academyApi } from '../../api/academy';
import { apiErrorMessage } from '../../api/apiClient';
import { downloadBlob } from '../../api/pubHttp';
import { container, ErrorBox, EmptyState, Spinner } from '../talent/publicKit';
import { asArray, when } from './academyBits';

export default function LearnerCertificates({ embedded = false }) {
  const q = useLoad(() => academyApi.learner.certificates(), []);
  const items = asArray(q.data);

  const download = (certificate) => {
    downloadBlob(academyApi.learner.certificatePdf(certificate.id), `stonovah-certificate-${certificate.serial}.pdf`).catch((error) => toast.error(apiErrorMessage(error)));
  };

  return (
    <div className={embedded ? '' : `${container} py-10`}>
      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e10613]">Achievements</p>
      <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">My certificates</h1>
      <p className="mt-2 text-sm text-white/50">Certificates are issued automatically when you complete a course.</p>

      {q.loading && <div className="mt-8 flex items-center gap-2 text-sm text-white/50"><Spinner /> Loading certificates...</div>}
      {q.error && <div className="mt-8"><ErrorBox>{q.error}</ErrorBox></div>}
      {!q.loading && !q.error && items.length === 0 && (
        <div className="mt-8">
          <EmptyState icon={FiAward} eyebrow="Certificates" title="No certificates yet" description="Complete a course to receive a downloadable certificate." />
        </div>
      )}

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((certificate) => (
          <article key={certificate.id} className="relative overflow-hidden rounded-2xl border border-[#D9A006]/30 bg-gradient-to-br from-[#1a1608] to-[#141414] p-6">
            <div className="flex items-start justify-between">
              <FiAward className="text-[#D9A006]" size={30} />
              <span className="font-mono text-[10px] uppercase tracking-wider text-white/30">{certificate.serial}</span>
            </div>
            <h2 className="mt-4 text-lg font-black leading-snug">{certificate.courseTitle}</h2>
            <p className="mt-1 text-xs text-white/50">Awarded to {certificate.recipientName}</p>
            <p className="mt-1 text-[11px] text-white/35">{when(certificate.issuedAt)}</p>
            <button type="button" onClick={() => download(certificate)} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D9A006] px-3 py-2.5 text-xs font-bold uppercase tracking-wider text-black hover:bg-[#c28f05]"><FiDownload /> Download PDF</button>
          </article>
        ))}
      </div>
    </div>
  );
}
