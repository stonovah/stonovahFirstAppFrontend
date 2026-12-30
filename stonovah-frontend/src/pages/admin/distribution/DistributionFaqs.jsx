import { useState } from 'react';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { Toggle } from '../ui2';
import { useLoad } from '../adminBits';
import { adminDistributionApi as A } from '../../../api/adminDistribution';
import { Panel, Button, Badge, Empty, Dialog, AField, inputCls, useAction } from '../talent/talentKit';
import { confirmDialog } from '../../../components/ConfirmDialog';
import { moved, reorderItems } from './distributionAdminBits';

const blank = { question: '', answer: '', sortOrder: '0', isPublished: true };

export default function DistributionFaqs() {
  const q = useLoad(() => A.faqs.list(), []);
  const { isBusy, run } = useAction();
  const [editing, setEditing] = useState(null);
  const rows = (q.data || []).slice().sort((a, b) => a.sortOrder - b.sortOrder);

  const open = (row) => setEditing(row ? { id: row.id, question: row.question || '', answer: row.answer || '', sortOrder: String(row.sortOrder ?? 0), isPublished: !!row.isPublished } : { ...blank });

  const submit = () => {
    if (!editing.question.trim() || !editing.answer.trim()) return toast.error('Add both a question and an answer.');
    const sortOrder = Number(editing.sortOrder);
    if (!Number.isInteger(sortOrder)) return toast.error('Sort order must be a whole number.');
    const body = { question: editing.question.trim(), answer: editing.answer.trim(), sortOrder, isPublished: editing.isPublished };
    run(() => (editing.id ? A.faqs.update(editing.id, body) : A.faqs.create(body)), editing.id ? 'FAQ saved' : 'FAQ created', async () => { setEditing(null); await q.reload(); });
  };

  const move = (index, delta) => {
    const next = moved(rows, index, delta);
    if (next === rows) return;
    run('reorder', () => A.faqs.reorder(reorderItems(next)), 'Order saved', q.reload);
  };

  const togglePublished = (row, on) => {
    q.setData((items) => items.map((item) => (item.id === row.id ? { ...item, isPublished: on } : item)));
    run('toggle', () => A.faqs.update(row.id, { isPublished: on }), null, q.reload).then((result) => { if (result === undefined) q.reload(); });
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Distribution" title="FAQs" desc="Questions shown on the public Distribution page.">
        <Button onClick={() => open(null)}>New FAQ</Button>
      </PageHeader>

      <Panel title={`FAQs (${rows.length})`}>
        {q.error && <p className="mb-3 text-sm text-red-300">{q.error}</p>}
        {!q.loading && rows.length === 0 && <Empty>No FAQs yet.</Empty>}
        <ul className="divide-y divide-white/[0.06]">
          {rows.map((row, index) => (
            <li key={row.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0 max-w-2xl">
                <p className="text-sm font-bold text-white">{row.question} {row.isPublished ? <Badge tone="green">Live</Badge> : <Badge>Draft</Badge>}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-white/45">{row.answer}</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Button variant="ghost" disabled={index === 0} onClick={() => move(index, -1)}>Up</Button>
                <Button variant="ghost" disabled={index === rows.length - 1} onClick={() => move(index, 1)}>Down</Button>
                <Toggle label={`${row.question} published`} on={!!row.isPublished} onChange={(on) => togglePublished(row, on)} />
                <Button variant="ghost" onClick={() => open(row)}>Edit</Button>
                <Button variant="danger" busy={isBusy('delete')} onClick={async () => { if (!(await confirmDialog({ title: 'Delete this FAQ?', message: 'It is removed from the public Distribution page.', confirmLabel: 'Delete' }))) return; run('delete', () => A.faqs.remove(row.id), 'FAQ deleted', q.reload); }}>Delete</Button>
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
