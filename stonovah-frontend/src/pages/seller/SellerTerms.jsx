import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { publishingSellerApi } from '../../api/publishingSeller';
import { apiErrorMessage } from '../../api/apiClient';
import { usePubLoad, fmtDate } from '../admin/publishing/pubLive';
import { Btn, Card, Loading, ErrorLine } from '../admin/publishing/pubUi';
import { PageTitle } from './sellerBits';

export default function SellerTerms() {
  const { data: t, error, loading, reload } = usePubLoad(() => publishingSellerApi.terms(), []);
  const [busy, setBusy] = useState(false);
  const accept = async () => {
    setBusy(true);
    try { await publishingSellerApi.acceptTerms(t.version); toast.success('Agreement accepted'); reload(); }
    catch (e) { toast.error(apiErrorMessage(e)); reload(); }
    setBusy(false);
  };
  return (
    <>
      <PageTitle eyebrow="Account" title="Seller agreement" desc="The terms under which you sell on Stonovah." />
      <ErrorLine>{error}</ErrorLine>
      {!t && loading && <Loading />}
      {t && !t.version && <Card className="p-6 text-sm text-white/60">There is no seller agreement published yet.</Card>}
      {t?.version && (
        <Card className="space-y-5 p-6">
          <p className="text-xs text-white/45">Version {t.version}{t.publishedAt && ` · published ${fmtDate(t.publishedAt)}`}{t.accepted?.version && ` · you accepted version ${t.accepted.version} on ${fmtDate(t.accepted.at)}`}</p>
          <div className="max-h-[60vh] overflow-y-auto whitespace-pre-line rounded-lg bg-black/30 p-5 text-sm leading-7 text-white/75">{t.body}</div>
          {t.needsAcceptance
            ? <Btn onClick={accept} disabled={busy}>{busy ? 'Saving…' : `Accept version ${t.version}`}</Btn>
            : <p className="text-sm text-emerald-400">You have accepted the current agreement.</p>}
        </Card>
      )}
    </>
  );
}