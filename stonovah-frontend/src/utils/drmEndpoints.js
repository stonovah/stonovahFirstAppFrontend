export const DRM_GUEST_BASE = '/api/publishing-reader/guest';
export const DRM_CUSTOMER_BASE = '/api/publishing-reader/customer';
export const DRM_ADMIN_BASE = '/api/admin/publishing/drm';

export const drmGuestPath = {
  bootstrap: `${DRM_GUEST_BASE}/bootstrap`,
  challenge: `${DRM_GUEST_BASE}/challenge`,
  session: `${DRM_GUEST_BASE}/session`,
  manifest: `${DRM_GUEST_BASE}/manifest`,
  key: `${DRM_GUEST_BASE}/key`,
  grant: `${DRM_GUEST_BASE}/grant`,
  chunk: `${DRM_GUEST_BASE}/chunk`,
  close: `${DRM_GUEST_BASE}/close`,
  devices: `${DRM_GUEST_BASE}/devices`,
  revokeDevice: `${DRM_GUEST_BASE}/devices/revoke`,
};

export const drmCustomerPath = {
  library: `${DRM_CUSTOMER_BASE}/library`,
  ackForcedUpdate: `${DRM_CUSTOMER_BASE}/library/ack-forced-update`,
  challenge: `${DRM_CUSTOMER_BASE}/challenge`,
  session: `${DRM_CUSTOMER_BASE}/session`,
  manifest: `${DRM_CUSTOMER_BASE}/manifest`,
  key: `${DRM_CUSTOMER_BASE}/key`,
  grant: `${DRM_CUSTOMER_BASE}/grant`,
  chunk: `${DRM_CUSTOMER_BASE}/chunk`,
  close: `${DRM_CUSTOMER_BASE}/close`,
  devices: `${DRM_CUSTOMER_BASE}/devices`,
  revokeDevice: `${DRM_CUSTOMER_BASE}/devices/revoke`,
};

export const drmAdminPath = {
  overview: `${DRM_ADMIN_BASE}/overview`,
  packages: `${DRM_ADMIN_BASE}/packages`,
  package: (id) => `${DRM_ADMIN_BASE}/packages/${encodeURIComponent(id)}`,
  version: (id) => `${DRM_ADMIN_BASE}/versions/${encodeURIComponent(id)}`,
  rebuild: `${DRM_ADMIN_BASE}/packages/rebuild`,
  retryVersion: (id) => `${DRM_ADMIN_BASE}/versions/${encodeURIComponent(id)}/retry`,
  compromiseVersion: (id) => `${DRM_ADMIN_BASE}/versions/${encodeURIComponent(id)}/compromise`,
  forceUpdateVersion: (id) => `${DRM_ADMIN_BASE}/versions/${encodeURIComponent(id)}/force-update`,
  devices: `${DRM_ADMIN_BASE}/devices`,
  revokeDevice: (deviceId) => `${DRM_ADMIN_BASE}/devices/${encodeURIComponent(deviceId)}/revoke`,
  audit: `${DRM_ADMIN_BASE}/audit`,
};

export const DRM_ADMIN_PERMISSIONS = { read: 'publishing.read', write: 'publishing.write' };

export const DRM_ADMIN_ACTIONS = ['rebuild', 'retry', 'compromise', 'forceUpdate', 'revokeDevice'];

export function cleanParams(params = {}) {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));
}

export function buildGrantBody({ sessionToken, resourceId, chunkId, requestNonce, replaceGrantToken }) {
  return {
    sessionToken,
    resourceId,
    chunkId,
    requestNonce,
    ...(replaceGrantToken ? { replaceGrantToken } : {}),
  };
}

export function buildDrmRebuildPayload({ bookId, format, sourceFileId } = {}) {
  const normalizedBookId = String(bookId ?? '').trim();
  const normalizedFormat = String(format ?? '').trim().toUpperCase();
  const normalizedSourceFileId = String(sourceFileId ?? '').trim();
  return {
    bookId: normalizedBookId,
    format: normalizedFormat,
    ...(normalizedSourceFileId ? { sourceFileId: normalizedSourceFileId } : {}),
  };
}

export function tokenAppearsInUrl(path, tokens = []) {
  const value = String(path || '');
  return tokens.filter(Boolean).some((t) => value.includes(String(t)));
}
