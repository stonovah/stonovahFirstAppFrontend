// Distribution PUBLIC API. Base: /api/distribution
// Envelope: single resources/actions -> { data }, lists -> { data, meta }.
import { api } from './apiClient';
import { clean, toForm, multipart } from './pubHttp';

const B = '/api/distribution';
const d = (p) => p.then((r) => r.data?.data ?? null);
const enc = encodeURIComponent;

export const distributionApi = {
  page: () => d(api.get(`${B}/page`)),
  workTypes: () => d(api.get(`${B}/work-types`)),
  formConfig: () => d(api.get(`${B}/form-config`)),
  faqs: () => d(api.get(`${B}/faqs`)),
  requirements: (type) => d(api.get(`${B}/delivery-requirements`, { params: clean({ type }) })),
  partners: () => d(api.get(`${B}/partners`)),
  settings: () => d(api.get(`${B}/settings`)),
  availability: (params) => d(api.get(`${B}/meetings/availability`, { params: clean(params) })),

  createDraft: (body) => d(api.post(`${B}/drafts`, body ?? {})),
  draft: (token) => d(api.get(`${B}/drafts/${enc(token)}`)),
  saveDraft: (token, body) => d(api.patch(`${B}/drafts/${enc(token)}`, body)),
  deleteDraft: (token) => d(api.delete(`${B}/drafts/${enc(token)}`)),

  // files: File[] -> "files" field; kind: DEMO | SCRIPT | ARTWORK | COVER | DOCUMENT | AUDIO | VIDEO | IMAGE | OTHER
  upload: (files, kind) => d(api.post(`${B}/uploads`, toForm({}, { files }), { ...multipart, params: clean({ kind }) })),
  submit: (body) => d(api.post(`${B}/submissions`, body)),
  confirmation: (reference) => d(api.get(`${B}/submissions/${enc(reference)}`)),
};
