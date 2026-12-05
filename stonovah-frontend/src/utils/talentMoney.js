// Talent Management money + query helpers (pure, covered by talentMoney.test.js)
// The API sends kobo either as a decimal string ("33000000") or a number (rates.dayKobo).

const toBig = (v) => {
  if (v === null || v === undefined || v === '') return null;
  try { return BigInt(typeof v === 'number' ? Math.trunc(v) : String(v).trim()); } catch { return null; }
};

// kobo -> "₦330,000" ("₦330,000.50" when there are kobo left over). null -> fallback.
export function formatKobo(value, { currency = 'NGN', fallback = '—' } = {}) {
  const k = toBig(value);
  if (k === null) return fallback;
  const neg = k < 0n;
  const abs = neg ? -k : k;
  const naira = abs / 100n;
  const rem = abs % 100n;
  const whole = naira.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const sym = currency === 'NGN' ? '₦' : `${currency} `;
  return `${neg ? '-' : ''}${sym}${whole}${rem ? `.${rem.toString().padStart(2, '0')}` : ''}`;
}

// naira (user input, may include commas) -> kobo integer; invalid -> null
export function nairaToKobo(input) {
  const s = String(input ?? '').replace(/[,\s₦]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [w, f = ''] = s.split('.');
  return Number(w) * 100 + Number((f + '00').slice(0, 2));
}

// Rate shown on a public card. Respects rateVisible; day rate lives in rates.dayKobo.
export function displayDayRate(talent, fallback = 'Request rate') {
  if (!talent?.rateVisible) return fallback;
  const k = talent?.rates?.dayKobo;
  return k === undefined || k === null ? fallback : formatKobo(k, { currency: talent.rateCurrency || 'NGN' });
}

// Suggested admin booking amount in kobo: talent day rate x whole/partial days.
export function suggestedBookingKobo(talent, startsAt, endsAt) {
  const day = toBig(talent?.rates?.dayKobo);
  if (day === null || day <= 0n) return null;
  const start = startsAt ? new Date(startsAt) : null;
  const end = endsAt ? new Date(endsAt) : null;
  let days = 1;
  if (start && end && !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end > start) {
    days = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / 86400000));
  }
  return Number(day * BigInt(days));
}

// Kobo -> plain naira string suitable for an editable amount input.
export function koboToInput(value) {
  const k = toBig(value);
  if (k === null) return '';
  const naira = k / 100n;
  const rem = k % 100n;
  return rem ? `${naira}.${rem.toString().padStart(2, '0')}` : `${naira}`;
}

// Query params: JSON-encode facets/specs, repeat nothing, drop empties.
export function buildTalentQuery(f = {}) {
  const out = {};
  for (const [k, v] of Object.entries(f)) {
    if (v === undefined || v === null || v === '') continue;
    if ((k === 'facets' || k === 'specs') && typeof v === 'object') {
      if (Object.keys(v).length) out[k] = JSON.stringify(v);
    } else if (Array.isArray(v)) {
      if (v.length) out[k] = v.join(',');
    } else out[k] = v;
  }
  return out;
}