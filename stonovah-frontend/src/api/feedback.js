import { api } from './apiClient';

export function newFeedbackToken() {
  const raw = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return raw.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 120);
}

export const feedbackApi = {
  submit: (body, clientToken) => api.post('/api/feedback', { ...body, ...(clientToken ? { clientToken } : {}) }).then((r) => r.data),
};
