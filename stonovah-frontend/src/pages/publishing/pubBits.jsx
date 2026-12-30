import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { FiInbox } from 'react-icons/fi';
import { Eyebrow } from '../admin/publishing/pubUi';

export function Reveal({ children, delay = 0, className = '' }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.45, delay }}>
      {children}
    </motion.div>
  );
}

export function SectionHead({ eyebrow, title, sub, right }) {
  return (
    <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
        {sub && <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/55">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function EmptyState({ icon: Icon = FiInbox, title, message, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/2 px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-white/4"><Icon className="text-xl text-white/40" /></div>
      <h3 className="mt-5 text-base font-bold">{title}</h3>
      {message && <p className="mt-2 max-w-sm text-xs leading-relaxed text-white/50">{message}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

// Single choice as buttons. Clicking the chosen one again clears it when clearable.
export function ChipChoice({ value, onChange, options, clearable = false }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value === o.key;
        return (
          <button key={o.key} type="button" onClick={() => onChange(clearable && on ? '' : o.key)}
            className={`cursor-pointer rounded-md border px-4 py-2.5 text-xs font-bold transition-colors ${on ? 'border-red-600 bg-red-600 text-white' : 'border-white/10 bg-white/3 text-white/65 hover:border-white/25'}`}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// Multiple choice with Select all / Clear.
export function CheckList({ value = [], onChange, options }) {
  const toggle = (k) => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k]);
  return (
    <div className="space-y-3">
      <div className="flex gap-4 font-mono text-[10px] font-bold uppercase tracking-wider">
        <button type="button" onClick={() => onChange(options.map((o) => o.key))} className="cursor-pointer text-red-400 hover:text-red-300">Select all {options.length}</button>
        <button type="button" onClick={() => onChange([])} className="cursor-pointer text-white/45 hover:text-white">Clear</button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => {
          const on = value.includes(o.key);
          return (
            <label key={o.key} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-xs transition-colors ${on ? 'border-red-600/60 bg-red-600/10' : 'border-white/10 bg-white/2 hover:border-white/25'}`}>
              <input type="checkbox" checked={on} onChange={() => toggle(o.key)} className="mt-0.5 accent-red-600" />
              <span className="font-semibold text-white/85">{o.label}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

export function Accordion({ items }) {
  const [open, setOpen] = useState(null);
  return (
    <div className="space-y-3">
      {items.map((it) => {
        const on = open === it.id;
        return (
          <div key={it.id} className={`rounded-xl border bg-[#161616] transition-colors ${on ? 'border-red-600/40' : 'border-white/[0.07]'}`}>
            <button type="button" onClick={() => setOpen(on ? null : it.id)} className="flex w-full cursor-pointer items-start justify-between gap-4 p-5 text-left">
              <span className="text-base font-bold">{it.question}</span>
              <span className={`mt-1 shrink-0 font-mono text-lg leading-none text-red-500 transition-transform ${on ? 'rotate-45' : ''}`}>+</span>
            </button>
            {on && <div className="whitespace-pre-line px-5 pb-5 text-sm leading-relaxed text-white/60">{it.answer}</div>}
          </div>
        );
      })}
    </div>
  );
}