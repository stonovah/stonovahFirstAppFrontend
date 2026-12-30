import { api } from './apiClient';
import { data, page, clean, csv, toForm, multipart, blobGet } from './pubHttp';

const B = '/api/admin/publishing';
const get = (u, params) => api.get(`${B}${u}`, { params: clean(params) });
const post = (u, body) => api.post(`${B}${u}`, body);
const patch = (u, body) => api.patch(`${B}${u}`, body);
const put = (u, body) => api.put(`${B}${u}`, body);
const del = (u) => api.delete(`${B}${u}`);
// CSV and PDF downloads: pass the result to downloadBlob(...)
const asCsv = (u, params) => blobGet(`${B}${u}`, { ...params, format: 'csv' });
const withStatus = (p) => (p ? { ...p, status: csv(p.status) } : p);

export const adminPublishingApi = {
  // ───── access, overview, search, audit, staff ─────
  me: () => get('/me').then(data),
  overview: (days) => get('/overview', { days }).then(data),
  counts: () => get('/counts').then(data),
  search: (q) => get('/search', { q }).then(data),
  audit: (params) => get('/audit', params).then(page),
  staff: () => get('/staff').then(data),
  updateStaff: (userId, body) => patch(`/staff/${userId}`, body).then(data),

  // ───── service requests ─────
  requests: {
    list: (p) => get('/requests', withStatus(p)).then(page),
    exportCsv: (p) => asCsv('/requests', withStatus(p)),
    get: (id) => get(`/requests/${id}`).then(data),
    setStatus: (id, body) => patch(`/requests/${id}/status`, body).then(data),
    assign: (id, body) => patch(`/requests/${id}/assign`, body).then(data),
    meeting: (id, body) => post(`/requests/${id}/meeting`, body).then(data),
    decline: (id, body) => post(`/requests/${id}/decline`, body).then(data),
    addNote: (id, body) => post(`/requests/${id}/notes`, body).then(data),
    fileUrl: (id, fileId) => get(`/requests/${id}/files/${fileId}`).then(data),
    convert: (id, body) => post(`/requests/${id}/convert`, body).then(data),
  },

  // ───── quotes ─────
  quotes: {
    list: (p) => get('/quotes', withStatus(p)).then(page),
    create: (body) => post('/quotes', body).then(data),
    get: (id) => get(`/quotes/${id}`).then(data),
    update: (id, body) => patch(`/quotes/${id}`, body).then(data),
    pdf: (id) => blobGet(`${B}/quotes/${id}/pdf`),
    addItem: (id, body) => post(`/quotes/${id}/items`, body).then(data),
    updateItem: (id, itemId, body) => patch(`/quotes/${id}/items/${itemId}`, body).then(data),
    removeItem: (id, itemId) => del(`/quotes/${id}/items/${itemId}`).then(data),
    duplicate: (id) => post(`/quotes/${id}/duplicate`).then(data),
    send: (id) => post(`/quotes/${id}/send`).then(data),
    convert: (id) => post(`/quotes/${id}/convert`).then(data),
  },

  // ───── projects ─────
  projects: {
    list: (p) => get('/projects', withStatus(p)).then(page),
    get: (id) => get(`/projects/${id}`).then(data),
    update: (id, body) => patch(`/projects/${id}`, body).then(data),
    addMilestone: (id, body) => post(`/projects/${id}/milestones`, body).then(data),
    updateMilestone: (id, mid, body) => patch(`/projects/${id}/milestones/${mid}`, body).then(data),
    recordPayment: (id, body) => post(`/projects/${id}/payments`, body).then(data),
    addProof: (id, body) => post(`/projects/${id}/proofs`, body).then(data),
    updateProof: (id, pid, body) => patch(`/projects/${id}/proofs/${pid}`, body).then(data),
    messages: (id) => get(`/projects/${id}/messages`).then(data),
    addMessage: (id, body) => post(`/projects/${id}/messages`, body).then(data),
    files: (id) => get(`/projects/${id}/files`).then(data),
    uploadFile: (id, file, kind = 'ATTACHMENT', onProgress) =>
      api.post(`${B}/projects/${id}/files`, toForm({ kind }, { file }), {
        ...multipart,
        onUploadProgress: onProgress ? (e) => e.total && onProgress(Math.round((e.loaded * 100) / e.total)) : undefined,
      }).then(data),
    fileUrl: (id, fileId) => get(`/projects/${id}/files/${fileId}`).then(data),
    listInStore: (id, body) => post(`/projects/${id}/list-in-store`, body).then(data),
  },

  // ───── landing content and FAQs ─────
  content: {
    get: () => get('/content').then(data),
    saveDraft: (body) => patch('/content', body).then(data),
    discardDraft: () => del('/content/draft').then(data),
    publish: () => post('/content/publish').then(data),
  },
  faqs: {
    list: () => get('/faqs').then(data),
    create: (body) => post('/faqs', body).then(data),
    update: (id, body) => patch(`/faqs/${id}`, body).then(data),
    remove: (id) => del(`/faqs/${id}`).then(() => null),
    reorder: (ids) => put('/faqs/reorder', { ids }).then(data),
  },

  // ───── design samples and featured ─────
  samples: {
    list: (category) => get('/samples', { category }).then(page), // { data, counts }
    create: (fields, image) => api.post(`${B}/samples`, toForm(fields, { image }), multipart).then(data),
    update: (id, fields, image) => api.patch(`${B}/samples/${id}`, toForm(fields, { image }), multipart).then(data),
    remove: (id) => del(`/samples/${id}`).then(() => null),
    reorder: (ids) => put('/samples/reorder', { ids }).then(data),
  },
  featured: {
    get: () => get('/featured').then(data),
    setBooks: (body) => put('/featured/books', body).then(data),
    setAuthors: (body) => put('/featured/authors', body).then(data),
  },

  // ───── settings, terms, email templates (changes need Lead) ─────
  settings: {
    get: () => get('/settings').then(data),
    update: (body) => patch('/settings', body).then(data),
    reset: () => post('/settings/reset').then(data),
    terms: () => get('/settings/terms').then(data),
    putTerms: (body) => put('/settings/terms', body).then(data),
    templates: () => get('/settings/email-templates').then(data),
    updateTemplate: (key, body) => patch(`/settings/email-templates/${key}`, body).then(data),
    testTemplate: (key, body) => post(`/settings/email-templates/${key}/test`, body).then(data),
  },

  // ───── ebook catalogue ─────
  catalogue: {
    list: (p) => get('/catalogue', p).then(page),
    create: (body) => post('/catalogue', body).then(data),
    get: (id) => get(`/catalogue/${id}`).then(data),
    update: (id, body) => patch(`/catalogue/${id}`, body).then(data),
    addFile: (id, file, onProgress) =>
      api.post(`${B}/catalogue/${id}/files`, toForm({}, { file }), {
        ...multipart,
        onUploadProgress: onProgress ? (e) => e.total && onProgress(Math.round((e.loaded * 100) / e.total)) : undefined,
      }).then(data), // an image becomes the cover, an EPUB or PDF the manuscript
    approve: (id) => post(`/catalogue/${id}/approve`).then(data),
    requestChanges: (id, note) => post(`/catalogue/${id}/request-changes`, { note }).then(data),
    remove: (id, reason) => post(`/catalogue/${id}/remove`, { reason }).then(data),
    unpublish: (id, reason) => post(`/catalogue/${id}/unpublish`, { reason }).then(data),
  },

  // ───── sellers ─────
  sellers: {
    list: (p) => get('/sellers', p).then(page),
    exportCsv: (p) => asCsv('/sellers', p),
    invite: (body) => post('/sellers/invite', body).then(data),
    get: (id) => get(`/sellers/${id}`).then(data),
    kycFileUrl: (id) => get(`/sellers/${id}/kyc-file`).then(data),
    update: (id, body) => patch(`/sellers/${id}`, body).then(data),
    suspend: (id, reason) => post(`/sellers/${id}/suspend`, { reason }).then(data),
    reactivate: (id) => post(`/sellers/${id}/reactivate`).then(data),
    approveKyc: (id) => post(`/sellers/${id}/kyc/approve`).then(data),
    rejectKyc: (id, note) => post(`/sellers/${id}/kyc/reject`, { note }).then(data),
    setCommission: (id, rate) => patch(`/sellers/${id}/commission`, { rate }).then(data), // fraction, or null for the default
    message: (id, body) => post(`/sellers/${id}/message`, body).then(data),
  },

  // ───── orders and downloads ─────
  orders: {
    list: (p) => get('/orders', p).then(page),
    exportCsv: (p) => asCsv('/orders', p),
    get: (id) => get(`/orders/${id}`).then(data),
    resend: (id) => post(`/orders/${id}/resend`).then(data),
    reissueFailed: () => post('/orders/reissue-failed').then(data),
    refund: (id, body) => post(`/orders/${id}/refund`, body).then(data), // { reference, note?, revokeAccess? }
    revoke: (id, reason) => post(`/orders/${id}/revoke`, { reason }).then(data),
  },

  // ───── payouts and commission ─────
  payouts: {
    summary: () => get('/payouts/summary').then(data),
    owed: () => get('/payouts/owed').then(data),
    list: (p) => get('/payouts', p).then(page),
    exportCsv: (p) => blobGet(`${B}/payouts/export`, p),
    generate: () => post('/payouts/generate').then(data),
    receipt: (id) => blobGet(`${B}/payouts/${id}/receipt`),
    disburse: (id, bankReference) => post(`/payouts/${id}/disburse`, { bankReference }).then(data),
    hold: (id, note) => post(`/payouts/${id}/hold`, { note }).then(data),
    release: (id) => post(`/payouts/${id}/release`).then(data),
  },
  commission: {
    get: () => get('/commission').then(data),
    update: (rate) => patch('/commission', { rate }).then(data), // fraction: 0.05 = 5%
  },
};