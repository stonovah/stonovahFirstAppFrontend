import { useState } from 'react';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { Toggle } from '../ui2';
import { useLoad } from '../adminBits';
import { adminMusicApi as A } from '../../../api/adminMusic';
import { Panel, Button, Badge, Empty, Dialog, AField, inputCls, useAction } from '../talent/talentKit';
import { confirmDialog } from '../../../components/ConfirmDialog';

const blank = { question: '', answer: '', sortOrder: '0', isPublished: true };

export default function MusicFaqs() {
  const q = useLoad(() => A.faqs.list(), []);
  const { isBusy, run } = useAction();
  const [editing, setEditing] = useState(null);
  const rows = (q.data || []).slice().sort((a, b) => a.sortOrder - b.sortOrder);

  const open = (f) => setEditing(f ? { id: f.id, question: f.question || '', answer: f.answer || '', sortOrder: String(f.sortOrder ?? 0), isPublished: !!f.isPublished } : { ...blank });

  const submit = () => {
    if (!editing.question.trim() || !editing.answer.trim()) return toast.error('Add both a question and an answer.');
    const sortOrder = Number(editing.sortOrder);
    if (!Number.isInteger(sortOrder)) return toast.error('Sort order must be a whole number.');
    const body = { question: editing.question.trim(), answer: editing.answer.trim(), sortOrder, isPublished: editing.isPublished };
    run(() => (editing.id ? A.faqs.update(editing.id, body) : A.faqs.create(body)), editing.id ? 'FAQ saved' : 'FAQ created', async () => { setEditing(null); await q.reload(); });
  };

  const move = (index, dir) => {
    const next = [...rows];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    run('reorder', () => A.faqs.reorder(next.map((x) => x.id)), 'Order saved', q.reload);
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Music" title="FAQs" desc="Questions shown on the public Music FAQ page.">
        <Button onClick={() => open(null)}>New FAQ</Button>
      </PageHeader>

      <Panel title={`FAQs (${rows.length})`}>
        {q.error && <p className="mb-3 text-sm text-red-300">{q.error}</p>}
        {!q.loading && rows.length === 0 && <Empty>No FAQs yet.</Empty>}
        <ul className="divide-y divide-white/[0.06]">
          {rows.map((f, i) => (
            <li key={f.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0 max-w-2xl">
                <p className="text-sm font-bold text-white">{f.question} {f.isPublished ? <Badge tone="green">Live</Badge> : <Badge>Draft</Badge>}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-white/45">{f.answer}</p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="ghost" disabled={i === 0} onClick={() => move(i, -1)}>↑</Button>
                <Button variant="ghost" disabled={i === rows.length - 1} onClick={() => move(i, 1)}>↓</Button>
                <Toggle label={`${f.question} published`} on={!!f.isPublished} onChange={(on) => {
                  const prev = q.data;
                  q.setData((rows) => rows.map((x) => (x.id === f.id ? { ...x, isPublished: on } : x)));
                  run('toggle', () => A.faqs.update(f.id, { isPublished: on }), null, q.reload).then((r) => { if (r === undefined) q.setData(prev); });
                }} />
                <Button variant="ghost" onClick={() => open(f)}>Edit</Button>
                <Button variant="danger" busy={isBusy('delete')} onClick={async () => { if (!(await confirmDialog({ title: 'Delete this FAQ?', message: 'This removes it from the public Music FAQ page.', confirmLabel: 'Delete' }))) return; run('delete', () => A.faqs.remove(f.id), 'FAQ deleted', q.reload); }}>Delete</Button>
              </div>
            </li>
          ))}
        </ul>
      </Panel>

      {editing && (
        <Dialog title={editing.id ? 'Edit FAQ' : 'New FAQ'} onClose={() => setEditing(null)}>
          <div className="space-y-3">
            <AField label="Question"><input className={inputCls} value={editing.question} onChange={(e) => setEditing((p) => ({ ...p, question: e.target.value }))} /></AField>
            <AField label="Answer"><textarea rows={5} className={inputCls} value={editing.answer} onChange={(e) => setEditing((p) => ({ ...p, answer: e.target.value }))} /></AField>
            <AField label="Sort order"><input inputMode="numeric" className={inputCls} value={editing.sortOrder} onChange={(e) => setEditing((p) => ({ ...p, sortOrder: e.target.value }))} /></AField>
            <div className="flex items-center justify-between rounded-lg bg-black/30 p-3"><span className="text-sm text-white/70">Published</span><Toggle label="Published" on={editing.isPublished} onChange={(on) => setEditing((p) => ({ ...p, isPublished: on }))} /></div>
            <Button busy={isBusy('save')} onClick={submit}>{editing.id ? 'Save FAQ' : 'Create FAQ'}</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
