import React from 'react';
import { FiAlertTriangle, FiCheckCircle, FiLoader, FiLock } from 'react-icons/fi';
import { drmPreparationMessage, normalizeDrmPreparationStatus } from '../../utils/publishingCustomer';

const tone = (status) => {
  if (status === 'ACTIVE') return 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300';
  if (status === 'QUEUED' || status === 'BUILDING') return 'border-amber-500/30 bg-amber-500/10 text-amber-200';
  return 'border-red-500/25 bg-red-500/10 text-red-200';
};

export default function DrmPreparationIndicator({ status, format = '', compact = false, className = '' }) {
  const key = normalizeDrmPreparationStatus(status);
  const message = drmPreparationMessage(key);
  if (!key || !message) return null;

  const pending = key === 'QUEUED' || key === 'BUILDING';
  const Icon = key === 'ACTIVE' ? FiCheckCircle : pending ? FiLoader : key === 'RESTRICTED' || key === 'UNAVAILABLE' ? FiLock : FiAlertTriangle;
  const label = format ? `${String(format).toUpperCase()} · ${message}` : message;

  if (compact) {
    return (
      <div role="status" aria-live="polite" className={`inline-flex max-w-full items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold ${tone(key)} ${className}`}>
        <Icon className={`shrink-0 text-sm ${pending ? 'animate-spin' : ''}`} />
        <span className="truncate">{label}</span>
      </div>
    );
  }

  return (
    <div role="status" aria-live="polite" className={`flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-start ${tone(key)} ${className}`}>
      <Icon className={`shrink-0 text-xl ${pending ? 'animate-spin' : ''}`} />
      <div className="min-w-0 space-y-1">
        <p className="text-sm font-bold">{label}</p>
        {pending && <p className="text-xs leading-relaxed text-white/60">Stonovah is securely preparing your book. You can leave this page — preparation continues in the background.</p>}
        {key === 'FAILED' && <p className="text-xs leading-relaxed text-white/60">Your purchase is still in your library. Please check again later, or contact the Publishing desk if it stays this way.</p>}
        {key === 'UNAVAILABLE' && <p className="text-xs leading-relaxed text-white/60">Your purchase is still in your library, but this edition cannot be opened right now. Please contact the Publishing desk if it stays this way.</p>}
        {key === 'RESTRICTED' && <p className="text-xs leading-relaxed text-white/60">Your account cannot open this edition right now. Check your library access or contact the Publishing desk.</p>}
      </div>
    </div>
  );
}
