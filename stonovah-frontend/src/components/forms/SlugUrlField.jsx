import { useEffect, useRef, useState } from 'react';
import { FiCheck, FiCopy, FiRefreshCw } from 'react-icons/fi';
import { absoluteUrl, copyText, normalizeSlug } from '../../utils/slug';

export default function SlugUrlField({
  label = 'Custom URL slug',
  value = '',
  onChange,
  basePath = '/events/',
  previewSlug = '',
  suggestion = '',
  checkAvailability,
  localError = '',
  disabled = false,
  placeholder = 'e.g. lagos-summer-fest',
}) {
  const normalized = normalizeSlug(value);
  const [availability, setAvailability] = useState(null);
  const [checking, setChecking] = useState(false);
  const [copied, setCopied] = useState(false);
  const checkRef = useRef(checkAvailability);
  useEffect(() => { checkRef.current = checkAvailability; }, [checkAvailability]);

  useEffect(() => {
    if (!checkRef.current || localError || !normalized) {
      setAvailability(null);
      setChecking(false);
      return undefined;
    }
    let active = true;
    setChecking(true);
    const timer = setTimeout(() => {
      checkRef.current(normalized)
        .then((result) => { if (active) setAvailability(result); })
        .catch(() => { if (active) setAvailability(null); })
        .finally(() => { if (active) setChecking(false); });
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [normalized, localError]);

  const displaySlug = normalized || normalizeSlug(previewSlug);
  const fullUrl = displaySlug ? absoluteUrl(`${basePath}${encodeURIComponent(displaySlug)}`) : '';
  const error = localError || (availability && !availability.available ? availability.reason : '');
  const available = !error && availability?.available;

  const handleCopy = async () => {
    if (!fullUrl) return;
    try {
      if (await copyText(fullUrl)) {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch { /* clipboard unavailable */ }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-[10px] text-neutral-400">
        <label>{label}</label>
        <span>Optional — leave blank to generate from name</span>
      </div>
      <div className="flex items-center bg-neutral-900 border border-neutral-800 rounded-xl focus-within:border-[#FFBF00] overflow-hidden">
        <span className="px-3 py-2.5 text-neutral-500 text-xs border-r border-neutral-800 whitespace-nowrap">
          stonovah.com{basePath}
        </span>
        <input
          type="text"
          value={value}
          disabled={disabled}
          maxLength={80}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value.toLowerCase())}
          className="flex-1 min-w-0 bg-transparent px-3 py-2.5 text-white font-bold text-xs focus:outline-none"
        />
        {suggestion && suggestion !== normalized && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(suggestion)}
            title="Use suggested slug"
            className="px-2.5 py-2.5 text-neutral-400 hover:text-[#FFBF00] border-l border-neutral-800"
          >
            <FiRefreshCw className="text-xs" />
          </button>
        )}
      </div>
      {fullUrl && (
        <div className="flex items-center justify-between gap-2 text-[10px] text-neutral-400 bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2">
          <span className="truncate font-mono" title={fullUrl}>
            {fullUrl}
          </span>
          <button type="button" onClick={handleCopy} className="flex items-center gap-1 text-neutral-300 hover:text-[#FFBF00] shrink-0">
            {copied ? <FiCheck className="text-emerald-400" /> : <FiCopy />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      )}
      {checking && <p className="text-[10px] text-neutral-500">Checking availability…</p>}
      {error && <p className="text-[10px] text-red-400">{error}</p>}
      {available && <p className="text-[10px] text-emerald-400">This URL is available.</p>}
      {availability?.suggestions?.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] text-neutral-500">Try:</span>
          {availability.suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onChange(s)}
              className="text-[10px] text-[#FFBF00] bg-[#FFBF00]/10 border border-[#FFBF00]/30 rounded px-2 py-0.5 hover:bg-[#FFBF00]/20"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
