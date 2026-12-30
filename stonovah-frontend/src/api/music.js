// Music PUBLIC API. Base: /api/music (the existing /api prefix).
// Envelope: single resources/actions -> { data }, lists -> { data, meta }.
import { api } from './apiClient';
import { clean, toForm, multipart } from './pubHttp';

const B = '/api/music';
const d = (p) => p.then((r) => r.data?.data ?? null);
const whole = (p) => p.then((r) => r.data);
const enc = encodeURIComponent;

export const musicApi = {
  landing: () => d(api.get(`${B}/landing`)),
  stages: () => d(api.get(`${B}/stages`)),
  services: () => d(api.get(`${B}/services`)),
  service: (slug) => d(api.get(`${B}/services/${enc(slug)}`)),
  work: (params) => whole(api.get(`${B}/work`, { params: clean(params) })),
  workItem: (id) => d(api.get(`${B}/work/${enc(id)}`)),
  genres: () => d(api.get(`${B}/genres`)),
  faqs: () => d(api.get(`${B}/faqs`)),
  settings: () => d(api.get(`${B}/settings`)),
  builderOptions: () => d(api.get(`${B}/builder-options`)),

  // files: File[] -> "files" field (max 5, 25 MiB each); kind: DEMO | LYRICS | VOICE_NOTE | OTHER
  upload: (files, kind) =>
    d(api.post(`${B}/uploads`, toForm({}, { files }), { ...multipart, params: clean({ kind }) })),

  submit: (body) => d(api.post(`${B}/requests`, body)),
  confirmation: (token) => d(api.get(`${B}/requests/${enc(token)}`)),
};
