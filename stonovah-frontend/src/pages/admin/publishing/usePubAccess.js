import { useEffect, useState } from 'react';
import { adminPublishingApi } from '../../../api/adminPublishing';

let cache = null; // one request per session

// can.write: requests, quotes, projects, catalogue, sellers, content, samples
// can.finance: project payments, refunds, payouts, commission
// can.lead: settings, terms, email templates, staff roles
export function usePubAccess() {
  const [me, setMe] = useState(cache);
  useEffect(() => {
    if (cache) return;
    adminPublishingApi.me().then((m) => { cache = m; setMe(m); }).catch(() => setMe({ active: false, permissions: [], role: null }));
  }, []);
  const has = (p) => !!me?.permissions?.includes(p);
  return {
    me, loaded: !!me,
    can: { read: has('publishing.read'), write: has('publishing.write'), finance: has('publishing.finance'), lead: !!me?.active && me?.role === 'LEAD' },
  };
}