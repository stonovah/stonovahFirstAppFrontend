import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FiLink, FiSave, FiExternalLink } from 'react-icons/fi';
import { eventsApi, tiersApi } from '../../api/events';
import { apiErrorMessage } from '../../api/apiClient';
import { EVENT_RESERVED_SLUGS, TICKET_RESERVED_SLUGS, normalizeSlug, slugError, eventUrl, ticketUrl } from '../../utils/slug';
import { suggestedEventSlug, suggestedTicketSlug } from '../../pages/steps/helpers';
import SlugUrlField from './SlugUrlField';
import { Modal, Btn, Pill } from '../../pages/admin/ui';

export default function PublicUrlManager({ open, onClose, eventId, onUpdated }) {
  const [event, setEvent] = useState(null);
  const [tiers, setTiers] = useState([]);
  const [eventSlug, setEventSlug] = useState('');
  const [tierSlugs, setTierSlugs] = useState({});
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !eventId) return undefined;
    let live = true;
    setError('');
    Promise.all([eventsApi.get(eventId), tiersApi.list(eventId)])
      .then(([ev, ts]) => {
        if (!live) return;
        setEvent(ev);
        setTiers(ts);
        setEventSlug(ev.slug || '');
        setTierSlugs(Object.fromEntries(ts.map((t) => [t.id, t.slug || ''])));
      })
      .catch((e) => { if (live) setError(apiErrorMessage(e, 'Could not load the public URLs.')); });
    return () => { live = false; };
  }, [open, eventId]);

  const saveEventSlug = async () => {
    const slug = normalizeSlug(eventSlug);
    const localError = slugError(slug, EVENT_RESERVED_SLUGS);
    if (localError) return setError(localError);
    if (slug === event.slug) return toast.success('Event URL is unchanged');
    setBusy('event'); setError('');
    try {
      const updated = await eventsApi.changeSlug(event.id, slug);
      setEvent(updated);
      setEventSlug(updated.slug || '');
      toast.success('Event URL updated. Previous links still redirect.');
      onUpdated?.();
    } catch (e) { toast.error(apiErrorMessage(e)); }
    finally { setBusy(''); }
  };

  const saveTierSlug = async (tier) => {
    const slug = normalizeSlug(tierSlugs[tier.id] || '');
    const localError = slugError(slug, TICKET_RESERVED_SLUGS);
    if (localError) return setError(localError);
    if (slug === (tier.slug || '')) return toast.success('Ticket URL is unchanged');
    setBusy(tier.id); setError('');
    try {
      const updated = await tiersApi.changeSlug(event.id, tier.id, slug);
      setTiers((list) => list.map((t) => (t.id === tier.id ? { ...t, slug: updated.slug } : t)));
      setTierSlugs((m) => ({ ...m, [tier.id]: updated.slug || '' }));
      toast.success('Ticket URL updated. Previous links still redirect.');
      onUpdated?.();
    } catch (e) { toast.error(apiErrorMessage(e)); }
    finally { setBusy(''); }
  };

  return (
    <Modal open={open} onClose={onClose} width="max-w-3xl">
      <div className="p-6 md:p-8 space-y-6 font-mono">
        <div className="space-y-2 pr-10">
          <span className="text-[9px] text-red-500 font-bold uppercase tracking-[0.18em] flex items-center gap-2"><FiLink /> Public URL manager</span>
          <h2 className="text-2xl font-black font-sans tracking-tight">Custom event & ticket links</h2>
          <p className="text-[11px] text-neutral-400 leading-relaxed normal-case">
            Change the public URL at any time, even while tickets are on sale. Old links are kept as redirects so shared links and issued tickets keep working.
          </p>
        </div>

        {error && <p className="text-[11px] text-red-400 bg-red-950/30 border border-red-900/50 rounded-lg p-3">{error}</p>}
        {!event && !error && <p className="text-xs text-neutral-400">Loading URLs…</p>}

        {event && (
          <>
            <div className="space-y-4 bg-neutral-950 border border-neutral-800 rounded-xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Pill tone="red">Event URL</Pill>
                  <span className="text-xs font-bold truncate">{event.title}</span>
                </div>
                {event.slug && event.status === 'LIVE' && (
                  <a href={eventUrl(event.slug)} target="_blank" rel="noreferrer" className="text-[10px] font-bold text-[#FFBF00] hover:text-white inline-flex items-center gap-1">
                    Open page <FiExternalLink />
                  </a>
                )}
              </div>
              <SlugUrlField
                label="Event URL slug"
                value={eventSlug}
                onChange={setEventSlug}
                basePath="/events/"
                suggestion={suggestedEventSlug(event.title)}
                checkAvailability={(slug) => eventsApi.checkSlug(slug, event.id)}
                localError={slugError(eventSlug, EVENT_RESERVED_SLUGS)}
              />
              <div className="flex justify-end">
                <Btn disabled={!!busy || !normalizeSlug(eventSlug) || normalizeSlug(eventSlug) === event.slug || !!slugError(eventSlug, EVENT_RESERVED_SLUGS)} onClick={saveEventSlug}>
                  <FiSave /> {busy === 'event' ? 'Saving…' : 'Save event URL'}
                </Btn>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
                <h3 className="text-[11px] font-bold uppercase tracking-widest text-neutral-300">Ticket URLs</h3>
                <span className="text-[10px] text-neutral-500">{tiers.length} tier{tiers.length !== 1 && 's'}</span>
              </div>
              {!tiers.length && <p className="text-xs text-neutral-500">No ticket types yet.</p>}
              {tiers.map((tier) => (
                <div key={tier.id} className="space-y-3 bg-neutral-950 border border-neutral-800 rounded-xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Pill>Ticket</Pill>
                      <span className="text-xs font-bold">{tier.name}</span>
                    </div>
                    {event.slug && tier.slug && event.status === 'LIVE' && (
                      <a href={ticketUrl(event.slug, tier.slug)} target="_blank" rel="noreferrer" className="text-[10px] font-bold text-[#FFBF00] hover:text-white inline-flex items-center gap-1">
                        Open link <FiExternalLink />
                      </a>
                    )}
                  </div>
                  <SlugUrlField
                    label="Ticket URL slug"
                    value={tierSlugs[tier.id] || ''}
                    onChange={(value) => setTierSlugs((m) => ({ ...m, [tier.id]: value }))}
                    basePath={`/events/${event.slug || ''}/tickets/`}
                    suggestion={suggestedTicketSlug(tier.name)}
                    checkAvailability={(slug) => tiersApi.checkSlug(event.id, slug, tier.id)}
                    localError={slugError(tierSlugs[tier.id] || '', TICKET_RESERVED_SLUGS)}
                  />
                  <div className="flex justify-end">
                    <Btn
                      variant="soft"
                      disabled={!!busy || !normalizeSlug(tierSlugs[tier.id] || '') || normalizeSlug(tierSlugs[tier.id] || '') === (tier.slug || '') || !!slugError(tierSlugs[tier.id] || '', TICKET_RESERVED_SLUGS)}
                      onClick={() => saveTierSlug(tier)}
                    >
                      <FiSave /> {busy === tier.id ? 'Saving…' : 'Save ticket URL'}
                    </Btn>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="flex justify-end pt-2">
          <Btn variant="outline" onClick={onClose}>Done</Btn>
        </div>
      </div>
    </Modal>
  );
}
