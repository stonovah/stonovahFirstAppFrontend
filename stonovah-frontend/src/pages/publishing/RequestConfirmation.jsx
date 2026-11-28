import React from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FiCheckCircle, FiCopy, FiDownload, FiMail, FiPhone, FiMessageCircle } from 'react-icons/fi';
import { publishingApi } from '../../api/publishing';
import { usePubConfig, usePubLoad, fmtDate, fmtBytes, labelOf } from '../admin/publishing/pubLive';
import { Card, Btn, LinkBtn, Loading, ErrorLine, Heading, mono } from '../admin/publishing/pubUi';
import { Reveal } from './pubBits';

const MAP = { bookType: 'bookTypes', stage: 'manuscriptStages', finishedForm: 'finishedForms', tier: 'editingTiers', scope: 'designScopes', format: 'designFormats', selectedServices: 'incubationServices' };
const NAMES = {
  bookType: 'Type of book', expectedLength: 'Expected length', stage: 'Manuscript stage', genre: 'Genre', finishedForm: 'Finished form', printedCopies: 'Printed copies',
  selectedServices: 'Services requested', tier: 'Editing tier', turnaround: 'Turnaround', scope: 'Design scope', format: 'Format', authorDisplayName: 'Author name on cover',
  subtitle: 'Subtitle', trimSize: 'Trim size', pageCount: 'Page count', backCoverCopy: 'Back cover copy',
};
const humanize = (k) => String(k).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/^./, (c) => c.toUpperCase());

function detailRows(details, intake) {
  return Object.entries(details || {})
    .filter(([, v]) => v !== '' && v != null && !(Array.isArray(v) && !v.length))
    .map(([k, v]) => {
      const list = intake?.[MAP[k]];
      const shown = Array.isArray(v) ? v.map((x) => labelOf(list, x)).join(', ') : list ? labelOf(list, v) : String(v);
      return [NAMES[k] || humanize(k), shown];
    });
}

export default function RequestConfirmation() {
  const { token } = useParams();
  const { config } = usePubConfig();
  const { data: r, loading, error } = usePubLoad(() => publishingApi.request(token), [token]);

  if (loading) return <Loading />;
  if (error || !r) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-20 space-y-4">
        <ErrorLine>We could not find this submission. Check the link you were given.</ErrorLine>
        <Link to="/publishing" className="text-xs underline">Back to Publishing</Link>
      </div>
    );
  }

  const first = (r.name || '').split(' ')[0];
  const rows = [
    ['Service', r.serviceName], ['Author', r.name], ['Email', r.email], ['Phone', r.phone],
    ['Book title', r.bookTitle], ['Word count', r.wordCount ? r.wordCount.toLocaleString('en-NG') : null],
    ['Timeline', r.timeline], ['Budget', r.budget?.label],
    ['Response preference', r.responsePref ? labelOf(config?.intake?.responsePrefs, r.responsePref) : null],
    ...detailRows(r.details, config?.intake),
  ].filter(([, v]) => v);
  const copy = async () => { try { await navigator.clipboard.writeText(r.reference); toast.success('Reference copied'); } catch { toast.error('Could not copy'); } };
  const wa = r.contact?.whatsapp ? `https://wa.me/${r.contact.whatsapp.replace(/[^\d]/g, '')}` : null;

  return (
    <div className="mx-auto max-w-5xl px-6 pb-12 pt-14">
      <span className="inline-flex items-center gap-2 rounded border border-white/10 bg-white/4 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-white/70">
        <FiCheckCircle className="text-red-500" /> Submission received // {r.reference}
      </span>
      <Heading className="mt-6">Thank you{first ? `, ${first}` : ''}.</Heading>
      <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/65">
        We have received your {r.serviceName.toLowerCase()} request{r.bookTitle ? <> for <i>“{r.bookTitle}”</i></> : ''}. Your reference is <b className="text-white">{r.reference}</b>. A confirmation copy is sent to {r.email}. Keep this page's link to come back to your submission.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Btn variant="soft" onClick={copy}><FiCopy /> Copy reference</Btn>
        <a href={publishingApi.requestPdfUrl(token)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-md border border-white/15 bg-white/3 px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.12em] hover:border-white/30"><FiDownload /> Download PDF copy</a>
      </div>

      <section className="mt-14">
        <p className={`${mono} text-white/40`}>What happens next</p>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {r.nextSteps.map((s, i) => (
            <Reveal key={s.key} delay={i * 0.06}>
              <Card className="h-full p-6">
                <div className="flex items-start justify-between">
                  <p className={`text-5xl font-black ${i === 0 ? 'text-[#e10613]' : 'text-white/[0.14]'}`}>{String(i + 1).padStart(2, '0')}</p>
                  {s.timing && <span className={`${mono} rounded bg-white/6 px-2 py-1 text-white/60`}>{s.timing}</span>}
                </div>
                <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/55">{s.body}</p>
              </Card>
            </Reveal>
          ))}
        </div>
      </section>

      <Card className="mt-12 p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">Your submission</h2>
          <span className={`${mono} text-white/40`}>Submitted {fmtDate(r.submittedAt, true)}</span>
        </div>
        <dl className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 border-b border-white/5 pb-3 text-sm">
              <dt className="shrink-0 text-white/45">{k}</dt><dd className="text-right font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        {r.message && (
          <div className="mt-6">
            <p className={`${mono} text-white/35`}>Your message</p>
            <p className="mt-2 whitespace-pre-line rounded-lg border-l-2 border-red-600 bg-black/30 p-4 text-sm italic leading-relaxed text-white/75">{r.message}</p>
          </div>
        )}
        {r.files.length > 0 && (
          <div className="mt-6">
            <p className={`${mono} text-white/35`}>Attached files</p>
            {r.files.map((f) => <p key={f.name} className="mt-2 truncate text-xs text-white/75">{f.name} <span className="text-white/40">{fmtBytes(f.sizeBytes)}</span></p>)}
          </div>
        )}
      </Card>

      <Card className="mt-6 flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-bold">Need to reach us directly?</p>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-white/65">
            {r.contact?.email && <a href={`mailto:${r.contact.email}`} className="inline-flex items-center gap-2 hover:text-white"><FiMail className="text-red-500" />{r.contact.email}</a>}
            {r.contact?.phone && <a href={`tel:${r.contact.phone.replace(/\s/g, '')}`} className="inline-flex items-center gap-2 hover:text-white"><FiPhone className="text-red-500" />{r.contact.phone}</a>}
          </div>
        </div>
        {wa && <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-md bg-white/[0.07] px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.12em] hover:bg-white/12"><FiMessageCircle /> Message on WhatsApp</a>}
      </Card>

      <div className="mt-8 flex flex-wrap gap-3">
        <LinkBtn to="/publishing/store">Explore the ebook store</LinkBtn>
        <LinkBtn to="/publishing" variant="outline">Back to Publishing</LinkBtn>
      </div>
    </div>
  );
}