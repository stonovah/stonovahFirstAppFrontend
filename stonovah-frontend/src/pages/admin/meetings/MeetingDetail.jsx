import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  FiArrowLeft, FiCopy, FiEdit3, FiMail, FiPlay, FiSquare, FiTrash2, FiUserCheck, FiUserX, FiVideo,
} from 'react-icons/fi';
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { meetingAdminApi } from '../../../api/academy';
import { confirmDialog } from '../../../components/ConfirmDialog';
import { Panel, Button, Badge, Empty, Dialog, AField, inputCls, useAction, fmtDate } from '../talent/talentKit';
import { statusTone, pretty, toLocal, toIso, joinLink, copyText } from './meetingsAdminBits';

export default function MeetingDetail() {
  const { id } = useParams();
  const { isBusy, run } = useAction();
  const q = useLoad(() => meetingAdminApi.get(id), [id], { pollMs: 5000 });
  const room = q.data;
  const [invite, setInvite] = useState({ email: '', name: '' });
  const [lastInviteLink, setLastInviteLink] = useState('');
  const [recording, setRecording] = useState({ title: '', url: '' });
  const [edit, setEdit] = useState(null);

  const reload = q.reload;
  const participants = room?.participants || [];
  const waiting = participants.filter((p) => p.status === 'WAITING');
  const invitations = room?.invitations || [];
  const attendance = room?.attendance || [];
  const recordings = room?.recordings || [];
  const canRun = room && ['SCHEDULED', 'ACTIVE'].includes(room.status);
  const link = room ? joinLink(room) : '';

  const copy = async (value) => {
    const ok = await copyText(value);
    toast[ok ? 'success' : 'error'](ok ? 'Link copied' : 'Could not copy the link');
  };

  const hostJoin = () => {
    run('host', async () => {
      await meetingAdminApi.start(id);
      return meetingAdminApi.hostToken(id);
    }, 'Opening room', (data) => {
      window.open(`/meetings/${id}?t=${encodeURIComponent(data.token)}&from=admin`, '_blank', 'noopener');
    });
  };

  const sendInvite = () => {
    if (!invite.email.trim()) return toast.error('Enter an email address.');
    run('invite', () => meetingAdminApi.inviteEmail(id, { email: invite.email.trim(), name: invite.name.trim() || undefined }), 'Invitation sent', (data) => {
      if (data?.inviteLink) setLastInviteLink(data.inviteLink);
      setInvite({ email: '', name: '' });
      reload();
    });
  };

  const admit = (pid) => run(`admit-${pid}`, () => meetingAdminApi.admit(id, pid), 'Guest admitted', reload);
  const reject = (pid) => run(`reject-${pid}`, () => meetingAdminApi.reject(id, pid), 'Guest declined', reload);
  const remove = async (userId) => {
    const ok = await confirmDialog({
      title: 'Remove participant',
      message: 'Remove this participant from the meeting?',
      confirmLabel: 'Remove',
    });
    if (!ok) return;
    run(`remove-${userId}`, () => meetingAdminApi.removeParticipant(id, userId), 'Participant removed', reload);
  };

  const endMeeting = async () => {
    const ok = await confirmDialog({
      title: 'End meeting',
      message: 'End this meeting for everyone?',
      confirmLabel: 'End meeting',
    });
    if (ok) run('end', () => meetingAdminApi.end(id), 'Meeting ended', reload);
  };

  const cancelMeeting = async () => {
    const ok = await confirmDialog({
      title: 'Cancel meeting',
      message: 'Cancel this meeting?',
      confirmLabel: 'Cancel meeting',
      cancelLabel: 'Keep meeting',
    });
    if (ok) run('cancel', () => meetingAdminApi.cancel(id), 'Meeting cancelled', reload);
  };

  const saveEdit = () => {
    if (!edit.title.trim()) return toast.error('Enter a title.');
    run('save-edit', () => meetingAdminApi.update(id, {
      title: edit.title.trim(),
      description: edit.description.trim() || null,
      scheduledStartAt: toIso(edit.scheduledStartAt),
      scheduledEndAt: toIso(edit.scheduledEndAt),
      allowGuests: edit.allowGuests,
      waitingRoomEnabled: edit.waitingRoomEnabled,
      allowChat: edit.allowChat,
      allowMicrophone: edit.allowMicrophone,
      allowCamera: edit.allowCamera,
      maxParticipants: edit.maxParticipants === '' ? null : Number(edit.maxParticipants),
    }), 'Meeting updated', () => { setEdit(null); reload(); });
  };

  const addRecording = () => {
    if (!recording.url.trim()) return toast.error('Enter a recording URL.');
    run('rec', () => meetingAdminApi.addRecording(id, { title: recording.title.trim() || undefined, url: recording.url.trim() }), 'Recording added', () => { setRecording({ title: '', url: '' }); reload(); });
  };

  if (q.error) {
    return (
      <div className="space-y-4">
        <Link to="/admin/meetings" className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60 hover:text-white"><FiArrowLeft /> All meetings</Link>
        <p className="text-sm text-red-300">{q.error}</p>
      </div>
    );
  }
  if (!room) return <p className="text-sm text-white/50">Loading meeting…</p>;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Meetings" title={room.title} desc={room.description || (room.contextType === 'ACADEMY_LIVE_CLASS' ? 'Academy live-class room' : 'Standalone meeting')}>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/meetings" className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.06] px-3 py-2 text-[11px] font-bold uppercase tracking-[0.1em] text-white/80 hover:bg-white/[0.12]"><FiArrowLeft /> Back</Link>
          {room.code && <Button variant="ghost" onClick={() => copy(link)}><FiCopy /> Copy link</Button>}
          {canRun && <Button onClick={hostJoin} busy={isBusy('host')}><FiPlay /> Join as host</Button>}
        </div>
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <InfoCard label="Status"><Badge tone={statusTone(room.status)}>{pretty(room.status)}</Badge></InfoCard>
        <InfoCard label="Meeting code"><span className="font-mono text-sm">{room.code || '—'}</span></InfoCard>
        <InfoCard label="Scheduled">{room.scheduledStartAt ? fmtDate(room.scheduledStartAt) : 'Instant meeting'}</InfoCard>
        <InfoCard label="Guests">{room.allowGuests ? 'Allowed' : 'Account required'} · {room.waitingRoomEnabled ? 'Waiting room on' : 'Direct entry'}</InfoCard>
      </div>

      <div className="flex flex-wrap gap-2">
        {canRun && <Button variant="ghost" onClick={() => setEdit({ ...room, scheduledStartAt: toLocal(room.scheduledStartAt), scheduledEndAt: toLocal(room.scheduledEndAt), maxParticipants: room.maxParticipants ?? '' })}><FiEdit3 /> Edit details</Button>}
        {room.status === 'SCHEDULED' && <Button variant="ghost" onClick={() => run('start', () => meetingAdminApi.start(id), 'Meeting started', reload)} busy={isBusy('start')}>Start meeting</Button>}
        {room.status === 'ACTIVE' && <Button variant="ghost" onClick={endMeeting}><FiSquare /> End meeting</Button>}
        {canRun && <Button variant="danger" onClick={cancelMeeting}>Cancel meeting</Button>}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title={`Waiting room (${waiting.length})`}>
          {waiting.length === 0 && <Empty>Nobody is waiting.</Empty>}
          <ul className="divide-y divide-white/[0.06]">
            {waiting.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">{p.displayName || 'Guest'}</p>
                  <p className="text-[11px] text-white/40">{p.guestEmail || 'Guest'}</p>
                </div>
                <div className="flex gap-1.5">
                  <Button busy={isBusy(`admit-${p.id}`)} onClick={() => admit(p.id)}><FiUserCheck /> Admit</Button>
                  <Button variant="danger" busy={isBusy(`reject-${p.id}`)} onClick={() => reject(p.id)}><FiUserX /> Decline</Button>
                </div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Invite by email" aside={room.code ? <button type="button" onClick={() => copy(link)} className="text-[11px] font-bold uppercase tracking-wider text-[#e10613]">Copy invite link</button> : null}>
          <div className="grid gap-3 sm:grid-cols-2">
            <AField label="Email"><input className={inputCls} value={invite.email} onChange={(e) => setInvite((s) => ({ ...s, email: e.target.value }))} placeholder="guest@example.com" /></AField>
            <AField label="Name (optional)"><input className={inputCls} value={invite.name} onChange={(e) => setInvite((s) => ({ ...s, name: e.target.value }))} /></AField>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Button busy={isBusy('invite')} onClick={sendInvite}><FiMail /> Send invitation</Button>
            {room.code && <Button variant="ghost" onClick={() => copy(joinLink(room))}><FiCopy /> Copy link · {room.code}</Button>}
          </div>
          {lastInviteLink && (
            <p className="mt-3 break-all rounded-lg bg-black/40 p-2 text-[11px] text-white/60">Invite link: <span className="font-mono text-white/80">{lastInviteLink}</span>{' '}<button type="button" onClick={() => copy(lastInviteLink)} className="font-bold text-[#e10613]">Copy</button></p>
          )}
          <p className="mt-3 text-[11px] text-white/35">Invitations use the shared Resend email service. The link is single-purpose but only grants a waiting-room request, never direct host control.</p>
        </Panel>

        <Panel title={`Participants (${participants.length})`}>
          {participants.length === 0 && <Empty>No participants yet.</Empty>}
          <ul className="divide-y divide-white/[0.06]">
            {participants.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">{p.displayName || p.userId}{p.isGuest ? ' (guest)' : ''}</p>
                  <p className="text-[11px] text-white/40">{pretty(p.role)} · {pretty(p.status)}{p.guestEmail ? ` · ${p.guestEmail}` : ''}</p>
                </div>
                {p.userId !== room.hostUserId && p.status !== 'REMOVED' && (
                  p.status === 'WAITING'
                    ? <Button busy={isBusy(`admit-${p.id}`)} onClick={() => admit(p.id)}><FiUserCheck /> Admit</Button>
                    : <Button variant="danger" busy={isBusy(`remove-${p.userId}`)} onClick={() => remove(p.userId)}><FiTrash2 /> Remove</Button>
                )}
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title={`Invitations (${invitations.length})`}>
          {invitations.length === 0 && <Empty>No email invitations sent.</Empty>}
          <ul className="divide-y divide-white/[0.06]">
            {invitations.map((inv) => (
              <li key={inv.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">{inv.email}</p>
                  <p className="text-[11px] text-white/40">{inv.name || 'Guest'} · sent {fmtDate(inv.sentAt)}</p>
                </div>
                <Badge tone={statusTone(inv.status)}>{pretty(inv.status)}</Badge>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title={`Attendance (${attendance.length})`}>
          {attendance.length === 0 && <Empty>No attendance recorded yet.</Empty>}
          <ul className="divide-y divide-white/[0.06]">
            {attendance.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                <span className="font-mono text-white/70">{row.userId}{row.isGuest ? ' (guest)' : ''}</span>
                <span className="text-white/40">{fmtDate(row.joinedAt)} → {row.leftAt ? fmtDate(row.leftAt) : 'present'}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title={`Recordings (${recordings.length})`}>
          {recordings.length === 0 && <Empty>No recordings attached.</Empty>}
          <ul className="divide-y divide-white/[0.06]">
            {recordings.map((rec) => (
              <li key={rec.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                <a href={rec.url} target="_blank" rel="noreferrer" className="truncate font-bold text-white/80 hover:text-[#e10613]">{rec.title || 'Recording'}</a>
                <span className="text-white/40">{fmtDate(rec.createdAt)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
            <input className={inputCls} placeholder="Title" value={recording.title} onChange={(e) => setRecording((s) => ({ ...s, title: e.target.value }))} />
            <input className={inputCls} placeholder="Recording URL" value={recording.url} onChange={(e) => setRecording((s) => ({ ...s, url: e.target.value }))} />
            <Button busy={isBusy('rec')} onClick={addRecording}><FiVideo /> Add</Button>
          </div>
          <p className="mt-2 text-[11px] text-white/35">Recording capture is not automated. Attach a stored recording link so it appears here and in attendance history.</p>
        </Panel>
      </div>

      {edit && (
        <Dialog title="Edit meeting" onClose={() => setEdit(null)}>
          <div className="space-y-3">
            <AField label="Title"><input className={inputCls} value={edit.title} onChange={(e) => setEdit((s) => ({ ...s, title: e.target.value }))} /></AField>
            <AField label="Description"><textarea rows={2} className={inputCls} value={edit.description || ''} onChange={(e) => setEdit((s) => ({ ...s, description: e.target.value }))} /></AField>
            <div className="grid gap-3 sm:grid-cols-2">
              <AField label="Starts"><input type="datetime-local" className={inputCls} value={edit.scheduledStartAt || ''} onChange={(e) => setEdit((s) => ({ ...s, scheduledStartAt: e.target.value }))} /></AField>
              <AField label="Ends"><input type="datetime-local" className={inputCls} value={edit.scheduledEndAt || ''} onChange={(e) => setEdit((s) => ({ ...s, scheduledEndAt: e.target.value }))} /></AField>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                ['allowGuests', 'Allow guests'],
                ['waitingRoomEnabled', 'Waiting room'],
                ['allowChat', 'Allow chat'],
                ['allowMicrophone', 'Allow microphones'],
                ['allowCamera', 'Allow cameras'],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-xs text-white/70">
                  <input type="checkbox" checked={Boolean(edit[key])} onChange={(e) => setEdit((s) => ({ ...s, [key]: e.target.checked }))} className="accent-[#e10613]" /> {label}
                </label>
              ))}
            </div>
            <AField label="Seat limit (blank = unset)"><input inputMode="numeric" className={inputCls} value={edit.maxParticipants} onChange={(e) => setEdit((s) => ({ ...s, maxParticipants: e.target.value }))} /></AField>
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button><Button busy={isBusy('save-edit')} onClick={saveEdit}>Save</Button></div>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function InfoCard({ label, children }) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-[#161616] p-4">
      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-white/45">{label}</p>
      <div className="mt-2 text-sm font-bold text-white">{children}</div>
    </div>
  );
}
