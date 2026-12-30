// /talent/shortlist/share/:token — the page behind the link a producer shares or emails
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiUsers } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { talentApi } from '../../api/talent';
import { apiErrorMessage } from '../../api/apiClient';
import { formatKobo, displayDayRate } from '../../utils/talentMoney';
import { container, btnGhost, LinkButton, ErrorBox, EmptyState, downloadFile, when } from './publicKit';

export default function TalentSharedShortlist() {
  const { token } = useParams();
  const q = useLoad(() => talentApi.shortlist.shared(token), [token]);
  const s = q.data;

  if (q.error) return <div className={`${container} py-14`}><ErrorBox>This shortlist link is invalid, expired or was revoked by its owner.</ErrorBox></div>;
  if (!s) return <div className={`${container} py-14 text-white/45`}>Loading…</div>;

  const pdf = () => downloadFile(talentApi.shortlist.sharedPdfPath(token), 'shortlist.pdf').catch((e) => toast.error(apiErrorMessage(e)));

  return (
    <div className={`${container} py-12`}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{s.name || 'Shared shortlist'}</h1>
          {s.share?.expiresAt && <p className="mt-2 text-sm text-white/45">This link is available until {when(s.share.expiresAt)}.</p>}
        </div>
        <button type="button" className={btnGhost} onClick={pdf}>Download PDF</button>
      </header>

      {(s.items || []).length === 0 && (
        <div className="mt-8"><EmptyState icon={FiUsers} eyebrow="Shared shortlist" title="This shortlist has no talent"
          description="The link is valid, but no talent has been added yet. Browse the roster and build your own shortlist in the meantime.">
          <LinkButton to="/talent/browse">Browse the roster</LinkButton>
        </EmptyState></div>
      )}

      <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {(s.items || []).map((i) => {
          const t = i.talent;
          const photo = t?.media?.find((m) => m.kind === 'PHOTO');
          return (
            <li key={i.talentId} className="overflow-hidden rounded-xl border border-white/10 bg-[#141414]">
              <div className="aspect-[4/3] bg-black">{photo && <img src={photo.url} alt={t.stageName || t.name} className="h-full w-full object-cover" loading="lazy" />}</div>
              <div className="space-y-1 p-4">
                <Link to={`/talent/profile/${t?.slug}`} className="text-lg font-black hover:text-[#e10613]">{t?.stageName || t?.name}</Link>
                <p className="text-xs text-white/45">{t?.category}{i.role ? ` • ${i.role}` : ''}</p>
                <p className="text-sm text-white/70">{t ? displayDayRate(t) : '—'} • {i.days} day(s)</p>
                {i.totalKobo && <p className="text-sm font-bold">{formatKobo(i.totalKobo)}</p>}
                {i.notes && <p className="pt-1 text-xs text-white/45">{i.notes}</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}