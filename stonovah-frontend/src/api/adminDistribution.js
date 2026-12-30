// Distribution ADMIN API. Base: /api/admin/distribution
// Envelope: single resources -> { data }, lists -> { data, meta }.
import { api } from './apiClient';
import { clean, toForm, multipart, blobGet } from './pubHttp';

const B = '/api/admin/distribution';
const MEDIA_B = '/api/admin/media';
const d = (p) => p.then((r) => r.data?.data ?? null);
const whole = (p) => p.then((r) => r.data);
const get = (u, params) => d(api.get(`${B}${u}`, { params: clean(params) }));
const list = (u, params) => whole(api.get(`${B}${u}`, { params: clean(params) }));
const post = (u, body) => d(api.post(`${B}${u}`, body ?? {}));
const patch = (u, body) => d(api.patch(`${B}${u}`, body));
const put = (u, body) => d(api.put(`${B}${u}`, body));
const del = (u) => d(api.delete(`${B}${u}`));
const enc = encodeURIComponent;

export const adminDistributionApi = {
  overview: () => get('/dashboard'),

  submissions: {
    list: (params) => list('/submissions', params),
    get: (id) => get(`/submissions/${enc(id)}`),
    update: (id, body) => patch(`/submissions/${enc(id)}`, body),
    remove: (id) => del(`/submissions/${enc(id)}`),
    note: (id, body) => post(`/submissions/${enc(id)}/notes`, { body }),
    resend: (id) => post(`/submissions/${enc(id)}/resend-email`),
    exportCsv: (params) => blobGet(`${B}/submissions/export`, params),
  },

  meetings: {
    list: (params) => list('/meetings', params),
    update: (id, body) => patch(`/meetings/${enc(id)}`, body),
  },

  availability: {
    get: (params) => get('/availability', params),
    save: (body) => put('/availability', body),
  },

  blockedDates: {
    list: () => get('/blocked-dates'),
    create: (body) => post('/blocked-dates', body),
    remove: (id) => del(`/blocked-dates/${enc(id)}`),
  },

  page: {
    get: () => get('/page'),
    save: (body) => patch('/page', body),
  },

  workTypes: {
    list: () => get('/work-types'),
    create: (body) => post('/work-types', body),
    update: (id, body) => patch(`/work-types/${enc(id)}`, body),
    remove: (id) => del(`/work-types/${enc(id)}`),
    reorder: (items) => post('/work-types/reorder', { items }),
  },

  channels: {
    list: () => get('/channels'),
    create: (body) => post('/channels', body),
    update: (id, body) => patch(`/channels/${enc(id)}`, body),
    remove: (id) => del(`/channels/${enc(id)}`),
  },

  formConfig: {
    get: () => get('/form-config'),
    save: (body) => patch('/form-config', body),
  },

  faqs: {
    list: () => get('/faqs'),
    create: (body) => post('/faqs', body),
    update: (id, body) => patch(`/faqs/${enc(id)}`, body),
    remove: (id) => del(`/faqs/${enc(id)}`),
    reorder: (items) => post('/faqs/reorder', { items }),
  },

  requirements: {
    list: (params) => get('/delivery-requirements', params),
    create: (body) => post('/delivery-requirements', body),
    update: (id, body) => patch(`/delivery-requirements/${enc(id)}`, body),
    remove: (id) => del(`/delivery-requirements/${enc(id)}`),
  },

  partners: {
    list: () => get('/partners'),
    create: (body) => post('/partners', body),
    update: (id, body) => patch(`/partners/${enc(id)}`, body),
    remove: (id) => del(`/partners/${enc(id)}`),
  },

  settings: {
    get: () => get('/settings'),
    save: (body) => patch('/settings', body),
  },

  media: {
    list: (params) => whole(api.get(MEDIA_B, { params: clean(params) })),
    upload: (files, fields = {}) => d(api.post(MEDIA_B, toForm(fields, { files }), multipart)),
    remove: (id) => d(api.delete(`${MEDIA_B}/${enc(id)}`)),
  },

  admins: () => d(api.get('/api/admin/settings/admins')),
};
