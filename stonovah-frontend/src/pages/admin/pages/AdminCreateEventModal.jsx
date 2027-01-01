import React, { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { FiPlus, FiTrash2, FiUpload, FiImage } from 'react-icons/fi';
import { Modal, Btn, Img } from '../ui';
import { FormField, inputCls, Select } from '../ui2';
import SlugUrlField from '../../../components/forms/SlugUrlField';
import { adminApi } from '../../../api/admin';
import { uploadsApi } from '../../../api/events';
import { apiErrorMessage } from '../../../api/apiClient';
import { slugFromTitle } from '../../../utils/slug';
import {
  ADMIN_EVENT_CATEGORIES,
  adminEventPayload,
  adminEventToForm,
  emptyAdminEventForm,
  emptyAdminTier,
  validateAdminEventForm,
} from '../../../utils/adminEventForm';

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

export default function AdminCreateEventModal({ open, eventId, onClose, onDone }) {
  const [form, setForm] = useState(emptyAdminEventForm);
  const [templates, setTemplates] = useState([]);
  const [loadedStatus, setLoadedStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [error, setError] = useState('');
  const busyRef = useRef(false);
  const slugTouched = useRef(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    let live = true;
    setError('');
    setAttempted(false);
    setTemplates([]);
    adminApi.templates.list()
      .then((rows) => live && setTemplates((rows || []).filter((t) => t.isActive)))
      .catch(() => {});

    if (!eventId) {
      slugTouched.current = false;
      setLoadedStatus(null);
      setForm(emptyAdminEventForm());
      setLoading(false);
      return () => { live = false; };
    }

    setLoading(true);
    adminApi.events.get(eventId)
      .then((ev) => {
        if (!live) return;
        setLoadedStatus(ev.status);
        slugTouched.current = true;
        setForm(adminEventToForm(ev));
      })
      .catch((e) => live && setError(apiErrorMessage(e, 'Could not load this event.')))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [open, eventId]);

  const update = (field, value) => {
    if (field === 'slug') slugTouched.current = true;
    setForm((f) => {
      const next = { ...f, [field]: value };
      if (field === 'title' && !slugTouched.current && !eventId) next.slug = slugFromTitle(value);
      return next;
    });
  };

  const updateTier = (key, field, value) =>
    setForm((f) => ({ ...f, tiers: f.tiers.map((t) => (t.key === key ? { ...t, [field]: value } : t)) }));

  const addTier = () => setForm((f) => ({ ...f, tiers: [...f.tiers, emptyAdminTier()] }));
  const removeTier = (key) => setForm((f) => ({ ...f, tiers: f.tiers.filter((t) => t.key !== key) }));

  const uploadBanner = async (file) => {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return toast.error('Use a PNG, JPG or WebP image.');
    if (file.size > MAX_IMAGE_BYTES) return toast.error('The image must be 15 MB or smaller.');
    setUploading(true);
    try {
      update('posterUrl', await uploadsApi.image(file));
      toast.success('Banner uploaded');
    } catch (e) {
      toast.error(apiErrorMessage(e, 'Banner upload failed.'));
    } finally {
      setUploading(false);
    }
  };

  const submit = async (publish) => {
    if (busyRef.current) return;
    setAttempted(true);
    const check = validateAdminEventForm(form, { publish, templates });
    if (!check.valid) {
      toast.error(publish ? 'Complete the required fields to publish this event.' : 'Fix the highlighted fields before saving.');
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      const payload = adminEventPayload(form, { publish, editing: Boolean(eventId) });
      if (eventId) await adminApi.events.update(eventId, payload);
      else await adminApi.events.create(payload);
      toast.success(publish ? 'Event published' : eventId ? 'Draft updated' : 'Event created as draft');
      onDone?.();
      onClose?.();
    } catch (e) {
      const message = apiErrorMessage(e, 'Could not save the event.');
      setError(message);
      toast.error(message);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const check = validateAdminEventForm(form, { publish: false, templates });
  const show = attempted;
  const err = (field) => (show ? check.errors[field] : '');
  const editable = !eventId || loadedStatus === 'DRAFT';

  return (
    <Modal open={open} onClose={() => !busy && onClose?.()} width="max-w-4xl">
      <div className="p-6 md:p-8 space-y-6 max-h-[85vh] overflow-y-auto">
        <div className="space-y-1 pr-10">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-red-500">
            STONOVAH HOSTED • {eventId ? 'EDIT DRAFT' : 'NEW EVENT'}
          </p>
          <h2 className="text-2xl font-black font-sans">{eventId ? 'Edit Event' : 'Create Event'}</h2>
          <p className="text-xs text-white/50">
            Events hosted directly by Stonovah. Save as a draft or publish immediately to the public events page.
          </p>
        </div>

        {loading && <p className="font-mono text-xs font-bold text-white/60">LOADING EVENT…</p>}
        {!loading && !editable && (
          <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300">
            Only draft events can be edited (current status: {loadedStatus}). Use the event review actions for live or pending events.
          </p>
        )}
        {error && <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs font-semibold text-red-300">{error}</p>}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField label="Event title" required error={err('title')} className="md:col-span-2">
            <input
              type="text"
              maxLength={120}
              value={form.title}
              disabled={busy || !editable}
              onChange={(e) => update('title', e.target.value)}
              placeholder="e.g. Lagos Summer Gala"
              className={inputCls}
            />
          </FormField>

          <FormField label="Category" error={err('category')}>
            <Select
              value={form.category}
              disabled={busy || !editable}
              onChange={(v) => update('category', v)}
              options={ADMIN_EVENT_CATEGORIES.map((c) => ({ value: c, label: c }))}
            />
          </FormField>

          <FormField label="Ticket template" hint="Required to publish" error={err('ticketTemplateId')}>
            <Select
              value={form.ticketTemplateId}
              disabled={busy || !editable}
              onChange={(v) => update('ticketTemplateId', v)}
              options={[{ value: '', label: 'None (draft only)' }, ...templates.map((t) => ({ value: t.id, label: t.name }))]}
            />
          </FormField>

          <FormField label="Start date & time" required error={err('startAt')}>
            <input
              type="datetime-local"
              value={form.startAt}
              disabled={busy || !editable}
              onChange={(e) => update('startAt', e.target.value)}
              className={inputCls}
            />
          </FormField>

          <FormField label="End date & time" required error={err('endAt')}>
            <input
              type="datetime-local"
              value={form.endAt}
              disabled={busy || !editable}
              onChange={(e) => update('endAt', e.target.value)}
              className={inputCls}
            />
          </FormField>

          <FormField label="Venue / online meeting details" required error={err('venue')}>
            <input
              type="text"
              maxLength={200}
              value={form.venue}
              disabled={busy || !editable}
              onChange={(e) => update('venue', e.target.value)}
              placeholder="Venue name or meeting link"
              className={inputCls}
            />
          </FormField>

          <FormField label="Venue address" error={err('venueAddress')}>
            <input
              type="text"
              maxLength={300}
              value={form.venueAddress}
              disabled={busy || !editable}
              onChange={(e) => update('venueAddress', e.target.value)}
              placeholder="Street, city, country (optional)"
              className={inputCls}
            />
          </FormField>

          <FormField label="Service fee" error={err('feeHandling')} className="md:col-span-2">
            <Select
              value={form.feeHandling}
              disabled={busy || !editable}
              onChange={(v) => update('feeHandling', v)}
              options={[
                { value: 'ORGANIZER_ABSORBED', label: 'Stonovah absorbs the service fee' },
                { value: 'BUYER_ADDED', label: 'Buyer pays the service fee on top' },
              ]}
            />
          </FormField>

          <FormField label="Description" error={err('description')} className="md:col-span-2">
            <textarea
              rows={3}
              maxLength={5000}
              value={form.description}
              disabled={busy || !editable}
              onChange={(e) => update('description', e.target.value)}
              placeholder="Tell attendees about the event…"
              className={inputCls}
            />
          </FormField>

          <div className="md:col-span-2">
            <SlugUrlField
              value={form.slug}
              disabled={busy || !editable}
              onChange={(v) => update('slug', v)}
              previewSlug={slugFromTitle(form.title)}
              suggestion={slugFromTitle(form.title)}
              localError={err('slug')}
              checkAvailability={(slug) => adminApi.events.checkSlug(slug, eventId || undefined)}
            />
          </div>

          <FormField label="Banner / cover image" error={err('posterUrl')} className="md:col-span-2">
            <input
              ref={fileRef}
              type="file"
              accept={IMAGE_TYPES.join(',')}
              className="hidden"
              onChange={(e) => { uploadBanner(e.target.files?.[0]); e.target.value = ''; }}
            />
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <button
                type="button"
                disabled={busy || uploading || !editable}
                onClick={() => fileRef.current?.click()}
                className="flex w-full sm:w-auto cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-white/20 bg-white/[0.03] px-4 py-4 text-xs font-bold text-white/70 hover:border-red-500/60 hover:text-white disabled:opacity-50"
              >
                {uploading ? 'Uploading…' : <><FiUpload /> {form.posterUrl ? 'Replace banner' : 'Upload banner'}</>}
              </button>
              {form.posterUrl ? (
                <div className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.03] p-2 pr-3">
                  <Img src={form.posterUrl} alt="Event banner preview" className="h-16 w-24 rounded object-cover" />
                  <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-400"><FiImage /> UPLOADED</span>
                  <button
                    type="button"
                    disabled={busy || !editable}
                    onClick={() => update('posterUrl', '')}
                    aria-label="Remove banner"
                    className="cursor-pointer text-white/40 hover:text-red-400"
                  >
                    <FiTrash2 />
                  </button>
                </div>
              ) : (
                <span className="text-[10px] text-white/35">PNG, JPG or WebP up to 15 MB</span>
              )}
            </div>
          </FormField>
        </div>

        <div className="space-y-3 border-t border-white/10 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black font-sans">Ticket types</h3>
              <p className="text-[10px] text-white/45">Prices in Naira. At least one ticket type is required to publish.</p>
            </div>
            <Btn type="button" variant="soft" disabled={busy || !editable} onClick={addTier}><FiPlus /> Add ticket type</Btn>
          </div>

          {show && check.errors.tiers && <p className="text-[10px] font-semibold text-red-400">{check.errors.tiers}</p>}

          {!form.tiers.length && (
            <p className="rounded-lg border border-white/10 bg-white/[0.02] p-4 text-center text-xs text-white/40">
              No ticket types yet. Add one to publish this event.
            </p>
          )}

          <div className="space-y-3">
            {form.tiers.map((t, i) => {
              const te = show ? check.tierErrors[t.key] || {} : {};
              return (
                <div key={t.key} className="rounded-lg border border-white/10 bg-white/[0.02] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-white/45">TICKET {i + 1}</span>
                    <button
                      type="button"
                      disabled={busy || !editable}
                      onClick={() => removeTier(t.key)}
                      aria-label="Remove ticket type"
                      className="cursor-pointer text-white/40 hover:text-red-400"
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <FormField label="Name" required error={te.name}>
                      <input type="text" maxLength={80} value={t.name} disabled={busy || !editable} onChange={(e) => updateTier(t.key, 'name', e.target.value)} placeholder="e.g. VIP" className={inputCls} />
                    </FormField>
                    <FormField label="Price (₦)" required error={te.price}>
                      <input type="number" min="0" step="0.01" value={t.price} disabled={busy || !editable} onChange={(e) => updateTier(t.key, 'price', e.target.value)} placeholder="0 for free" className={inputCls} />
                    </FormField>
                    <FormField label="Quantity" required error={te.quantity}>
                      <input type="number" min="1" max="1000000" step="1" value={t.quantity} disabled={busy || !editable} onChange={(e) => updateTier(t.key, 'quantity', e.target.value)} placeholder="100" className={inputCls} />
                    </FormField>
                    <FormField label="URL slug" hint="Optional" error={te.slug}>
                      <input type="text" value={t.slug} disabled={busy || !editable} onChange={(e) => updateTier(t.key, 'slug', e.target.value.toLowerCase())} placeholder="vip-pass" className={inputCls} />
                    </FormField>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 border-t border-white/10 pt-5">
          <Btn type="button" variant="soft" disabled={busy} onClick={onClose}>Cancel</Btn>
          <div className="flex w-full sm:w-auto flex-wrap justify-end gap-2">
            <Btn type="button" variant="dark" disabled={busy || !editable} onClick={() => submit(false)}>
              {busy ? 'Saving…' : 'Save as Draft'}
            </Btn>
            <Btn type="button" disabled={busy || !editable} onClick={() => submit(true)}>
              {busy ? 'Publishing…' : 'Publish Event'}
            </Btn>
          </div>
        </div>
      </div>
    </Modal>
  );
}
