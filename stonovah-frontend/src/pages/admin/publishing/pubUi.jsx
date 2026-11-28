import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiUploadCloud, FiFileText, FiTrash2 } from 'react-icons/fi';
import { fmtBytes } from './pubLive';

// One import path for public pages: the admin kit plus the pieces public pages need.
export { Card, Pill, Btn, Modal, Img, CountUp, Bar, fadeUp } from '../ui';
export { FormField, Toggle, Select, Pagination, inputCls } from '../ui2';

export const mono = 'font-mono text-[10px] font-bold uppercase tracking-[0.18em]';

export const Eyebrow = ({ children }) => (
  <p className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-red-500">
    <span className="h-1.5 w-1.5 rounded-full bg-red-500" />{children}
  </p>
);

export const Heading = ({ children, className = '' }) => (
  <h1 className={`text-4xl font-black leading-[1.05] tracking-tight md:text-6xl ${className}`}>{children}</h1>
);

const btn = {
  primary: 'bg-[#e10613] text-white hover:bg-[#c40510]',
  dark: 'bg-white/[0.07] text-white hover:bg-white/[0.12]',
  outline: 'border border-white/15 bg-white/[0.03] text-white hover:border-white/30',
};
// A button that is really a router link (to) or a normal link (href).
export function LinkBtn({ to, href, variant = 'primary', className = '', children, ...rest }) {
  const cls = `${btn[variant]} inline-flex items-center justify-center gap-2 rounded-md px-5 py-3 text-[11px] font-bold uppercase tracking-[0.12em] transition-colors ${className}`;
  return to ? <Link to={to} className={cls} {...rest}>{children}</Link> : <a href={href} className={cls} {...rest}>{children}</a>;
}

export const Loading = ({ label = 'Loading…' }) => (
  <div className="flex items-center justify-center gap-3 py-16 font-mono text-xs text-white/50">
    <motion.span animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.9, ease: 'linear' }} className="h-4 w-4 rounded-full border-2 border-white/20 border-t-red-500" />
    {label}
  </div>
);

export const ErrorLine = ({ children }) =>
  children ? <p className="rounded-xl border border-red-500/20 bg-red-500/6 p-3 font-mono text-xs font-bold text-red-400">{children}</p> : null;

export function Breadcrumb({ items }) {
  return (
    <nav className={`${mono} flex flex-wrap items-center gap-2 text-[10px] text-white/45`}>
      {items.map((it, i) => (
        <React.Fragment key={it.label}>
          {i > 0 && <span className="text-white/20">/</span>}
          {it.to ? <Link to={it.to} className="hover:text-white">{it.label}</Link> : <span className="text-red-400">{it.label}</span>}
        </React.Fragment>
      ))}
    </nav>
  );
}

// Holds the real File objects (the admin DropZone keeps only names, so it cannot upload).
// types: allowed extensions without dots, e.g. ['pdf','docx'].
export function FilePicker({ files = [], onChange, types, multiple = false, maxFiles = 1, maxBytes, title, hint }) {
  const ref = useRef(null);
  const [drag, setDrag] = useState(false);
  const [err, setErr] = useState('');

  const take = (list) => {
    const incoming = [...list];
    const ext = (f) => f.name.split('.').pop().toLowerCase();
    const bad = types && incoming.find((f) => !types.includes(ext(f)));
    if (bad) return setErr(`"${bad.name}" is not an allowed type. Use ${types.join(', ')}.`);
    const big = maxBytes && incoming.find((f) => f.size > maxBytes);
    if (big) return setErr(`"${big.name}" is larger than ${fmtBytes(maxBytes)}.`);
    const next = multiple ? [...files, ...incoming] : incoming.slice(0, 1);
    if (next.length > maxFiles) return setErr(`You can attach up to ${maxFiles} file${maxFiles === 1 ? '' : 's'}.`);
    setErr('');
    return onChange(next);
  };

  return (
    <div className="space-y-2">
      <input ref={ref} type="file" multiple={multiple} accept={types?.map((t) => `.${t}`).join(',')} className="hidden" onChange={(e) => { take(e.target.files); e.target.value = ''; }} />
      <div
        onClick={() => ref.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); take(e.dataTransfer.files); }}
        className={`cursor-pointer rounded-xl border border-dashed p-6 text-center transition-colors ${drag ? 'border-red-500/60 bg-red-500/6' : 'border-white/15 bg-white/2 hover:border-white/35'}`}
      >
        <FiUploadCloud className="mx-auto mb-2 text-2xl text-red-500" />
        <b className="block text-sm">{title}</b>
        {hint && <span className="mt-1 block text-[10px] text-white/45">{hint}</span>}
        <span className="mt-3 inline-block rounded-md bg-white/[0.07] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider">Browse files</span>
      </div>
      {err && <p className="text-[10px] font-semibold text-red-400">{err}</p>}
      {files.map((f, i) => (
        <div key={`${f.name}-${i}`} className="flex items-center gap-3 rounded-lg border border-white/[0.07] bg-white/3 px-3 py-2 text-xs">
          <FiFileText className="shrink-0 text-red-500" />
          <span className="flex-1 truncate font-mono">{f.name}</span>
          <span className="text-white/45">{fmtBytes(f.size)}</span>
          <button type="button" aria-label="Remove file" onClick={() => onChange(files.filter((_, j) => j !== i))} className="cursor-pointer text-white/40 hover:text-red-400"><FiTrash2 /></button>
        </div>
      ))}
    </div>
  );
}