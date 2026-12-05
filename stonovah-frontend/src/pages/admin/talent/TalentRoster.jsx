// /admin/talent/roster — API: talent list/create (+ everything in RosterEditor), categories list
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { adminTalentApi as A } from '../../../api/adminTalent';
import { apiErrorMessage } from '../../../api/apiClient';
import { validateFiles } from '../../../utils/talentForms';
import { Panel, Button, Badge, Pager, Empty, FilterPills, Dialog, AField, SplitView, inputCls, useDebounced, useAction, statusTone, pretty } from './talentKit';
import RosterEditor from './RosterEditor';

const STATUSES = [['', 'All'], ['ACTIVE', 'Active'], ['DRAFT', 'Draft'], ['ARCHIVED', 'Archived']];
const PROFILE_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const fileCls = 'text-sm text-white/60 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-xs file:font-bold file:text-white';

export default function TalentRoster() {
  const [sp, setSp] = useSearchParams();
  const id = sp.get('id') || '';
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);
  const [dlg, setDlg] = useState(false);
  const [n, setN] = useState({ name: '', category: '', slug: '' });
  const [photo, setPhoto] = useState(null);
  const q = useDebounced(term);
  const { isBusy, run } = useAction();

  const cats = useLoad(() => A.categories.list({ limit: 100 }), []);
  const categories = cats.data?.data || [];
  const list = useLoad(() => A.talent.list({ page, limit: 15, q, status, category }), [page, q, status, category]);
  const rows = list.data?.data || [];

  const pickPhoto = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) { setPhoto(null); return; }
    const problem = validateFiles([file], { max: 1, types: PROFILE_IMAGE_TYPES, typeHelp: 'JPG, PNG, WEBP or GIF' });
    if (problem) { toast.error(problem); return; }
    setPhoto(file);
  };

  const closeCreate = () => { setDlg(false); setPhoto(null); };

  const create = () => {
    if (!n.name.trim() || !n.category) { toast.error('Add a name and choose a category.'); return; }
    run(
      async () => {
        const t = await A.talent.create({ name: n.name.trim(), category: n.category, categories: [n.category], status: 'DRAFT', ...(n.slug.trim() ? { slug: n.slug.trim() } : {}) });
        if (!photo) return { talent: t, photoUploaded: false };
        try {
          await A.talent.media.upload(t.id, [photo], { kind: 'PHOTO', title: 'Profile photo' });
          return { talent: t, photoUploaded: true };
        } catch (error) {
          toast.error(`Talent created, but the profile photo failed to upload: ${apiErrorMessage(error)}`);
          return { talent: t, photoUploaded: false };
        }
      },
      null,
      ({ talent, photoUploaded }) => {
        toast.success(photoUploaded ? 'Talent created with a profile photo' : 'Talent created');
        closeCreate();
        setN({ name: '', category: '', slug: '' });
        list.reload();
        setSp({ id: talent.id }, { replace: true });
      },
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Talent management" title="Talent roster" desc="Profiles, media, credits, rates and availability for everyone you represent.">
        <Button onClick={() => setDlg(true)}>Add talent</Button>
      </PageHeader>

      <SplitView
        list={(
          <Panel>
            <input className={`${inputCls} mb-3`} placeholder="Search name or reference…" value={term}
              onChange={(e) => { setTerm(e.target.value); setPage(1); }} aria-label="Search roster" />
            <select className={`${inputCls} mb-3`} value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} aria-label="Filter by category">
              <option value="">All categories</option>
              {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
            </select>
            <FilterPills options={STATUSES} value={status} onChange={(v) => { setStatus(v); setPage(1); }} />
            {list.error && <p className="mt-3 text-sm text-red-300">{list.error}</p>}
            <ul className="mt-4 divide-y divide-white/[0.06]">
              {rows.map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => setSp({ id: t.id }, { replace: true })}
                    className={`w-full rounded-lg px-2 py-3 text-left hover:bg-white/5 ${id === t.id ? 'bg-white/[0.07]' : ''}`}>
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-white">{t.stageName || t.name}</span>
                      <Badge tone={statusTone(t.status)}>{pretty(t.status)}</Badge>
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-white/45">{t.category}{t.featured ? ' • Featured' : ''}{t.hidden ? ' • Hidden' : ''}</span>
                  </button>
                </li>
              ))}
            </ul>
            {!list.loading && rows.length === 0 && <Empty>No talent matches.</Empty>}
            <Pager meta={list.data?.meta} onPage={setPage} />
          </Panel>
        )}
        detail={id
          ? <RosterEditor key={id} id={id} categories={categories} onChanged={list.reload} onDeleted={() => { setSp({}, { replace: true }); list.reload(); }} />
          : <Panel><Empty>Select someone to edit their profile, or add new talent.</Empty></Panel>}
      />

      {dlg && (
        <Dialog title="Add talent" onClose={closeCreate}>
          <div className="space-y-3">
            <AField label="Name"><input className={inputCls} value={n.name} onChange={(e) => setN((p) => ({ ...p, name: e.target.value }))} /></AField>
            <AField label="Category">
              <select className={inputCls} value={n.category} onChange={(e) => setN((p) => ({ ...p, category: e.target.value }))}>
                <option value="">Choose one</option>
                {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
            </AField>
            <AField label="URL slug (optional)"><input className={inputCls} value={n.slug} onChange={(e) => setN((p) => ({ ...p, slug: e.target.value }))} placeholder="Generated from the name if empty" /></AField>
            <AField label="Profile photo (optional)" hint="JPG, PNG, WEBP or GIF, up to 15 MB. This becomes the public card image.">
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={pickPhoto} className={fileCls} />
            </AField>
            {photo && <p className="truncate text-xs text-white/50">Selected: {photo.name}</p>}
            <p className="text-xs text-white/40">New talent starts as a draft. Publish it when the profile is ready.</p>
            <Button busy={isBusy('action')} onClick={create}>Create draft</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}