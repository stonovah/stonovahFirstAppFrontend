// Shared helpers for the three Publishing API files.
import { api } from './apiClient';

// { data: ... } envelope. Falls back to the body for the few endpoints that have none.
export const data = (r) => r.data?.data ?? r.data ?? null;
// Whole body, for list endpoints that return { data, meta, counts?, stats? }.
export const page = (r) => r.data;

// Drops empty query values so "?search=" never reaches the server.
export const clean = (obj = {}) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== ''));
export const csv = (v) => (Array.isArray(v) ? v.join(',') : v);

// Multipart: scalars as strings, objects and arrays as JSON text, files appended per field name.
export function toForm(fields = {}, files = {}) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined || v === null) continue;
    if (v instanceof Date) fd.append(k, v.toISOString());
    else if (typeof v === 'object') fd.append(k, JSON.stringify(v));
    else fd.append(k, String(v)); // booleans become "true" / "false", which the server expects
  }
  for (const [k, list] of Object.entries(files)) for (const f of [].concat(list || [])) if (f) fd.append(k, f);
  return fd;
}
export const multipart = { headers: { 'Content-Type': false } };

// Absolute API URL, for public links the browser opens directly (PDF copies, receipts).
export const apiUrl = (path) => `${String(api.defaults.baseURL || '').replace(/\/$/, '')}${path}`;

export const blobGet = (url, params) => api.get(url, { params: clean(params), responseType: 'blob' });

// Saves a blob response as a file. Pass the fallback name you want; the server's own
// filename is used only if the browser is allowed to read the Content-Disposition header.
export async function downloadBlob(request, fallbackName = 'download') {
  try {
    const res = await request;
    const name = /filename="?([^";]+)"?/i.exec(res.headers?.['content-disposition'] || '')?.[1] || fallbackName;
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return name;
  } catch (err) {
    // A failed blob request carries its JSON error as a Blob: unpack it so apiErrorMessage works.
    if (err.response?.data instanceof Blob) {
      try { err.response.data = JSON.parse(await err.response.data.text()); } catch { /* keep as is */ }
    }
    throw err;
  }
}

// Signed private-file links: send the browser straight to the short-lived URL.
export const openSigned = (d) => { if (d?.url) window.location.assign(d.url); };