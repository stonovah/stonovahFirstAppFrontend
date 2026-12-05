// Pure helpers for the public Talent forms (covered by talentForms.test.js)

// Whole years between a YYYY-MM-DD date of birth and `now`. Parsed by parts so time zones can't shift the day.
export function ageFrom(dob, now = new Date()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dob || ''));
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < mo || (now.getMonth() + 1 === mo && now.getDate() < d)) age -= 1;
  return age;
}

// <input type="datetime-local"> value -> ISO string (or undefined when empty/invalid)
export function toIso(local) {
  if (!local) return undefined;
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export const DOC_TYPES = [
  'application/pdf', 'image/png', 'image/jpeg', 'image/webp',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

// Matches the backend limits: up to 10 files, 15 MiB each, allow-listed types. '' means OK.
export function validateFiles(files, { max = 10, maxBytes = 15 * 1024 * 1024, types = DOC_TYPES, typeHelp = 'PDF, PNG, JPG, WEBP, DOC or DOCX' } = {}) {
  if (files.length > max) return `Attach at most ${max} files.`;
  for (const f of files) {
    if (f.size === 0) return `${f.name} is empty.`;
    if (f.size > maxBytes) return `${f.name} is larger than 15 MB.`;
    if (!types.includes(f.type)) return `${f.name}: only ${typeHelp} files are accepted.`;
  }
  return '';
}

// 1-20 date ranges, each with a valid start and an end after the start. '' means OK.
export function validateDates(dates) {
  if (dates.length < 1) return 'Add at least one date.';
  if (dates.length > 20) return 'Add at most 20 dates.';
  for (const [i, d] of dates.entries()) {
    const s = toIso(d.startsAt); const e = toIso(d.endsAt);
    if (!s || !e) return `Date ${i + 1}: choose a start and an end.`;
    if (new Date(e) <= new Date(s)) return `Date ${i + 1}: the end must be after the start.`;
  }
  return '';
}

export const MEDIA_TYPES = [
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf',
  'video/mp4', 'video/webm', 'audio/webm', 'audio/mpeg', 'audio/mp3',
  'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/x-m4a',
];