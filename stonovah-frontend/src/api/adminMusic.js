// Music admin API. Base: /api/admin/music
// Envelope: single resources -> { data }, lists -> { data, meta }.
import { api } from './apiClient';
import { clean, toForm, multipart, blobGet } from './pubHttp';

const B = '/api/admin/music';
const d = (p) => p.then((r) => r.data?.data ?? null);
const whole = (p) => p.then((r) => r.data);
const get = (u, params) => d(api.get(`${B}${u}`, { params: clean(params) }));
const list = (u, params) => whole(api.get(`${B}${u}`, { params: clean(params) }));
const post = (u, body) => d(api.post(`${B}${u}`, body ?? {}));
const patch = (u, body) => d(api.patch(`${B}${u}`, body));
const del = (u) => d(api.delete(`${B}${u}`));
const enc = encodeURIComponent;

export const adminMusicApi = {
  overview: () => get('/dashboard'),
  counts: () => get('/dashboard'),

  stages: {
    list: () => get('/stages'),
    create: (body) => post('/stages', body),
    update: (id, body) => patch(`/stages/${enc(id)}`, body),
    remove: (id) => del(`/stages/${enc(id)}`),
    reorder: (ids) => post('/stages/reorder', { ids }),
  },

  genres: {
    list: (params) => list('/genres', params),
    create: (body) => post('/genres', body),
    update: (id, body) => patch(`/genres/${enc(id)}`, body),
    remove: (id) => del(`/genres/${enc(id)}`),
  },

  services: {
    list: (params) => list('/services', params),
    get: (id) => get(`/services/${enc(id)}`),
    create: (body) => post('/services', body),
    update: (id, body) => patch(`/services/${enc(id)}`, body),
    remove: (id) => del(`/services/${enc(id)}`),
    publish: (id) => post(`/services/${enc(id)}/publish`),
    archive: (id) => post(`/services/${enc(id)}/archive`),
    draft: (id) => post(`/services/${enc(id)}/draft`),
    reorder: (ids) => post('/services/reorder', { ids }),
    options: {
      list: (id) => get(`/services/${enc(id)}/options`),
      create: (id, body) => post(`/services/${enc(id)}/options`, body),
      update: (id, optionId, body) => patch(`/services/${enc(id)}/options/${enc(optionId)}`, body),
      remove: (id, optionId) => del(`/services/${enc(id)}/options/${enc(optionId)}`),
      reorder: (id, ids) => post(`/services/${enc(id)}/options/reorder`, { ids }),
    },
  },

  work: {
    list: (params) => list('/work', params),
    get: (id) => get(`/work/${enc(id)}`),
    create: (body) => post('/work', body),
    update: (id, body) => patch(`/work/${enc(id)}`, body),
    remove: (id) => del(`/work/${enc(id)}`),
    publish: (id) => post(`/work/${enc(id)}/publish`),
    archive: (id) => post(`/work/${enc(id)}/archive`),
    draft: (id) => post(`/work/${enc(id)}/draft`),
  },

  faqs: {
    list: () => get('/faqs'),
    create: (body) => post('/faqs', body),
    update: (id, body) => patch(`/faqs/${enc(id)}`, body),
    remove: (id) => del(`/faqs/${enc(id)}`),
    reorder: (ids) => post('/faqs/reorder', { ids }),
  },

  requests: {
    list: (params) => list('/requests', params),
    get: (id) => get(`/requests/${enc(id)}`),
    update: (id, body) => patch(`/requests/${enc(id)}`, body),
    remove: (id) => del(`/requests/${enc(id)}`),
    note: (id, body) => post(`/requests/${enc(id)}/notes`, { body }),
    resend: (id) => post(`/requests/${enc(id)}/resend`),
    attachment: (id, attachmentId) => get(`/requests/${enc(id)}/attachments/${enc(attachmentId)}`),
    exportCsv: (params) => blobGet(`${B}/requests/export`, params),
  },

  landing: {
    get: () => get('/landing'),
    patch: (body) => patch('/landing', body),
    publish: () => post('/landing/publish'),
    discard: () => post('/landing/discard'),
  },

  settings: {
    get: () => get('/settings'),
    save: (body) => patch('/settings', body),
  },

  media: {
    list: (params) => list('/media', params),
    upload: (files, fields = {}) => d(api.post(`${B}/media`, toForm(fields, { files }), multipart)),
    remove: (id) => del(`/media/${enc(id)}`),
  },
};
