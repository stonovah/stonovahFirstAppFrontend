import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiArrowLeft, FiCalendar, FiDownload, FiFileText, FiMail, FiPhone, FiSave } from 'react-icons/fi';
import { Card, Pill, Btn, Modal } from '../ui';
import { FormField, inputCls, Select } from '../ui2';
import { useLoad, ErrorLine, KV } from '../adminBits';
import { fmtDate, ago } from '../adminLive';
import { apiErrorMessage } from '../../../api/apiClient';
import { openSigned } from '../../../api/pubHttp';
import { adminPublishingApi as A } from '../../../api/adminPublishing';
import { usePubConfig, fmtBytes } from './pubLive';
import { usePubAccess } from './usePubAccess';
import { mono, ngn, REQ_STATUS, QUOTE_STATUS, PROJECT_STATUS, PROJECT_STAGE } from './pubAdmin';
import { Tag, useStaffOptions, detailRows } from './pubAdminBits';

function MeetingModal({ id, onClose, onDone }) {
  const [at, setAt] = useState('');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const valid = at && new Date(at) > new Date();
  const go = async () => {
    setBusy(true);
    try {
      const r = await A.requests.meeting(id, { meetingAt: new Date(at).toISOString(), ...(link.trim() ? { meetingLink: link.trim() } : {}) });
      r.emailSent ? toast.success('Meeting set and the client was emailed') : toast.error('Meeting saved, but the email could not be sent. Tell the client yourself.');
      onDone();
    } catch (e) { toast.error(apiErrorMessage(e)); setBusy(false); }
  };
  return (
    <Modal open onClose={() => !busy && onClose()} width="max-w-lg">
      <div className="space-y-4 p-6">
        <h2 className="pr-10 text-xl font-black">Schedule a discovery meeting</h2>
        <FormField label="Date and time (your local time)" required error={at && !valid ? 'Choose a time in the future' : ''}><input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} className={inputCls} /></FormField>
        <FormField label="Meeting link (optional)" hint="If empty, the client is told we will contact them on the details they gave."><input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" className={inputCls} /></FormField>
        <p className="text-[10px] text-white/40">The client gets one email. A request that already has a quote out keeps its status.</p>
        <div className="flex gap-2"><Btn variant="soft" disabled={busy} onClick={onClose}>Cancel</Btn><Btn disabled={!valid || busy} onClick={go}>{busy ? 'Working…' : 'Set meeting'}</Btn></div>
      </div>
    </Modal>
  );
}

function DeclineModal({ id, onClose, onDone }) {
  const [reason, setReason] = useState('');
  const [notify, setNotify] = useState(false);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { const r = await A.requests.decline(id, { reason: reason.trim(), notifyClient: notify }); toast.success(notify && !r.emailSent ? 'Declined, but the email could not be sent' : 'Request declined'); onDone(); }
    catch (e) { toast.error(apiErrorMessage(e)); setBusy(false); }
  };
  return (
    <Modal open onClose={() => !busy && onClose()} width="max-w-lg">
      <div className="space-y-4 p-6">
        <h2 className="pr-10 text-xl font-black">Decline this request?</h2>
        <FormField label="Reason (kept internally)" required><textarea rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls} /></FormField>
        <label className="flex cursor-pointer items-start gap-2 text-xs"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="mt-0.5 accent-red-600" />Also send the author a polite decline email (the reason is not included).</label>
        <div className="flex gap-2"><Btn variant="soft" disabled={busy} onClick={onClose}>Cancel</Btn><Btn disabled={busy || reason.trim().length < 3} onClick={go}>{busy ? 'Working…' : 'Decline request'}</Btn></div>
      </div>
    </Modal>
  );
}

function ConvertModal({ id, can, onClose, onDone }) {
  const [contract, setContract] = useState('');
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { onDone(await A.requests.convert(id, { ...(title.trim() ? { title: title.trim() } : {}), ...(can.finance && contract !== '' ? { contract: Number(contract) } : {}) })); }
    catch (e) { toast.error(apiErrorMessage(e)); setBusy(false); }
  };
  return (
    <Modal open onClose={() => !busy && onClose()} width="max-w-lg">
      <div className="space-y-4 p-6">
        <h2 className="pr-10 text-xl font-black">Start a project without a quote</h2>
        <p className="text-xs leading-relaxed text-white/60">For work agreed outside the quote flow. Any open quote on this request is switched off. If an accepted quote exists, convert the quote instead so its scope and payment plan carry over.</p>
        <FormField label="Project title (optional)"><input value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} className={inputCls} /></FormField>
        {can.finance && <FormField label="Contract value (₦, optional)"><input type="number" min="0" value={contract} onChange={(e) => setContract(e.target.value)} className={inputCls} /></FormField>}
        <div className="flex gap-2"><Btn variant="soft" disabled={busy} onClick={onClose}>Cancel</Btn><Btn disabled={busy} onClick={go}>{busy ? 'Working…' : 'Create project'}</Btn></div>
      </div>
    </Modal>
  );
}

export default function PubRequestDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { can } = usePubAccess();
  const { config } = usePubConfig();
  const staff = useStaffOptions();
  const d = useLoad(() => A.requests.get(id), [id]);
  const [dlg, setDlg] = useState(null);
  const [note, setNote] = useState('');
  const r = d.data;

  if (!r) return d.error ? <Card className="p-10 text-center">{d.error} <Link to="/admin/publishing/requests" className="text-red-400 underline">Back to requests</Link></Card> : <p className="font-mono text-xs font-bold">LOADING…</p>;

  const closed = ['ACCEPTED', 'DECLINED'].includes(r.status);
  const act = async (fn, ok) => { try { await fn(); if (ok) toast.success(ok); d.reload(); } catch (e) { toast.error(apiErrorMessage(e)); } };
  const close = () => setDlg(null);
  const done = () => { close(); d.reload(); };
  const wa = (() => { const n = String(r.contact.phone || '').replace(/\D/g, ''); return n ? `https://wa.me/${n.startsWith('0') ? `234${n.slice(1)}` : n}` : null; })();
  const createQuote = async () => { try { const q = await A.quotes.create({ requestId: id }); toast.success('Draft quote created'); navigate(`/admin/publishing/quotes/${q.id}`); } catch (e) { toast.error(apiErrorMessage(e)); } };
  const rows = [['Service', r.serviceName], ['Book title', r.book.title], ['Word count', r.book.wordCount?.toLocaleString('en-NG')], ['Timeline', r.book.timeline], ['Budget', r.book.budgetLabel], ['Wants', r.book.responsePref && (r.book.responsePref === 'MEETING' ? 'A meeting' : 'A quotation')], ...detailRows(r.details, config?.intake)];

  return (
    <>
      <Card className="flex flex-wrap items-center gap-3 p-3 text-[11px]">
        <Link to="/admin/publishing/requests" className="flex items-center gap-2 font-bold hover:text-red-400"><FiArrowLeft /> Back to requests</Link>
        <span className="text-white/40">/</span><b className="rounded bg-neutral-900 px-2 py-1 font-mono">{r.reference}</b>
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-8">
          <Card className="space-y-4 border-l-4 border-l-red-600 p-6">
            <div className="flex flex-wrap items-center gap-2"><Tag map={REQ_STATUS} value={r.status} /><Pill>{r.serviceName}</Pill><Pill>Received {fmtDate(r.submittedAt)}</Pill></div>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div><h1 className="text-3xl font-black md:text-4xl">{r.contact.name}</h1>{r.book.title && <p className="mt-1 text-sm text-white/55">“{r.book.title}”</p>}</div>
              <div className="space-y-1 text-xs text-white/70">
                <a href={`mailto:${r.contact.email}`} className="flex items-center gap-2 hover:text-white"><FiMail className="text-red-500" /> {r.contact.email}</a>
                {r.contact.phone && <a href={`tel:${r.contact.phone}`} className="flex items-center gap-2 hover:text-white"><FiPhone className="text-red-500" /> {r.contact.phone}</a>}
                {wa && <a href={wa} target="_blank" rel="noreferrer" className="block hover:text-white">WhatsApp</a>}
              </div>
            </div>
          </Card>

          <Card className="space-y-4 p-6">
            <p className={`${mono} text-red-400`}>Brief</p>
            <div className="grid gap-2 md:grid-cols-2">{rows.filter(([, v]) => v).map(([k, v]) => <KV key={k} k={String(k).toUpperCase()} v={v} />)}</div>
            {r.message && <div className="rounded-xl bg-neutral-900 p-4"><span className="mb-1 block text-[9px] font-bold text-neutral-500">MESSAGE</span><p className="whitespace-pre-line text-sm leading-relaxed text-neutral-200">{r.message}</p></div>}
          </Card>

          <Card className="space-y-3 p-6">
            <h2 className="text-xl font-black">Attachments ({r.files.length})</h2>
            {!r.files.length && <p className="text-xs text-white/40">No files were attached.</p>}
            {r.files.map((f) => (
              <div key={f.id} className="flex items-center gap-3 rounded-xl bg-neutral-900 p-3">
                <span className="flex h-10 w-10 items-center justify-center rounded bg-red-950 text-red-400"><FiFileText /></span>
                <div className="min-w-0 flex-1"><b className="block truncate text-sm">{f.name}</b><span className="text-[10px] text-white/45">{fmtBytes(f.sizeBytes)} · stored privately · not virus scanned</span></div>
                <Btn variant="soft" onClick={() => act(async () => openSigned(await A.requests.fileUrl(id, f.id)))}><FiDownload /> Open</Btn>
              </div>
            ))}
            <p className="text-[10px] text-white/35">Opening a file creates a 5-minute link and is recorded in the activity log.</p>
          </Card>

          {(r.quotes.length > 0 || r.projects.length > 0) && (
            <Card className="space-y-3 p-6">
              <h2 className="text-xl font-black">Linked work</h2>
              {r.quotes.map((x) => <Link key={x.id} to={`/admin/publishing/quotes/${x.id}`} className="flex items-center justify-between gap-3 rounded-lg bg-neutral-900 p-3 text-xs hover:bg-neutral-800"><span><b className="font-mono">{x.reference}</b> <span className="text-white/40">V{x.version}</span><span className="ml-3 text-white/55">{ngn(x.totalKobo, true)}</span></span><Tag map={QUOTE_STATUS} value={x.status} /></Link>)}
              {r.projects.map((x) => <Link key={x.id} to={`/admin/publishing/projects/${x.id}`} className="flex items-center justify-between gap-3 rounded-lg bg-neutral-900 p-3 text-xs hover:bg-neutral-800"><span><b className="font-mono">{x.reference}</b><span className="ml-3 text-white/55">{PROJECT_STAGE[x.stage]}</span></span><Tag map={PROJECT_STATUS} value={x.status} /></Link>)}
            </Card>
          )}
        </div>

        <div className="space-y-6 xl:col-span-4">
          <Card className="space-y-3 p-5">
            <span className={`${mono} text-white/45`}>Workflow</span>
            <div className="grid grid-cols-2 gap-2">
              {r.status === 'IN_REVIEW'
                ? <Btn variant="soft" disabled={!can.write} onClick={() => act(() => A.requests.setStatus(id, { status: 'NEW' }), 'Marked as new')}>Back to new</Btn>
                : <Btn variant="soft" disabled={!can.write || r.status === 'ACCEPTED' || r.status === 'QUOTE_SENT'} onClick={() => act(() => A.requests.setStatus(id, { status: 'IN_REVIEW' }), 'Marked in review')}>{r.status === 'DECLINED' ? 'Reopen' : 'Mark in review'}</Btn>}
              <Btn variant="soft" disabled={!can.write || closed} onClick={() => setDlg('meeting')}><FiCalendar /> Meeting</Btn>
            </div>
            {r.meeting.at && <p className="rounded-lg bg-neutral-900 p-3 text-xs text-white/65">Meeting: <b>{fmtDate(r.meeting.at)}</b>{r.meeting.link && <> · <a href={r.meeting.link} target="_blank" rel="noreferrer" className="text-red-400 underline">join link</a></>}</p>}
            {r.status === 'DECLINED' && r.declineNote && <p className="rounded-lg bg-neutral-900 p-3 text-xs text-white/65"><b>Decline reason:</b> {r.declineNote}</p>}
            <Btn variant="soft" className="w-full" disabled={!can.write || closed} onClick={() => setDlg('decline')}>Decline request</Btn>
          </Card>

          <Card className="space-y-3 p-5">
            <span className={`${mono} text-white/45`}>Lead editor</span>
            <Select value={r.assignedTo?.id || ''} disabled={!can.write} onChange={(v) => act(() => A.requests.assign(id, { adminUserId: v || null }), 'Assignment updated')}
              options={[{ value: '', label: 'Unassigned' }, ...(r.assignedTo && !staff.options.some((o) => o.value === r.assignedTo.id) ? [{ value: r.assignedTo.id, label: r.assignedTo.email }] : []), ...staff.options]} />
            {!staff.full && <p className="text-[10px] text-white/35">Only a Lead editor can see the full team list, so you can assign to yourself here.</p>}
          </Card>

          <Card className="space-y-3 p-5">
            <span className={`${mono} text-white/45`}>Next step</span>
            <Btn className="w-full" disabled={!can.write || closed} onClick={createQuote}><FiFileText /> Create a quote</Btn>
            <Btn variant="soft" className="w-full" disabled={!can.write || closed} onClick={() => setDlg('convert')}>Start project without a quote</Btn>
          </Card>

          <Card className="space-y-3 p-5">
            <div className="flex items-center justify-between"><span className={`${mono} text-white/45`}>Internal notes</span><Pill>Team only</Pill></div>
            <textarea rows={3} maxLength={2000} value={note} disabled={!can.write} onChange={(e) => setNote(e.target.value)} placeholder="Add a private note…" className={inputCls} />
            <Btn disabled={!can.write || !note.trim()} onClick={() => act(async () => { await A.requests.addNote(id, { body: note.trim() }); setNote(''); }, 'Note saved')}><FiSave /> Post note</Btn>
            <div className="max-h-72 space-y-2 overflow-y-auto">{r.notes.map((n) => <div key={n.id} className="rounded-lg bg-neutral-900 p-3"><div className="flex justify-between gap-2 text-[10px]"><b className="break-all">{n.authorEmail}</b><span className="shrink-0 text-white/40">{ago(n.createdAt)}</span></div><p className="mt-1 whitespace-pre-line text-xs text-white/70">{n.body}</p></div>)}</div>
          </Card>

          <Card className="space-y-3 p-5">
            <span className={`${mono} text-white/45`}>Activity</span>
            <div className="max-h-80 space-y-2 overflow-y-auto">{r.activity.map((a) => <div key={a.id} className="border-l-2 border-red-600 bg-neutral-900 px-3 py-2"><div className="flex justify-between gap-2 text-[10px]"><b className="break-all">{a.actor}</b><span className="shrink-0 text-white/40">{ago(a.createdAt)}</span></div><p className="mt-1 text-xs text-white/70">{a.message}</p></div>)}</div>
          </Card>
        </div>
      </div>

      <ErrorLine>{d.error}</ErrorLine>
      {dlg === 'meeting' && <MeetingModal id={id} onClose={close} onDone={done} />}
      {dlg === 'decline' && <DeclineModal id={id} onClose={close} onDone={done} />}
      {dlg === 'convert' && <ConvertModal id={id} can={can} onClose={close} onDone={(p) => { toast.success('Project created'); navigate(`/admin/publishing/projects/${p.id}`); }} />}
    </>
  );
}