import { useEffect, useState } from 'react';
import { AField } from '../talent/talentKit';
import { koboToInput, nairaToKobo } from '../../../utils/talentMoney';

export const PUBLISH_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'];
export const REQUEST_STATUSES = ['NEW', 'REVIEWED', 'CALL_BOOKED', 'PROPOSAL_SENT', 'WON', 'CLOSED'];
export const WORK_MEDIA_TYPES = ['AUDIO', 'VIDEO'];
export const MEDIA_KINDS = ['IMAGE', 'AUDIO', 'VIDEO'];

export const tryParse = (text) => {
  try { return JSON.parse(text); } catch { return undefined; }
};

// JSON editor that only re-syncs when the value changes from outside (parent),
// so typing does not fight with pretty-printing.
export function JsonField({ label, value, onChange, rows = 8, hint }) {
  const [text, setText] = useState(() => (value === undefined ? '' : JSON.stringify(value, null, 2)));
  const [err, setErr] = useState('');
  useEffect(() => {
    const parsed = text.trim() ? tryParse(text) : null;
    if (JSON.stringify(parsed) !== JSON.stringify(value ?? null)) {
      setText(value === undefined || value === null ? '' : JSON.stringify(value, null, 2));
      setErr('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  const change = (next) => {
    setText(next);
    if (!next.trim()) { setErr(''); onChange(null); return; }
    const parsed = tryParse(next);
    if (parsed === undefined) { setErr('Invalid JSON'); return; }
    setErr('');
    onChange(parsed);
  };
  return (
    <AField label={label}>
      <textarea rows={rows} className={`${err ? 'border-red-500/60' : ''} w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-white outline-none placeholder:text-white/25 focus:border-[#e10613]`} value={text} onChange={(e) => change(e.target.value)} spellCheck={false} />
      {err ? <p className="mt-1 text-[10px] font-semibold text-red-400">{err}</p> : hint ? <p className="mt-1 text-[10px] text-white/35">{hint}</p> : null}
    </AField>
  );
}

export function NairaField({ label, valueKobo, onChange, hint }) {
  const [text, setText] = useState(koboToInput(valueKobo));
  useEffect(() => { setText(koboToInput(valueKobo)); }, [valueKobo]);
  const change = (next) => {
    setText(next);
    if (!next.trim()) { onChange(null); return; }
    onChange(nairaToKobo(next));
  };
  return (
    <AField label={label}>
      <div className="flex items-center gap-2">
        <span className="text-sm text-white/40">₦</span>
        <input inputMode="decimal" className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none placeholder:text-white/25 focus:border-[#e10613]" value={text} onChange={(e) => change(e.target.value)} placeholder="0" />
      </div>
      {hint && <p className="mt-1 text-[10px] text-white/35">{hint}</p>}
    </AField>
  );
}

export const statusTone = (s) => ({ PUBLISHED: 'green', DRAFT: 'amber', ARCHIVED: 'grey', NEW: 'amber', REVIEWED: 'amber', CALL_BOOKED: 'amber', PROPOSAL_SENT: 'amber', WON: 'green', CLOSED: 'grey' }[s] || 'grey');
