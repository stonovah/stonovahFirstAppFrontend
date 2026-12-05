// Talent Management admin API. Base: /api/admin/talent-management
// Envelope: single resources -> { data }, lists -> { data, meta, pagination }.
// Uses the shared authenticated client (token in memory, refresh cookie).
import { api } from './apiClient';
import { clean, toForm, multipart, blobGet } from './pubHttp';

const B = '/api/admin/talent-management';
const d = (p) => p.then((r) => r.data?.data ?? null);   // single resource / action result
const whole = (p) => p.then((r) => r.data);              // lists: { data, meta, pagination }
const get = (u, params) => d(api.get(`${B}${u}`, { params: clean(params) }));
const list = (u, params) => whole(api.get(`${B}${u}`, { params: clean(params) }));
const post = (u, body) => d(api.post(`${B}${u}`, body ?? {}));
const patch = (u, body) => d(api.patch(`${B}${u}`, body));
const put = (u, body) => d(api.put(`${B}${u}`, body));
const del = (u) => d(api.delete(`${B}${u}`));
const enc = encodeURIComponent;

// PDFs: pass the result to downloadBlob(...) from pubHttp
const pdf = (u) => blobGet(`${B}${u}`);

export const adminTalentApi = {
  overview: () => get('/overview'),

  // ───── audit + settings history ─────
  audit: (p) => list('/audit', p),                 // page, limit, action, entityType, actorId, from, to
  settingsChanges: (p) => list('/settings-changes', p),

  // ───── settings (sections: general, discovery, compliance, monetization, estimates, workflow, dispatch, scheduling, emailTemplates) ─────
  settings: {
    get: () => get('/settings'),
    saveAll: (body) => put('/settings', body),     // only supplied sections change; each section must be complete
    reset: () => post('/settings/reset'),
    section: (name) => get(`/settings/${enc(name)}`),
    saveSection: (name, body) => put(`/settings/${enc(name)}`, body),
  },

  // ───── email templates ─────
  emailTemplates: {
    list: () => get('/email-templates'),
    save: (templates) => put('/email-templates', { templates }),  // { KEY: { subject, text } }
  },

  // ───── rates policy ─────
  rates: {
    policy: () => get('/rates-policy'),
    savePolicy: (body) => put('/rates-policy', body),             // { globalVisibility: 'SHOW'|'HIDE', commissionNote?, defaultCurrency? }
    stage: (payload) => post('/rates/staging', { payload }),
    staged: (p) => list('/rates/staged', p),                       // page, limit, status
    resolve: (id, action = 'APPLY') => post(`/rates/staged/${enc(id)}/resolve`, { action }), // APPLY | DISCARD | REJECT
    overrides: (p) => list('/rates/overrides', p),                 // page, limit, q, mode
    setOverride: (talentId, mode) => put(`/rates/overrides/${enc(talentId)}`, { mode }), // FOLLOW_DEFAULT | FORCE_SHOW | FORCE_HIDE
    removeOverride: (talentId) => del(`/rates/overrides/${enc(talentId)}`),
  },

  // ───── categories + facets ─────
  categories: {
    list: (p) => list('/categories', p),
    get: (id) => get(`/categories/${enc(id)}`),
    create: (body) => post('/categories', body),
    update: (id, body) => patch(`/categories/${enc(id)}`, body),
    remove: (id) => del(`/categories/${enc(id)}`),
    publish: (id) => post(`/categories/${enc(id)}/publish`),
  },
  facets: {
    list: (p) => list('/facets', p),                                // page, limit, categoryId, active
    create: (body) => post('/facets', body),                        // categoryId, key, label, options required
    update: (id, body) => patch(`/facets/${enc(id)}`, body),        // categoryId cannot change
    remove: (id) => del(`/facets/${enc(id)}`),
  },

  // ───── talent roster ─────
  talent: {
    list: (p) => list('/talent', p),
    get: (id) => get(`/talent/${enc(id)}`),
    create: (body) => post('/talent', body),
    update: (id, body) => patch(`/talent/${enc(id)}`, body),
    remove: (id) => del(`/talent/${enc(id)}`),
    publish: (id) => post(`/talent/${enc(id)}/publish`),
    archive: (id) => post(`/talent/${enc(id)}/archive`),
    feature: (id, featured = true) => post(`/talent/${enc(id)}/feature`, { featured }),
    hide: (id, hidden = true) => post(`/talent/${enc(id)}/hide`, { hidden }),

    media: {
      list: (id) => get(`/talent/${enc(id)}/media`),
      // files: File[] (max 10, 15 MiB each). fields: { kind, title, isPrivate, sortOrder }
      upload: (id, files, fields = {}) =>
        d(api.post(`${B}/talent/${enc(id)}/media`, toForm(fields, { files }), multipart)),
      importApplication: (id) => post(`/talent/${enc(id)}/media/import-application`),
      remove: (id, mediaId) => del(`/talent/${enc(id)}/media/${enc(mediaId)}`),
      download: (id, mediaId) => get(`/talent/${enc(id)}/media/${enc(mediaId)}/download`), // { url, expiresInSeconds }
    },
    credits: {
      list: (id) => get(`/talent/${enc(id)}/credits`),
      add: (id, body) => post(`/talent/${enc(id)}/credits`, body),   // title required; role, year, verified
      remove: (id, creditId) => del(`/talent/${enc(id)}/credits/${enc(creditId)}`),
      verify: (id, creditId) => post(`/talent/${enc(id)}/credits/${enc(creditId)}/verify`),
    },
    availability: {
      list: (id) => get(`/talent/${enc(id)}/availability`),
      add: (id, body) => post(`/talent/${enc(id)}/availability`, body), // startsAt, endsAt (+ status)
      remove: (id, slotId) => del(`/talent/${enc(id)}/availability/${enc(slotId)}`),
    },
  },

  // ───── applications ─────
  applications: {
    list: (p) => list('/applications', p),                          // page, limit, status, category, email, q
    get: (id) => get(`/applications/${enc(id)}`),
    dispatchPending: () => post('/applications/dispatch'),
    setStatus: (id, body) => patch(`/applications/${enc(id)}/status`, body), // { status, note?, metadata? }
    review: (id, note) => post(`/applications/${enc(id)}/review`, note ? { note } : {}),
    requestMaterials: (id, items, note) => post(`/applications/${enc(id)}/materials-request`, { items, note }),
    scheduleMeeting: (id, body) => post(`/applications/${enc(id)}/meeting`, body), // url, startsAt, provider, note
    accept: (id) => post(`/applications/${enc(id)}/accept`),        // -> { application, talent }
    decline: (id, note) => post(`/applications/${enc(id)}/decline`, note ? { note } : {}),
    revokeToken: (id) => post(`/applications/${enc(id)}/revoke-token`),
    documentUrl: (id, documentId) => get(`/applications/${enc(id)}/documents/${enc(documentId)}/download`),
  },

  // ───── hire requests, bookings, invoices ─────
  hire: {
    list: (p) => list('/hire-requests', p),                         // page, limit, status, email, q
    get: (id) => get(`/hire-requests/${enc(id)}`),
    pdf: (id) => pdf(`/hire-requests/${enc(id)}/pdf`),
    availability: (id) => get(`/hire-requests/${enc(id)}/availability`),
    setStatus: (id, body) => patch(`/hire-requests/${enc(id)}/status`, body),
    confirmAvailability: (id, body) => post(`/hire-requests/${enc(id)}/availability-confirm`, body), // startsAt, endsAt, note
    schedule: (id, body) => post(`/hire-requests/${enc(id)}/schedule`, body),
    invoiceFrom: (id) => post(`/hire-requests/${enc(id)}/invoice`),
    revokeToken: (id) => post(`/hire-requests/${enc(id)}/revoke-token`),
  },
  bookings: {
    list: (p) => list('/hire-requests/bookings', p),                // page, limit, status, talentId, hireRequestId
    create: (body) => post('/hire-requests/bookings', body),
    update: (id, body) => patch(`/hire-requests/bookings/${enc(id)}`, body),
  },
  invoices: {
    list: (p) => list('/hire-requests/invoices', p),                // page, limit, status, email, q
    get: (id) => get(`/hire-requests/invoices/${enc(id)}`),
    create: (body) => post('/hire-requests/invoices', body),
    send: (id) => post(`/hire-requests/invoices/${enc(id)}/send`),
    remind: (id) => post(`/hire-requests/invoices/${enc(id)}/remind`),
    markPaid: (id) => post(`/hire-requests/invoices/${enc(id)}/mark-paid`),
    repairSettlement: (id) => post(`/hire-requests/invoices/${enc(id)}/repair-settlement`),
    pay: (id, callbackUrl) => post(`/hire-requests/invoices/${enc(id)}/pay`, callbackUrl ? { callbackUrl } : {}), // -> { authorizationUrl, reference }
  },

  // ───── custom briefs ─────
  briefs: {
    list: (p) => list('/custom-briefs', p),                         // page, limit, status, category, email, ref, q
    get: (id) => get(`/custom-briefs/${enc(id)}`),
    pdf: (id) => pdf(`/custom-briefs/${enc(id)}/pdf`),
    setStatus: (id, body) => patch(`/custom-briefs/${enc(id)}/status`, body),
    suggest: (id) => d(api.post(`${B}/custom-briefs/${enc(id)}/suggestions`, {})).then((x) => x), // { briefId, suggestions }
    send: (id) => post(`/custom-briefs/${enc(id)}/send`),
    convert: (id, body) => post(`/custom-briefs/${enc(id)}/convert`, body),
    revokeToken: (id) => post(`/custom-briefs/${enc(id)}/revoke-token`),
  },
};