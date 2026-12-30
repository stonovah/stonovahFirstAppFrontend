import { api } from './apiClient';
import { data, page } from './pubHttp';
import {
  drmGuestPath,
  drmCustomerPath,
  drmAdminPath,
  cleanParams,
} from '../utils/drmEndpoints';

const post = (path, body) => api.post(path, body).then(data);
const get = (path, params) => api.get(path, { params: cleanParams(params) });
const asItems = (value) => {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.items)) return value.items;
  if (Array.isArray(value?.library)) return value.library;
  return null;
};
const readerItems = (r) => asItems(r?.data?.data) ?? asItems(r?.data) ?? [];

export const drmGuestApi = {
  bootstrap: (body) => post(drmGuestPath.bootstrap, body),
  challenge: (body) => post(drmGuestPath.challenge, body),
  session: (body) => post(drmGuestPath.session, body),
  manifest: (body) => post(drmGuestPath.manifest, body),
  key: (body) => post(drmGuestPath.key, body),
  grant: (body) => post(drmGuestPath.grant, body),
  chunk: (body) => post(drmGuestPath.chunk, body),
  close: (body) => post(drmGuestPath.close, body),
  devices: (body) => post(drmGuestPath.devices, body).then(readerItems),
  revokeDevice: (body) => post(drmGuestPath.revokeDevice, body),
};

export const drmCustomerApi = {
  library: () => get(drmCustomerPath.library).then(readerItems),
  ackForcedUpdate: (body) => post(drmCustomerPath.ackForcedUpdate, body),
  challenge: (body) => post(drmCustomerPath.challenge, body),
  session: (body) => post(drmCustomerPath.session, body),
  manifest: (body) => post(drmCustomerPath.manifest, body),
  key: (body) => post(drmCustomerPath.key, body),
  grant: (body) => post(drmCustomerPath.grant, body),
  chunk: (body) => post(drmCustomerPath.chunk, body),
  close: (body) => post(drmCustomerPath.close, body),
  devices: () => get(drmCustomerPath.devices).then(readerItems),
  revokeDevice: (body) => post(drmCustomerPath.revokeDevice, body),
};

export const drmAdminApi = {
  overview: () => api.get(drmAdminPath.overview).then(data),
  packages: (params) => get(drmAdminPath.packages, params).then(page),
  package: (id) => api.get(drmAdminPath.package(id)).then(data),
  version: (id) => api.get(drmAdminPath.version(id)).then(data),
  rebuild: (body) => api.post(drmAdminPath.rebuild, body).then(data),
  retryVersion: (id) => api.post(drmAdminPath.retryVersion(id)).then(data),
  compromiseVersion: (id, body) => api.post(drmAdminPath.compromiseVersion(id), body).then(data),
  forceUpdateVersion: (id, body) => api.post(drmAdminPath.forceUpdateVersion(id), body).then(data),
  devices: (params) => get(drmAdminPath.devices, params).then(page),
  revokeDevice: (deviceId, body) => api.post(drmAdminPath.revokeDevice(deviceId), body).then(data),
  audit: (params) => get(drmAdminPath.audit, params).then(page),
};
