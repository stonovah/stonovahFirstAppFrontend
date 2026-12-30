import { api } from './apiClient';
import { data, page, clean, toForm, multipart, blobGet } from './pubHttp';

const B = '/api/publishing/seller';
const K = `${B}/books`;

export const publishingSellerApi = {
  // ───── account ─────
  register: (body) => api.post(`${B}/register`, body).then(data), // { acceptTerms: true, email, password }
  onboarding: () => api.get(`${B}/onboarding`).then(data),
  profile: () => api.get(`${B}/profile`).then(data),
  updateProfile: (body) => api.patch(`${B}/profile`, body).then(data),
  uploadPhoto: (file) => api.post(`${B}/profile/photo`, toForm({}, { image: file }), multipart).then(data),
  banks: () => api.get(`${B}/banks`).then(data),
  resolveAccount: (bankCode, accountNumber) => api.post(`${B}/payout-account/resolve`, { bankCode, accountNumber }).then(data),
  savePayoutAccount: (body) => api.put(`${B}/payout-account`, body).then(data), // password is needed when replacing an account
  submitKyc: (idType, file) => api.post(`${B}/kyc`, toForm({ idType }, { file }), multipart).then(data),
  terms: () => api.get(`${B}/terms`).then(data),
  acceptTerms: (version) => api.post(`${B}/terms/accept`, { version }).then(data),

  // ───── dashboard, sales, payouts ─────
  overview: () => api.get(`${B}/overview`).then(data),
  salesSummary: (params) => api.get(`${B}/sales/summary`, { params: clean(params) }).then(data), // status, from, to
  salesByBook: () => api.get(`${B}/sales/by-book`).then(data),
  salesExport: (params) => blobGet(`${B}/sales/export`, params), // pass to downloadBlob(...)
  payoutsSummary: () => api.get(`${B}/payouts/summary`).then(data),
  payouts: (params) => api.get(`${B}/payouts`, { params: clean(params) }).then(page), // { data, meta }
  payout: (id) => api.get(`${B}/payouts/${id}`).then(data),
  payoutReceipt: (id) => blobGet(`${B}/payouts/${id}/receipt`), // pass to downloadBlob(...)

  // ───── books ─────
  books: {
    list: (params) => api.get(K, { params: clean(params) }).then(page), // { data, counts }
    create: (body) => api.post(K, body).then(data), // { title, authorName? }
    get: (id) => api.get(`${K}/${id}`).then(data),
    update: (id, body) => api.patch(`${K}/${id}`, body).then(data), // autosave
    setPrice: (id, price) => api.patch(`${K}/${id}/price`, { price }).then(data), // naira
    uploadCover: (id, file) => api.post(`${K}/${id}/cover`, toForm({}, { image: file }), multipart).then(data),
    // Up to 100 MB by default: pass onProgress to show a bar.
    uploadManuscript: (id, file, onProgress) =>
      api.post(`${K}/${id}/manuscript`, toForm({}, { file }), {
        ...multipart,
        onUploadProgress: onProgress ? (e) => e.total && onProgress(Math.round((e.loaded * 100) / e.total)) : undefined,
      }).then(data),
    fileUrl: (id, fileId) => api.get(`${K}/${id}/files/${fileId}`).then(data), // { url, name, expiresInSeconds }
    submit: (id) => api.post(`${K}/${id}/submit`, { rightsDeclared: true }).then(data),
    unpublish: (id) => api.post(`${K}/${id}/unpublish`).then(data),
    remove: (id) => api.delete(`${K}/${id}`).then(() => null),
    review: (id) => api.get(`${K}/${id}/review`).then(data),
  },
};