import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FiAlertTriangle, FiBookOpen, FiRefreshCw, FiShield, FiX } from 'react-icons/fi';
import { drmGuestApi, drmCustomerApi } from '../../api/drm';
import { useAuth } from '../../context/AuthContext';
import { mono } from '../admin/publishing/pubUi';
import {
  bytesToBase64url,
  createDrmTaskQueue,
  decryptChunk,
  drmErrorInfo,
  drmGateMessage,
  orderedDrmResources,
  randomBase64url,
  sha256Hex,
  unwrapCek,
  utf8,
  verifyKeyEnvelope,
  verifyManifest,
} from '../../utils/drm';
import {
  getDrmDeviceIdentity,
  importDrmSigningKey,
  removeDrmDeviceIdentity,
} from '../../utils/drmDevice';
import { buildGrantBody } from '../../utils/drmEndpoints';

const RESET_REASON = 'Reader device reset';
const noop = () => {};

function decodeText(bytes) {
  try { return new TextDecoder('utf-8').decode(bytes); } catch { return ''; }
}

function stripScripts(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}

function DrmResourceView({ resource, loadResource, onLoaded, label }) {
  const nodeRef = useRef(null);
  const urlRef = useRef('');
  const [state, setState] = useState({ loading: false, url: '', text: '', error: '' });

  useEffect(() => {
    let active = true;
    const node = nodeRef.current;
    if (!node) return undefined;
    const load = async () => {
      setState({ loading: true, url: '', text: '', error: '' });
      try {
        const bytes = await loadResource(resource);
        if (!active) return;
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        const mime = resource.mimeType || 'application/octet-stream';
        const isText = mime.startsWith('text/') || resource.kind === 'PDF_TEXT';
        const url = isText ? '' : URL.createObjectURL(new Blob([bytes], { type: mime }));
        urlRef.current = url;
        setState({ loading: false, url, text: isText ? decodeText(bytes) : '', error: '' });
        onLoaded?.();
      } catch (e) {
        if (active) setState({ loading: false, url: '', text: '', error: drmErrorInfo(e).message });
      }
    };
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) { observer.disconnect(); load(); }
    }, { rootMargin: '500px' });
    observer.observe(node);
    return () => {
      active = false;
      observer.disconnect();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, [resource, loadResource, onLoaded]);

  return (
    <div ref={nodeRef} id={`drm-resource-${resource.resourceId}`} className="scroll-mt-24 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
      <p className={`${mono} mb-3 text-white/40`}>{label || resource.kind}</p>
      {state.loading && <p className="py-12 text-center font-mono text-xs text-white/45">Loading protected content…</p>}
      {state.error && <p className="rounded-lg border border-red-500/25 bg-red-500/10 p-3 text-xs text-red-300">{state.error}</p>}
      {state.url && <img src={state.url} alt={label || 'Protected page'} className="mx-auto w-full rounded-lg bg-white" />}
      {state.text && <pre className="whitespace-pre-wrap font-serif text-sm leading-7 text-white/75">{state.text}</pre>}
    </div>
  );
}

function DrmToc({ resources, loadResource, onNavigate }) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    let active = true;
    (async () => {
      const navs = resources.filter((r) => r.kind === 'EPUB_NAV');
      const collected = [];
      for (const nav of navs) {
        try {
          const html = decodeText(await loadResource(nav));
          const links = [...html.matchAll(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)];
          for (const [, href, text] of links) {
            const id = href.replace('#.*$', '').replace(/^#/, '');
            if (!id || !resources.some((r) => r.resourceId === id)) continue;
            const title = stripScripts(text).replace(/<[^>]+>/g, '').trim() || 'Chapter';
            collected.push({ id, title });
          }
        } catch { /* navigation is optional */ }
      }
      if (active) setItems(collected);
    })();
    return () => { active = false; };
  }, [resources, loadResource]);

  if (!items.length) return null;
  return (
    <div className="mb-6">
      <p className={`${mono} mb-3 text-white/40`}>Contents</p>
      <div className="flex flex-wrap gap-2">
        {items.map((item, i) => (
          <button key={`${item.id}-${i}`} type="button" onClick={() => onNavigate(item.id)}
            className="cursor-pointer rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-white/65 hover:border-red-500/40 hover:text-white">
            {item.title}
          </button>
        ))}
      </div>
    </div>
  );
}

function DrmHtmlView({ resource, resources, loadResource, onNavigate, onLoaded }) {
  const [state, setState] = useState({ loading: true, html: '', error: '' });
  const frameRef = useRef(null);

  useEffect(() => {
    let active = true;
    const urls = [];
    (async () => {
      setState({ loading: true, html: '', error: '' });
      try {
        const raw = decodeText(await loadResource(resource));
        let html = stripScripts(raw);
        const refs = [...html.matchAll(/(?:href|src)=["']([A-Za-z0-9_-]+)(#[^"']*)?["']/gi)];
        const css = [];
        for (const [, id] of refs) {
          const target = resources.find((r) => r.resourceId === id);
          if (!target) continue;
          const bytes = await loadResource(target);
          if (target.kind === 'EPUB_CSS') {
            css.push(decodeText(bytes));
            html = html.replace(new RegExp(`(<link[^>]+href=["'])${id}(["'][^>]*>)`, 'gi'), '');
          } else if (target.kind === 'EPUB_IMAGE' || target.kind === 'EPUB_FONT') {
            const url = URL.createObjectURL(new Blob([bytes], { type: target.mimeType || 'application/octet-stream' }));
            urls.push(url);
            html = html.replace(new RegExp(`(src=["'])${id}(["'])`, 'gi'), `$1${url}$2`);
          } else {
            html = html.replace(new RegExp(`(href=["'])${id}(["'])`, 'gi'), `$1#${id}$2`);
          }
        }
        html = html.replace(/href=["']#([A-Za-z0-9_-]+)(#[^"']*)?["']/gi, (_, id) => `href="#${id}" data-drm-resource="${id}"`);
        if (!active) return;
        setState({ loading: false, html: `<style>body{background:#0b0b0b;color:#fff;font-family:system-ui, sans-serif;padding:24px;line-height:1.7}img{max-width:100%}</style>${css.join('\n')}${html}`, error: '' });
        onLoaded?.();
      } catch (e) {
        if (active) setState({ loading: false, html: '', error: drmErrorInfo(e).message });
      }
    })();
    return () => { active = false; urls.forEach((url) => URL.revokeObjectURL(url)); };
  }, [resource, resources, loadResource, onLoaded]);

  const onFrameLoad = () => {
    const doc = frameRef.current?.contentDocument;
    if (!doc) return;
    doc.addEventListener('click', (e) => {
      const id = e.target.closest?.('[data-drm-resource]')?.getAttribute('data-drm-resource');
      if (id) { e.preventDefault(); onNavigate(id); }
    });
  };

  return (
    <div className="overflow-hidden rounded-xl border border-white/[0.07] bg-white/[0.02]">
      <p className={`${mono} border-b border-white/[0.06] px-4 py-3 text-white/40`}>{resource.href || resource.resourceId}</p>
      {state.loading && <p className="px-4 py-10 text-center font-mono text-xs text-white/45">Loading protected content…</p>}
      {state.error && <p className="m-4 rounded-lg border border-red-500/25 bg-red-500/10 p-3 text-xs text-red-300">{state.error}</p>}
      {!state.loading && !state.error && (
        <iframe ref={frameRef} title={resource.href || resource.resourceId} sandbox="allow-same-origin" srcDoc={state.html} onLoad={onFrameLoad}
          className="h-[70vh] w-full border-0 bg-[#0b0b0b]" />
      )}
    </div>
  );
}

export default function ProtectedReader({ open, onClose, scope, subject, format, title, onVerified }) {
  const { user } = useAuth();
  const subjectId = scope === 'guest' ? subject : (user?.id || 'customer');
  const [phase, setPhase] = useState('booting');
  const [step, setStep] = useState('Preparing your book…');
  const [error, setError] = useState(null);
  const [manifest, setManifest] = useState(null);
  const [loadedCount, setLoadedCount] = useState(0);

  const sessionRef = useRef(null);
  const cekRef = useRef(null);
  const identityRef = useRef(null);
  const apiRef = useRef(null);
  const startedRef = useRef(false);
  const cacheRef = useRef(new Map());
  const loadQueueRef = useRef(createDrmTaskQueue());
  const onVerifiedRef = useRef(onVerified);
  const [activeEpub, setActiveEpub] = useState('');

  useEffect(() => { onVerifiedRef.current = onVerified; }, [onVerified]);

  const resources = useMemo(() => orderedDrmResources(manifest), [manifest]);
  const pdfPages = useMemo(() => resources.filter((r) => r.kind === 'PDF_PAGE'), [resources]);
  const pdfText = useMemo(() => resources.filter((r) => r.kind === 'PDF_TEXT'), [resources]);
  const epubHtml = useMemo(() => resources.filter((r) => r.kind === 'EPUB_HTML' || r.kind === 'EPUB_NAV'), [resources]);

  const closeSession = useCallback(async () => {
    const session = sessionRef.current;
    const apiClient = apiRef.current;
    sessionRef.current = null;
    cekRef.current = null;
    apiRef.current = null;
    if (session?.sessionToken && apiClient) {
      try { await apiClient.close({ sessionToken: session.sessionToken }); } catch { /* closing is best effort */ }
    }
  }, []);

  const start = useCallback(async () => {
    if (startedRef.current) return;
    startedRef.current = true;
    setPhase('booting'); setError(null); setManifest(null); setLoadedCount(0);
    cacheRef.current.clear();
    loadQueueRef.current = createDrmTaskQueue();
    try {
      setStep('Preparing this device…');
      const identity = await getDrmDeviceIdentity(scope, subjectId);
      identityRef.current = identity;
      const apiClient = scope === 'guest' ? drmGuestApi : drmCustomerApi;
      apiRef.current = apiClient;

      if (scope === 'guest') {
        setStep('Checking access…');
        const boot = await apiClient.bootstrap({ orderToken: subject, format });
        if (!boot?.available) throw new Error(drmGateMessage(boot?.status));
      }

      setStep('Registering this device…');
      const challengeBody = scope === 'guest'
        ? { orderToken: subject, format, deviceId: identity.deviceId, signingPublicJwk: identity.signingPublicJwk, wrapPublicJwk: identity.wrapPublicJwk, label: identity.label }
        : { entitlementId: subject, format, deviceId: identity.deviceId, signingPublicJwk: identity.signingPublicJwk, wrapPublicJwk: identity.wrapPublicJwk, label: identity.label };
      const challenge = await apiClient.challenge(challengeBody);
      const signingKey = await importDrmSigningKey(identity);
      const signature = await globalThis.crypto.subtle.sign(
        { name: 'ECDSA', hash: 'SHA-256' }, signingKey, utf8(challenge.deviceSignaturePayload),
      );

      setStep('Opening a protected session…');
      const session = await apiClient.session({
        challengeToken: challenge.challengeToken,
        deviceSignature: bytesToBase64url(signature),
        deviceId: identity.deviceId,
        signingPublicJwk: identity.signingPublicJwk,
        wrapPublicJwk: identity.wrapPublicJwk,
        label: identity.label,
      });
      sessionRef.current = session;

      setStep('Verifying the edition…');
      const manifestResponse = await apiClient.manifest({ sessionToken: session.sessionToken });
      const verifiedManifest = await verifyManifest({
        manifestText: manifestResponse.manifest,
        manifestSignature: manifestResponse.manifestSignature,
        manifestHash: manifestResponse.manifestHash,
        session,
        expected: { format },
      });

      const keyResponse = await apiClient.key({ sessionToken: session.sessionToken });
      const manifestHash = await sha256Hex(utf8(manifestResponse.manifest));
      const keyEnvelopeHash = session.keyEnvelopeHash ?? manifestResponse.keyEnvelopeHash;
      await verifyKeyEnvelope({
        keyEnvelope: keyResponse.keyEnvelope,
        keyEnvelopeSignature: keyResponse.keyEnvelopeSignature,
        keyEnvelopeHash,
        manifestHash: keyResponse.manifestHash,
        expectedManifestHash: manifestHash,
        session,
        manifest: verifiedManifest,
        responseWrapPublicJwk: keyResponse.wrapPublicJwk,
        localWrapPublicJwk: identity.wrapPublicJwk,
      });
      const cek = await unwrapCek(keyResponse.wrappedCek, identity.wrapPrivateJwk);
      cekRef.current = cek;

      setManifest(verifiedManifest);
      setActiveEpub(epubFirstId(verifiedManifest));
      setPhase('ready');
      const callback = onVerifiedRef.current;
      onVerifiedRef.current = null;
      callback?.();
    } catch (e) {
      setError(drmErrorInfo(e));
      setPhase('error');
    }
  }, [scope, subjectId, subject, format]);

  const loadResource = useCallback((resource) => {
    if (cacheRef.current.has(resource.resourceId)) return cacheRef.current.get(resource.resourceId);
    const task = loadQueueRef.current(async () => {
      const session = sessionRef.current;
      const cek = cekRef.current;
      const apiClient = apiRef.current;
      if (!session?.sessionToken || !cek || !apiClient || !manifest) throw new Error('The protected session is no longer active.');
      const chunks = [...(resource.chunks || [])].sort((a, b) => a.sequence - b.sequence || a.offset - b.offset);
      const pieces = [];
      for (const chunk of chunks) {
        const requestNonce = randomBase64url(24);
        let replaceGrantToken = null;
        let decrypted = null;
        for (let renewal = 0; renewal <= 3; renewal += 1) {
          const grant = await apiClient.grant(buildGrantBody({
            sessionToken: session.sessionToken,
            resourceId: resource.resourceId,
            chunkId: chunk.chunkId,
            requestNonce,
            replaceGrantToken,
          }));
          replaceGrantToken = null;
          try {
            const encrypted = await apiClient.chunk({ sessionToken: session.sessionToken, grantToken: grant.grantToken });
            decrypted = await decryptChunk({ chunkResponse: encrypted, manifest, resource, chunk, cek });
            break;
          } catch (e) {
            const info = drmErrorInfo(e);
            if (info.status === 410 && renewal < 3) { replaceGrantToken = grant.grantToken; continue; }
            throw e;
          }
        }
        if (!decrypted) throw new Error('The grant renewal limit was reached.');
        pieces.push(decrypted);
      }
      const size = pieces.reduce((n, p) => n + p.length, 0);
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const piece of pieces) { bytes.set(piece, offset); offset += piece.length; }
      setLoadedCount((n) => n + 1);
      return bytes;
    }).catch((e) => { cacheRef.current.delete(resource.resourceId); throw e; });
    cacheRef.current.set(resource.resourceId, task);
    return task;
  }, [manifest]);

  const handleClose = async () => {
    await closeSession();
    startedRef.current = false;
    onClose?.();
  };

  const handleRetry = () => {
    startedRef.current = false;
    closeSession();
    setError(null);
    start();
  };

  const handleReset = async () => {
    const identity = identityRef.current;
    if (identity) {
      try {
        if (scope === 'guest') await drmGuestApi.revokeDevice({ orderToken: subject, deviceId: identity.deviceId, reason: RESET_REASON });
        else await drmCustomerApi.revokeDevice({ deviceId: identity.deviceId, reason: RESET_REASON });
      } catch { /* the local identity is still reset */ }
    }
    removeDrmDeviceIdentity(scope, subjectId);
    identityRef.current = null;
    await closeSession();
    startedRef.current = false;
    setError(null);
    start();
  };

  useEffect(() => {
    let live = true;
    if (open) queueMicrotask(() => { if (live) start(); });
    return () => { live = false; if (open) closeSession(); };
  }, [open, start, closeSession]);

  if (!open) return null;

  const progress = resources.length ? `${Math.min(loadedCount, resources.length)} / ${resources.length}` : '';

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-[#080808] text-white">
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-white/10 bg-[#101010] px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-red-500/30 bg-red-500/10"><FiBookOpen className="text-red-400" /></div>
          <div className="min-w-0">
            <p className={`${mono} text-red-400`}>Protected reader</p>
            <h2 className="truncate text-sm font-black md:text-base">{title || 'Your ebook'}</h2>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {phase === 'ready' && progress && <span className={`${mono} hidden text-white/40 sm:inline`}>{progress} loaded</span>}
          <span className="rounded-full border border-white/10 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-white/55">{format}</span>
          <button type="button" onClick={handleClose} className="flex cursor-pointer items-center gap-2 rounded-full border border-white/10 px-3 py-2 text-xs font-bold text-white/65 hover:border-white/30 hover:text-white"><FiX /> <span className="hidden sm:inline">Close</span></button>
        </div>
      </header>

      {phase === 'booting' && (
        <div className="flex flex-1 flex-col items-center justify-center gap-5 px-6 text-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/15 border-t-red-500" />
          <p className="font-mono text-xs text-white/55">{step}</p>
          <p className="flex items-center gap-2 text-[11px] text-white/35"><FiShield className="text-red-500" /> Content is decrypted only in this browser session.</p>
        </div>
      )}

      {phase === 'error' && (
        <div className="flex flex-1 items-center justify-center px-6">
          <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#121212] p-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-red-500/30 bg-red-500/10"><FiAlertTriangle className="text-2xl text-red-400" /></div>
            <h3 className="mt-5 text-xl font-black">This edition could not be opened</h3>
            <p className="mt-3 text-sm leading-relaxed text-white/55">{error?.message}</p>
            {error?.status && <p className={`${mono} mt-3 text-white/30`}>Code {error.status}</p>}
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              {error?.retryable && <button type="button" onClick={handleRetry} className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#e10613] px-5 py-3 text-[11px] font-bold uppercase tracking-wider hover:bg-[#c40510]"><FiRefreshCw /> Try again</button>}
              {error?.resetDevice && <button type="button" onClick={handleReset} className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/15 px-5 py-3 text-[11px] font-bold uppercase tracking-wider hover:border-white/35">Register a new device</button>}
              <button type="button" onClick={handleClose} className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/10 px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-white/60 hover:text-white">Close reader</button>
            </div>
          </div>
        </div>
      )}

      {phase === 'ready' && format === 'PDF' && (
        <div className="flex min-h-0 flex-1">
          <aside className="hidden w-56 shrink-0 overflow-y-auto border-r border-white/[0.07] bg-[#0d0d0d] p-4 md:block">
            <p className={`${mono} mb-4 text-white/40`}>Pages</p>
            <div className="space-y-1">
              {pdfPages.map((r, i) => (
                <button key={r.resourceId} type="button" onClick={() => document.getElementById(`drm-resource-${r.resourceId}`)?.scrollIntoView({ behavior: 'smooth' })}
                  className="w-full cursor-pointer rounded-md px-3 py-2 text-left text-xs text-white/55 hover:bg-white/5 hover:text-white">Page {i + 1}</button>
              ))}
            </div>
          </aside>
          <main className="min-w-0 flex-1 overflow-y-auto px-4 py-8 md:px-8">
            <div className="mx-auto flex max-w-3xl flex-col gap-6">
              {pdfPages.map((r, i) => <DrmResourceView key={r.resourceId} resource={r} loadResource={loadResource} onLoaded={noop} label={`Page ${i + 1}`} />)}
              {pdfText.map((r) => <DrmResourceView key={r.resourceId} resource={r} loadResource={loadResource} onLoaded={noop} label="Searchable text" />)}
            </div>
          </main>
        </div>
      )}

      {phase === 'ready' && format === 'EPUB' && (
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-8 md:px-8">
          <div className="mx-auto max-w-4xl">
            <DrmToc resources={resources} loadResource={loadResource} onNavigate={setActiveEpub} />
            {epubHtml.map((r) => (
              <div key={r.resourceId} className={r.resourceId === activeEpub ? 'block' : 'hidden'}>
                <DrmHtmlView resource={r} resources={resources} loadResource={loadResource} onNavigate={setActiveEpub} onLoaded={noop} />
              </div>
            ))}
            {!epubHtml.length && <p className="rounded-xl border border-white/10 p-8 text-center text-sm text-white/55">This edition has no readable HTML sections.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function epubFirstId(manifest) {
  const first = orderedDrmResources(manifest).find((r) => r.kind === 'EPUB_HTML' || r.kind === 'EPUB_NAV');
  return first?.resourceId || '';
}
