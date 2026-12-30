import { api } from './apiClient';
import { data, page, clean, toForm, multipart, apiUrl } from './pubHttp';

const P = '/api/publishing';
const S = `${P}/store`;

export const publishingApi = {
  // ───── content ─────
  config: () => api.get(`${P}/config`).then(data),
  services: () => api.get(`${P}/services`).then(data),
  faqs: () => api.get(`${P}/faqs`).then(data),
  samples: (category) => api.get(`${P}/samples`, { params: clean({ category }) }).then(data),
  featured: () => api.get(`${P}/featured`).then(data),

  // ───── service requests ─────
  // fields: serviceType, name, email, phone, bookTitle, wordCount, timeline, budgetTier, responsePref, message, details (object).
  // files: up to 3 File objects, sent under the field name "files".
  submitRequest: (fields, files = []) => api.post(`${P}/requests`, toForm(fields, { files }), multipart).then(data), // { reference, accessToken }
  request: (token) => api.get(`${P}/requests/${token}`).then(data),
  requestPdfUrl: (token) => apiUrl(`${P}/requests/${token}/pdf`),

  // ───── client quote (the token is the credential) ─────
  quote: (token) => api.get(`${P}/quotes/${token}`).then(data),
  acceptQuote: (token, name) => api.post(`${P}/quotes/${token}/accept`, { name }).then(data),
  declineQuote: (token, reason) => api.post(`${P}/quotes/${token}/decline`, { reason }).then(data),

  customer: {
    register: (body) => api.post(`${P}/customer/register`, body).then(data),
    library: (params) => api.get(`${P}/customer/library`, { params: clean(params) }).then(page),
    archive: (id) => api.post(`${P}/customer/library/${id}/archive`).then(data),
    restore: (id) => api.post(`${P}/customer/library/${id}/restore`).then(data),
    entitlement: (id) => api.get(`${P}/customer/entitlements/${id}`).then(data),
    requestClaimCode: (body) => api.post(`${P}/customer/purchase-claims/request-code`, body).then(data),
    verifyClaim: (body) => api.post(`${P}/customer/purchase-claims/verify`, body).then(data),
  },

  // ───── ebook store ─────
  store: {
    books: (params) => api.get(`${S}/books`, { params: clean(params) }).then(page), // { data, meta }
    genres: () => api.get(`${S}/genres`).then(data),
    featured: () => api.get(`${S}/featured`).then(data),
    book: (slug) => api.get(`${S}/books/${slug}`).then(data),
    sample: (slug) => api.get(`${S}/books/${slug}/sample`).then(data),
    related: (slug) => api.get(`${S}/books/${slug}/related`).then(data),
    author: (slug) => api.get(`${S}/authors/${slug}`).then(data),
    checkout: (body) => api.post(`${S}/checkout`, body).then(data), // { authorizationUrl, reference, orderReference, orderToken }
    verify: (reference) => api.get(`${S}/checkout/verify`, { params: { reference } }).then(data), // { status, orderReference }
    order: (token) => api.get(`${S}/orders/${token}`).then(data),
    download: (token, format) => api.get(`${S}/orders/${token}/download/${String(format).toLowerCase()}`).then(data), // { url, format, expiresInSeconds }
    resend: (token) => api.post(`${S}/orders/${token}/resend`).then(data),
    receiptUrl: (token) => apiUrl(`${S}/orders/${token}/receipt`),
  },
};