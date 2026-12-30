
import { Card, Btn } from '../ui';
import { FiSave } from 'react-icons/fi';
import React, { useState } from 'react';
import { Modal } from '../ui';
import { FormField, inputCls } from '../ui2';

export const Sec = ({ title, sub, children }) => (
  <Card className="space-y-4 p-6">
    <div><h2 className="text-xl font-black">{title}</h2>{sub && <p className="mt-1 text-[11px] text-white/45">{sub}</p>}</div>
    {children}
  </Card>
);

export const Problems = ({ list }) =>
  list.length ? <Card className="space-y-1 border-amber-500/40 p-4 text-xs text-amber-200">{list.map((e) => <p key={e}>• {e}</p>)}</Card> : null;

export function SaveBar({ dirty, changed = [], errors = [], busy, canSave, onDiscard, onSave }) {
  if (!dirty && !errors.length) return null;
  return (
    <Card className="sticky top-16 z-30 flex flex-wrap items-center justify-between gap-3 border-red-600/40 bg-[#1a1010] p-3">
      <span className="text-xs">{dirty ? `Unsaved changes: ${changed.join(', ')}` : 'There are problems to fix'}</span>
      <span className="flex gap-2">
        <Btn variant="soft" onClick={onDiscard}>Discard</Btn>
        <Btn disabled={!canSave || !dirty || errors.length > 0 || busy} onClick={onSave}><FiSave /> {busy ? 'Saving…' : 'Save changes'}</Btn>
      </span>
    </Card>
  );
}

// A confirm dialog with a note box. min 0 makes the note optional.
export function NoteModal({ title, label, min = 0, max = 500, confirmLabel = 'Confirm', checkLabel, children, onConfirm, onClose }) {
  const [note, setNote] = useState('');
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const valid = note.trim().length >= min && (!checkLabel || ok);
  const go = async () => { setBusy(true); try { await onConfirm(note.trim()); } finally { setBusy(false); } };
  return (
    <Modal open onClose={() => !busy && onClose()} width="max-w-lg">
      <div className="space-y-4 p-6">
        <h2 className="pr-10 text-xl font-black">{title}</h2>
        {children && <div className="space-y-2 text-xs leading-relaxed text-white/65">{children}</div>}
        {label && (
          <FormField label={label} required={min > 0} right={<span>{note.length} / {max}</span>} error={note.length > 0 && note.trim().length < min ? `At least ${min} characters.` : ''}>
            <textarea rows={3} maxLength={max} value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} />
          </FormField>
        )}
        {checkLabel && <label className="flex cursor-pointer items-start gap-2 text-xs"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} className="mt-0.5 accent-red-600" />{checkLabel}</label>}
        <div className="flex gap-2"><Btn variant="soft" disabled={busy} onClick={onClose}>Cancel</Btn><Btn disabled={!valid || busy} onClick={go}>{busy ? 'Working…' : confirmLabel}</Btn></div>
      </div>
    </Modal>
  );
}