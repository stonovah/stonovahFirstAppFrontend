// CSV export with a spreadsheet-formula injection guard
export const downloadCsv = (filename, rows) => {
  const cell = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const url = URL.createObjectURL(new Blob([rows.map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

export { ago } from './adminLive';

export const money = (currency, amount, isKobo = false) => {
  const value = isKobo ? Number(amount || 0) / 100 : Number(amount || 0);
  const code = currency || 'NGN';
  try {
    return new Intl.NumberFormat('en-NG', { style: 'currency', currency: code }).format(value);
  } catch {
    return `${code} ${value.toFixed(2)}`;
  }
};