import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiCopy, FiEdit3, FiExternalLink, FiMail, FiPlay, FiPlus, FiUsers } from 'react-icons/fi';
import { PageHeader } from '../ui';
import { useLoad } from '../adminBits';
import { meetingAdminApi } from '../../../api/academy';
import { Panel, Button, Badge, Empty, Pager, Dialog, AField, inputCls, useAction, fmtDate, useDebounced } from '../talent/talentKit';
import { Select } from '../ui2';
import { MEETING_STATUSES, statusTone, pretty, toIso, joinLink, copyText } from './meetingsAdminBits';

const blank = () => ({
  title: '',
  description: '',
  scheduledStartAt: '',
  scheduledEndAt: '',
  allowGuests: false,
  waitingRoomEnabled: true,
  allowChat: true,
  allowMicrophone: true,
  allowCamera: true,
  maxParticipants: '',
  allowRecording: true,
  recordingRetentionDays: '',
});

export default function MeetingsList({ autoCreate = false }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initialStatus = ['SCHEDULED', 'ACTIVE', 'ENDED', 'CANCELLED'].includes(params.get('status'))
    ? params.get('status')
    : params.get('scheduled') !== null
      ? 'SCHEDULED'
      : params.get('active') !== null
        ? 'ACTIVE'
        : params.get('ended') !== null
          ? 'ENDED'
          : '';
  const [status, setStatus] = useState(initialStatus);
  const [q, setQ] = useState('');
  const search = useDebounced(q, 350);
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState(autoCreate ? blank() : null);
  const [created, setCreated] = useState(null);
  const [invite, setInvite] = useState({ email: '', name: '' });
  const [lastInvite, setLastInvite] = useState('');
  const { isBusy, run } = useAction();
  const list = useLoad(() => meetingAdminApi.list({ page, limit: 20, status, q: search }), [page, status, search]);
  const rows = list.data?.data || [];

  useEffect(() => { setPage(1); }, [status, search]);

  const save = () => {
    if (!dialog.title.trim()) return toast.error('Enter a title.');
    if (dialog.scheduledStartAt && dialog.scheduledEndAt && new Date(dialog.scheduledEndAt) <= new Date(dialog.scheduledStartAt)) {
      return toast.error('End time must be after the start.');
    }
    const body = {
      title: dialog.title.trim(),
      description: dialog.description.trim() || null,
      scheduledStartAt: toIso(dialog.scheduledStartAt),
      scheduledEndAt: toIso(dialog.scheduledEndAt),
      allowGuests: dialog.allowGuests,
      waitingRoomEnabled: dialog.waitingRoomEnabled,
      allowChat: dialog.allowChat,
      allowMicrophone: dialog.allowMicrophone,
      allowCamera: dialog.allowCamera,
      maxParticipants: dialog.maxParticipants === '' ? null : Number(dialog.maxParticipants),
      allowRecording: dialog.allowRecording,
      recordingRetentionDays: dialog.recordingRetentionDays === '' ? null : Number(dialog.recordingRetentionDays),
    };
    run('save', () => meetingAdminApi.create(body), 'Meeting created', (room) => {
      setDialog(null);
      setCreated(room);
      setInvite({ email: '', name: '' });
      setLastInvite('');
      list.reload();
    });
  };

  const copy = async (room) => {
    const ok = await copyText(joinLink(room));
    toast[ok ? 'success' : 'error'](ok ? 'Invite link copied' : 'Could not copy the link');
  };

  const closeCreated = () => {
    setCreated(null);
    if (autoCreate) navigate('/admin/meetings', { replace: true });
  };

  const openDetails = () => {
    const id = created.id;
    setCreated(null);
    navigate(`/admin/meetings/${id}`);
  };

  const sendInvite = () => {
    if (!invite.email.trim()) return toast.error('Enter an email address.');
    run(
      'invite',
      () => meetingAdminApi.inviteEmail(created.id, {
        email: invite.email.trim(),
        name: invite.name.trim() || undefined,
      }),
      'Invitation created',
      (result) => {
        setLastInvite(result?.inviteLink || '');
        setInvite((value) => ({ ...value, email: '' }));
      },
    );
  };

  const joinAsHost = (room) => {
    run(`host-${room.id}`, async () => {
      await meetingAdminApi.start(room.id);
      return meetingAdminApi.hostToken(room.id);
    }, 'Opening room', (data) => {
      window.open(`/meetings/${room.id}?t=${encodeURIComponent(data.token)}&from=admin`, '_blank', 'noopener');
    });
  };

  const set = (key) => (event) => setDialog((prev) => ({ ...prev, [key]: event.target.value }));
  const toggle = (key) => (event) => setDialog((prev) => ({ ...prev, [key]: event.target.checked }));

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Meetings" title="All meetings" desc="Instant and scheduled meetings, invitations, waiting rooms and attendance.">
        <Button onClick={() => setDialog(blank())}><FiPlus /> New meeting</Button>
      </PageHeader>

      <Panel>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={status}
            onChange={(value) => setStatus(value)}
            options={[{ value: '', label: 'All statuses' }, ...MEETING_STATUSES.map((value) => ({ value, label: pretty(value) }))]}
            className="w-auto"
          />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search title…" className={`${inputCls} max-w-xs`} />
        </div>

        {list.error && <p className="mt-3 text-sm text-red-300">{list.error}</p>}
        {!list.loading && rows.length === 0 && <div className="mt-4"><Empty>No meetings match this view.</Empty></div>}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-white/10 text-[10px] uppercase tracking-wider text-white/40">
              <tr>
                <th className="py-2 pr-3">Meeting</th>
                <th className="px-3 py-2">When</th>
                <th className="px-3 py-2">Type</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">People</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {rows.map((room) => (
                <tr key={room.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 pr-3">
                    <Link to={`/admin/meetings/${room.id}`} className="font-bold text-white hover:text-[#e10613]">{room.title}</Link>
                    <p className="font-mono text-[11px] text-white/35">{room.code || '—'}</p>
                  </td>
                  <td className="px-3 py-3 text-xs text-white/60">{room.scheduledStartAt ? fmtDate(room.scheduledStartAt) : 'Instant'}</td>
                  <td className="px-3 py-3 text-xs text-white/60">{room.contextType === 'ACADEMY_LIVE_CLASS' ? 'Academy' : 'Standalone'}</td>
                  <td className="px-3 py-3"><Badge tone={statusTone(room.status)}>{pretty(room.status)}</Badge></td>
                  <td className="px-3 py-3 text-xs text-white/60"><FiUsers className="mr-1 inline" />{room.participantCount ?? 0}</td>
                  <td className="px-3 py-3">
                    <div className="flex justify-end gap-1.5">
                      {room.code && <button type="button" onClick={() => copy(room)} className="rounded-lg border border-white/15 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white/70 hover:bg-white/10" title="Copy invite link"><FiCopy /></button>}
                      {(room.status === 'SCHEDULED' || room.status === 'ACTIVE') && (
                        <button type="button" disabled={isBusy(`host-${room.id}`)} onClick={() => joinAsHost(room)} className="inline-flex items-center gap-1 rounded-lg bg-[#e10613] px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white hover:bg-[#c40510]"><FiPlay /> Host</button>
                      )}
                      <Link to={`/admin/meetings/${room.id}`} className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white/70 hover:bg-white/10"><FiEdit3 /> Manage</Link>
                      {room.code && <a href={`/meet/${room.code}`} target="_blank" rel="noreferrer" className="rounded-lg border border-white/15 px-2 py-1 text-[10px] text-white/70 hover:bg-white/10" title="Open public join page"><FiExternalLink /></a>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Pager meta={list.data?.meta} onPage={setPage} />
      </Panel>

      {dialog && (
        <Dialog title="New meeting" onClose={() => setDialog(null)}>
          <div className="space-y-3">
            <AField label="Title"><input className={inputCls} value={dialog.title} onChange={set('title')} /></AField>
            <AField label="Description"><textarea rows={2} className={inputCls} value={dialog.description} onChange={set('description')} /></AField>
            <div className="grid gap-3 sm:grid-cols-2">
              <AField label="Starts (optional — leave blank to start now)"><input type="datetime-local" className={inputCls} value={dialog.scheduledStartAt} onChange={set('scheduledStartAt')} /></AField>
              <AField label="Ends (optional)"><input type="datetime-local" className={inputCls} value={dialog.scheduledEndAt} onChange={set('scheduledEndAt')} /></AField>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                ['allowGuests', 'Allow guests without an account'],
                ['waitingRoomEnabled', 'Waiting room (admit guests)'],
                ['allowChat', 'Allow chat'],
                ['allowMicrophone', 'Allow microphones'],
                ['allowCamera', 'Allow cameras'],
                ['allowRecording', 'Recording allowed'],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-xs text-white/70">
                  <input type="checkbox" checked={Boolean(dialog[key])} onChange={toggle(key)} className="accent-[#e10613]" /> {label}
                </label>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <AField label="Seat limit (blank = unset)"><input inputMode="numeric" className={inputCls} value={dialog.maxParticipants} onChange={set('maxParticipants')} /></AField>
              <AField label="Recording retention (days)"><input inputMode="numeric" className={inputCls} value={dialog.recordingRetentionDays} onChange={set('recordingRetentionDays')} placeholder="Unset" /></AField>
            </div>
            <p className="text-[11px] leading-relaxed text-white/35">Leave the start time blank to start the meeting immediately; set it to schedule for later. Guests enter a name and email to join, and a waiting room holds them until the host admits them.</p>
            <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setDialog(null)}>Cancel</Button><Button busy={isBusy('save')} onClick={save}>Create meeting</Button></div>
          </div>
        </Dialog>
      )}

      {created && (
        <Dialog title="Your meeting is ready" onClose={closeCreated}>
          <div className="space-y-4">
            <div>
              <p className="mb-1 font-mono text-[10px] font-bold uppercase tracking-wider text-white/40">Meeting link</p>
              <div className="flex gap-2">
                <input
                  readOnly
                  value={joinLink(created)}
                  onFocus={(event) => event.target.select()}
                  className={`${inputCls} font-mono text-xs`}
                />
                <Button variant="ghost" onClick={() => copy(created)}><FiCopy /> Copy</Button>
              </div>
              <p className="mt-1.5 text-[11px] text-white/35">
                Share this link, or copy it below after inviting someone by email.
                {created.allowGuests ? ' Guests can join without an account.' : ' Guests must sign in to join.'}
              </p>
            </div>

            <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <p className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white/40"><FiMail /> Invite by email</p>
              <AField label="Email address">
                <input
                  type="email"
                  className={inputCls}
                  value={invite.email}
                  onChange={(event) => setInvite((value) => ({ ...value, email: event.target.value }))}
                  placeholder="guest@example.com"
                />
              </AField>
              <AField label="Name (optional)">
                <input
                  className={inputCls}
                  value={invite.name}
                  onChange={(event) => setInvite((value) => ({ ...value, name: event.target.value }))}
                  placeholder="Guest name"
                />
              </AField>
              <div className="flex justify-end">
                <Button busy={isBusy('invite')} onClick={sendInvite}><FiMail /> Send invite</Button>
              </div>
              {lastInvite && (
                <div className="flex items-center gap-2 border-t border-white/10 pt-2">
                  <input readOnly value={lastInvite} onFocus={(event) => event.target.select()} className={`${inputCls} font-mono text-[11px]`} />
                  <Button variant="ghost" onClick={() => copyText(lastInvite).then((ok) => toast[ok ? 'success' : 'error'](ok ? 'Invitation link copied' : 'Could not copy the link'))}><FiCopy /> Copy</Button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-between gap-2">
              <Button variant="ghost" onClick={openDetails}><FiEdit3 /> Meeting details</Button>
              <Button onClick={closeCreated}>Done</Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
