// Talent Management PUBLIC API. Base: /api/talent
// No login needed. Guest access uses capability tokens: application / hire / brief tokens go in the
// URL path; the shortlist OWNER token goes in the x-access-token header (never Authorization: Bearer).
import { api } from './apiClient';
import { clean } from './pubHttp';
import { buildTalentQuery } from '../utils/talentMoney';

const B = '/api/talent';
const d = (p) => p.then((r) => r.data?.data ?? null);
const whole = (p) => p.then((r) => r.data);
const enc = encodeURIComponent;
const ownerHdr = (token) => (token ? { headers: { 'x-access-token': token } } : {});

export const talentApi = {
  // ───── discovery ─────
  list: (filters) => whole(api.get(B, { params: buildTalentQuery(filters) })),
  featured: (filters) => whole(api.get(`${B}/featured`, { params: buildTalentQuery(filters) })),
  search: (q, p = {}) => whole(api.get(`${B}/search`, { params: clean({ q, ...p }) })),
  stats: () => d(api.get(`${B}/stats`)),
  categories: () => d(api.get(`${B}/categories`)),
  category: (slug) => d(api.get(`${B}/categories/${enc(slug)}`)),   // includes facets
  facets: (p) => d(api.get(`${B}/facets`, { params: clean(p) })),
  filters: () => d(api.get(`${B}/filters`)),                         // categories, facets, locations, languages, sorts
  profile: (slug) => d(api.get(`${B}/${enc(slug)}`)),
  settings: () => d(api.get(`${B}/settings`)),                       // works even when discovery is disabled
  ratesPolicy: () => d(api.get(`${B}/rates-policy`)),

  // ───── authenticated customer dashboard ─────
  customer: {
    overview: () => d(api.get(`${B}/customer/overview`)),
    shortlists: (params) => whole(api.get(`${B}/customer/shortlists`, { params: clean(params) })),
    hireRequests: (params) => whole(api.get(`${B}/customer/hire-requests`, { params: clean(params) })),
    bookings: (params) => whole(api.get(`${B}/customer/bookings`, { params: clean(params) })),
    invoices: (params) => whole(api.get(`${B}/customer/invoices`, { params: clean(params) })),
    activity: (params) => whole(api.get(`${B}/customer/activity`, { params: clean(params) })),
  },

  // ───── membership application ─────
  // fields: email, fullName, dateOfBirth, category, consent{applicant,guardian?,dataUse,terms}, + phone,state,data,materials,guardian{fullName,relationship,nin,affidavitUrl}
  // files: File[] -> field "documents" (max 10, 15 MiB each; pdf/png/jpeg/webp/doc/docx)
  applications: {
    saveDraft: (fields, files = []) => d(api.post(`${B}/applications/draft`, toApplicationForm(fields, files), { headers: { 'Content-Type': false } })),
    submit: (fields, files = []) => d(api.post(`${B}/applications`, toApplicationForm(fields, files), { headers: { 'Content-Type': false } })),
    addMaterials: (token, files) => d(api.post(`${B}/applications/${enc(token)}/materials`, toApplicationForm({}, files), { headers: { 'Content-Type': false } })),
    status: (token) => d(api.get(`${B}/applications/${enc(token)}/status`)),
    get: (token) => d(api.get(`${B}/applications/${enc(token)}`)),
    pdfUrl: (token) => `${B}/applications/${enc(token)}/pdf`,        // open via blobGet/downloadBlob
  },

  // ───── shortlist ─────
  shortlist: {
    estimate: (items) => d(api.post(`${B}/shortlist/estimate`, { items })),
    create: (body) => d(api.post(`${B}/shortlist`, body)),            // anonymous -> returns { token } once: persist it
    mine: (token, p) => whole(api.get(`${B}/shortlist/mine`, { params: clean(p), ...ownerHdr(token) })),
    get: (id, token) => d(api.get(`${B}/shortlist/${enc(id)}`, ownerHdr(token))),
    addItems: (id, items, token) => d(api.post(`${B}/shortlist/${enc(id)}/items`, { items }, ownerHdr(token))),
    removeItem: (id, talentId, token) => d(api.delete(`${B}/shortlist/${enc(id)}/items/${enc(talentId)}`, ownerHdr(token))),
    estimateSaved: (id, token) => d(api.get(`${B}/shortlist/${enc(id)}/estimate`, ownerHdr(token))),
    shareInfo: (id, token) => d(api.get(`${B}/shortlist/${enc(id)}/share`, ownerHdr(token))),
    share: (id, email, token) => d(api.post(`${B}/shortlist/${enc(id)}/share`, email ? { email } : {}, ownerHdr(token))), // token returned once
    revokeOwnerToken: (id, token) => d(api.post(`${B}/shortlist/${enc(id)}/revoke-token`, {}, ownerHdr(token))),
    pdfPath: (id) => `${B}/shortlist/${enc(id)}/pdf`,                // owner PDF: blobGet with owner header
    shared: (shareToken) => d(api.get(`${B}/shortlist/share/${enc(shareToken)}`)),
    sharedPdfPath: (shareToken) => `${B}/shortlist/share/${enc(shareToken)}/pdf`,
    revokeShare: (shareToken, token) => d(api.post(`${B}/shortlist/share/${enc(shareToken)}/revoke`, {}, ownerHdr(token))),
  },

  // ───── hire requests ─────
  hire: {
    create: (body) => d(api.post(`${B}/hire-requests`, body)),        // -> { ref, token, estimate, slaDueAt }
    get: (token) => d(api.get(`${B}/hire-requests/${enc(token)}`)),
    pdfPath: (token) => `${B}/hire-requests/${enc(token)}/pdf`,
  },

  // ───── custom briefs ─────
  briefs: {
    create: (body) => d(api.post(`${B}/custom-briefs`, body)),        // -> { ref, token }
    get: (token) => d(api.get(`${B}/custom-briefs/${enc(token)}`)),
  },
};

// Multipart: scalars as strings, objects/arrays as JSON text, files under "documents".
function toApplicationForm(fields = {}, files = []) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined || v === null || v === '') continue;
    fd.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
  }
  for (const f of [].concat(files || [])) if (f) fd.append('documents', f);
  return fd;
}