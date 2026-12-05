import React, { useCallback, useState } from 'react';
import toast from 'react-hot-toast';
import { FiAlertTriangle, FiArchive, FiBookOpen, FiCheckCircle, FiClock, FiExternalLink, FiLayers, FiRefreshCw, FiRotateCcw, FiShield } from 'react-icons/fi';
import { publishingApi } from '../../api/publishing';
import { drmCustomerApi } from '../../api/drm';
import { apiErrorMessage } from '../../api/apiClient';
import useStatusPolling from '../../hooks/useStatusPolling';
import { usePubLoad, fmtDate } from '../admin/publishing/pubLive';
import { Btn, Card, ErrorLine, Eyebrow, Heading, LinkBtn, Loading, mono } from '../admin/publishing/pubUi';
import { EmptyState } from './pubBits';
import { Cover } from './storeBits';
import { drmPreparationSummary, libraryArchiveParams, normalizeLibrary, readingAccess, removeLibraryRow } from '../../utils/publishingCustomer';
import { ConfirmModal } from '../admin/adminBits';
import { ROUTES } from '../../config/routes';
import DrmPreparationIndicator from './DrmPreparationIndicator';
import ProtectedReader from './ProtectedReader';

const statusLabel = (row) => {
  const value = String(row.status || '').toUpperCase();
  if (value === 'REVOKED') return 'Access revoked';
  if (value === 'EXPIRED') return 'Link expired';
  if (value === 'REFUNDED') return 'Refunded';
  if (value === 'PENDING') return 'Awaiting payment';
  if (value === 'ACTIVE') return 'Entitlement active';
  return value ? value.charAt(0) + value.slice(1).toLowerCase() : 'Entitlement recorded';
};

const entitlementBadge = (row) => {
  if (row.revoked) return { label: 'Unavailable', tone: 'border-red-500/30 bg-red-500/10 text-red-200', Icon: FiAlertTriangle };
  const value = String(row.status || '').toUpperCase();
  if (value === 'ACTIVE') return { label: 'Active', tone: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300', Icon: FiCheckCircle };
  if (value === 'PENDING') return { label: 'Pending', tone: 'border-amber-500/30 bg-amber-500/10 text-amber-200', Icon: FiClock };
  if (['EXPIRED', 'REFUNDED', 'REVOKED'].includes(value)) return { label: statusLabel(row), tone: 'border-red-500/30 bg-red-500/10 text-red-200', Icon: FiAlertTriangle };
  return { label: 'Recorded', tone: 'border-white/15 bg-white/[0.05] text-white/60', Icon: FiShield };
};

const formatNames = (formats) => (Array.isArray(formats) ? formats : [])
  .map((format) => format?.format || format)
  .filter(Boolean);

export default function CustomerLibrary({ archived = false, embedded = false } = {}) {
  const library = usePubLoad(() => publishingApi.customer.library(libraryArchiveParams(archived)), [archived]);
  const readerLibrary = usePubLoad(() => drmCustomerApi.library(), []);
  const [busy, setBusy] = useState('');
  const [reading, setReading] = useState(null);
  const [hiddenId, setHiddenId] = useState('');
  const [confirmRow, setConfirmRow] = useState(null);
  const rows = removeLibraryRow(normalizeLibrary(library.data), { id: hiddenId });
  const drmItems = readerLibrary.data ?? [];
  const preparation = new Map(rows.map((row) => [row.id, drmPreparationSummary(row, drmItems, readerLibrary.error)]));
  const needsPreparationPolling = rows.some((row) => !row.revoked && preparation.get(row.id)?.shouldPoll);
  const { reload: reloadReader } = readerLibrary;
  const refreshReader = useCallback(() => reloadReader(), [reloadReader]);

  useStatusPolling({ enabled: needsPreparationPolling, check: refreshReader });

  const ackForcedUpdate = async () => {
    if (!reading?.forcedUpdate) return;
    try {
      await drmCustomerApi.ackForcedUpdate({ entitlementId: reading.entitlementId, format: reading.format });
      readerLibrary.reload();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'We could not confirm the updated edition.'));
    }
  };

  const checkEntitlement = async (row) => {
    setBusy(row.id);
    try {
      const detail = await publishingApi.customer.entitlement(row.id);
      toast.success(`Entitlement status: ${detail?.status || 'active'}.`);
      library.reload();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'We could not check that entitlement.'));
    } finally {
      setBusy('');
    }
  };

  const changeArchive = async (row) => {
    setBusy(row.id);
    try {
      const result = archived
        ? await publishingApi.customer.restore(row.id)
        : await publishingApi.customer.archive(row.id);
      setHiddenId(row.id);
      toast.success(archived ? 'Book restored to your library.' : 'Book moved to Archives.');
      library.reload();
      return result;
    } catch (err) {
      toast.error(apiErrorMessage(err, archived ? 'We could not restore that book.' : 'We could not archive that book.'));
      throw err;
    } finally {
      setBusy('');
    }
  };

  const confirmArchive = async () => {
    if (!confirmRow) return;
    try {
      await changeArchive(confirmRow);
      setConfirmRow(null);
    } catch {}
  };

  return (
    <section className={embedded ? '' : 'mx-auto max-w-7xl px-6 pt-12'}>
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-3xl space-y-5">
          <Eyebrow>{archived ? 'Archived books' : 'Your library'}</Eyebrow>
          <Heading className="text-4xl! md:text-5xl!">{archived ? 'Archived books' : 'Books you own'}</Heading>
          <p className="text-base leading-relaxed text-white/60">
            {archived
              ? 'Books you hid from your main library stay here. Your purchase, entitlement, and secure reading access are unchanged.'
              : 'Every ebook bought with this account, with its entitlement status and order history in one place.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {archived
            ? <LinkBtn to={ROUTES.customerLibrary} variant="outline">Back to library</LinkBtn>
            : <LinkBtn to={ROUTES.customerArchive} variant="outline">Archived books</LinkBtn>}
          {!archived && <LinkBtn to={ROUTES.customerClaim} variant="outline">Claim a purchase</LinkBtn>}
          <LinkBtn to="/publishing/store">Browse the store</LinkBtn>
        </div>
      </div>

      <ErrorLine>{library.error}</ErrorLine>
      <ErrorLine>{readerLibrary.error}</ErrorLine>
      {library.loading && !library.data && <Loading />}
      {library.data && rows.length === 0 && (
        <div className="mt-10">
          <EmptyState
            title={archived ? 'No archived books' : 'Your library is empty'}
            message={archived
              ? 'Books you archive appear here. Archiving only hides a book from the main library; it does not delete your purchase.'
              : 'Books bought with this account appear here. If you bought before creating an account, claim your purchase instead.'}
            action={archived
              ? <LinkBtn to={ROUTES.customerLibrary}>Back to library</LinkBtn>
              : <LinkBtn to={ROUTES.customerClaim}>Claim a purchase</LinkBtn>}
          />
        </div>
      )}
      {rows.length > 0 && (
        <div className="mt-10 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((row) => {
            const access = readingAccess(row, drmItems, readerLibrary.error);
            const prep = preparation.get(row.id);
            const badge = entitlementBadge(row);
            const hasPreparation = !row.revoked && (prep?.formats?.length ?? 0) > 0;
            return (
              <Card key={row.id} className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#131313] transition-all duration-300 hover:-translate-y-1.5 hover:border-red-500/50 hover:shadow-[0_24px_60px_-28px_rgba(225,6,19,0.45)]">
                <div className="relative overflow-hidden bg-black/40">
                  <Cover src={row.coverUrl} alt={row.title} className="transition-transform duration-500 group-hover:scale-[1.05]" emptyLabel="No cover" />
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/55 to-transparent" />
                </div>

                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-base font-black leading-snug transition-colors group-hover:text-red-100">{row.title}</p>
                      <p className="mt-0.5 text-[11px] text-white/50">{row.author}</p>
                    </div>
                    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.12em] ${badge.tone}`}>
                      <badge.Icon className="text-[10px]" /> {badge.label}
                    </span>
                  </div>

                  {formatNames(row.formats).length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      <FiLayers className="mr-0.5 text-[10px] text-white/25" />
                      {formatNames(row.formats).map((format) => (
                        <span key={format} className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-white/55">{format}</span>
                      ))}
                    </div>
                  )}
                  {row.reference && <p className={`${mono} truncate text-white/35`}>{row.reference}</p>}

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5">
                      <p className={`${mono} shrink-0 text-white/35`}>Entitlement</p>
                      <p className="min-w-0 truncate text-right text-[10px] font-bold text-white/80">{statusLabel(row)}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5">
                      <p className={`${mono} shrink-0 text-white/35`}>Access</p>
                      <p className="min-w-0 truncate text-right text-[10px] font-bold text-white/80">{row.expiresAt ? `Until ${fmtDate(row.expiresAt, true)}` : row.status === 'ACTIVE' ? 'Lifetime access' : 'No expiry set'}</p>
                    </div>
                  </div>

                  {hasPreparation && (
                    <div className="rounded-xl border border-amber-500/15 bg-amber-500/[0.05] p-2.5">
                      <p className={`${mono} text-amber-200/80`}>Secure edition</p>
                      <div className="mt-1.5 flex flex-wrap gap-2">
                        {prep.formats.map((entry) => (
                          <DrmPreparationIndicator key={`${row.id}-${entry.format}`} status={entry.status} format={entry.format} compact />
                        ))}
                      </div>
                      {(prep.status === 'QUEUED' || prep.status === 'BUILDING') && (
                        <p className="mt-1.5 text-[10px] leading-snug text-white/50">Stonovah is securely preparing your book. You can leave this page — preparation continues in the background.</p>
                      )}
                      {prep.status === 'FAILED' && (
                        <p className="mt-1.5 text-[10px] leading-snug text-white/50">Your purchase is still in your library. Check again later or contact the Publishing desk if this does not clear.</p>
                      )}
                      {prep.status === 'RESTRICTED' && (
                        <p className="mt-1.5 text-[10px] leading-snug text-white/50">Your account cannot open this edition right now. Check your library access or contact the Publishing desk.</p>
                      )}
                    </div>
                  )}

                  <div className="mt-auto grid grid-cols-2 gap-2 border-t border-white/[0.06] pt-2">
                    {access.readFormats.map((fmt) => (
                      <Btn key={`${row.id}-${fmt.format}`} className="w-full px-3! py-1.5! text-[10px]!" onClick={() => setReading({ entitlementId: row.id, format: fmt.format, title: row.title, forcedUpdate: !!fmt.forcedUpdate })}>
                        <FiBookOpen /> Read {fmt.format}
                        {fmt.forcedUpdate && <span className="ml-1 rounded bg-black/25 px-1.5 py-0.5 text-[9px]">NEW</span>}
                      </Btn>
                    ))}
                    <Btn onClick={() => checkEntitlement(row)} disabled={!!busy} variant="soft" className="w-full px-3! py-1.5! text-[10px]!">{busy === row.id ? 'Checking…' : 'Check status'}</Btn>
                    <Btn onClick={() => setConfirmRow(row)} disabled={!!busy} variant="soft" className="w-full px-3! py-1.5! text-[10px]!">
                      {archived ? <FiRotateCcw /> : <FiArchive />}
                      {busy === row.id
                        ? (archived ? 'Restoring…' : 'Archiving…')
                        : (archived ? 'Restore' : 'Archive')}
                    </Btn>
                    {row.orderToken && <LinkBtn to={`/publishing/store/order/${row.orderToken}`} variant="outline" className="w-full px-3! py-1.5! text-[10px]!"><FiExternalLink /> Order</LinkBtn>}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      {library.data && rows.length > 0 && (
        <div className="mb-12 mt-8 flex justify-center">
          <Btn variant="soft" onClick={() => { library.reload(); readerLibrary.reload(); }} disabled={library.loading || readerLibrary.loading}><FiRefreshCw /> {(library.loading || readerLibrary.loading) ? 'Refreshing…' : 'Refresh library'}</Btn>
        </div>
      )}
      {reading && (
        <ProtectedReader open onClose={() => setReading(null)} scope="customer" subject={reading.entitlementId}
          format={reading.format} title={reading.title} onVerified={ackForcedUpdate} />
      )}
      <ConfirmModal
        open={!!confirmRow}
        title={archived ? 'Restore this book?' : 'Archive this book?'}
        confirmLabel={archived ? 'Restore' : 'Archive'}
        onClose={() => setConfirmRow(null)}
        onConfirm={confirmArchive}
      >
        <p>
          {archived
            ? 'This book will return to your main library immediately.'
            : 'This book will be hidden from your main library and moved to Archives. Archiving does not delete your purchase, change your entitlement, or affect secure reading access.'}
        </p>
      </ConfirmModal>
    </section>
  );
}
