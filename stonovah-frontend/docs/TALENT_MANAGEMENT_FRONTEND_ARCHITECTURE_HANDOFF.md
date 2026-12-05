# Talent Management Frontend Architecture Handoff

Status: architecture handoff only. No Talent Management UI was implemented during this inspection.

Prepared: 2026-11-30

Frontend root: `C:\Users\Edwin Chris\Desktop\stonova-frontend\stonovah-frontend`

## 1. Purpose and scope

This document tells the next Claude where Talent Management should fit in the existing Stonovah frontend. It records the current architecture from source inspection: app bootstrap, routing, auth/authorization, API conventions, admin navigation, reusable UI primitives, and reference files.

The separately supplied backend API documentation is the source of truth for Talent Management endpoint paths, methods, request fields, response envelopes, and permissions. Do not invent API fields or assume response shapes from this document.

Current work boundary:

- Inspect and document only.
- Do not add routes, sidebar entries, pages, components, or API modules yet.
- Do not modify auth, existing API clients, existing UI, or package dependencies.
- Do not commit, push, or deploy.
- Only output artifact: `docs/TALENT_MANAGEMENT_FRONTEND_ARCHITECTURE_HANDOFF.md`.

## 2. Stack and local commands

`package.json:6-11` scripts:

```json
{
  "dev": "vite",
  "build": "vite build",
  "lint": "oxlint",
  "test": "node --test src/utils/*.test.js",
  "preview": "vite preview"
}
```

`package.json:13-31` main dependencies:

- React 19, React DOM 19
- React Router DOM 7
- Vite 8, `@vitejs/plugin-react`, `@tailwindcss/vite`, Tailwind CSS 4
- axios
- framer-motion
- react-hot-toast
- react-icons
- html5-qrcode
- oxlint

Verification commands, run from the frontend root:

```powershell
& npm.cmd test
& npm.cmd run lint
& npm.cmd run build
```

`npm test` only runs `src/utils/*.test.js`; there is no existing component-test script to assume.

## 3. Bootstrap and app shell

Entry chain:

- `index.html:17-20`: mounts `#root` and loads `/src/main.jsx`.
- `src/main.jsx:1-10`: renders `<React.StrictMode><App /></React.StrictMode>` and imports `./index.css`.
- `src/App.jsx:133-417`: defines the main component, wraps the app in `AuthProvider`, and declares all routes with React Router's declarative `<Routes>/<Route>` API.

Current architectural notes:

- Routing is declarative; no data-router loaders/actions were found in `src/App.jsx`.
- Admin pages render through `AdminLayout`.
- The admin shell includes shared `Navbar`, desktop sidebar, `<Outlet />`, and `Footer`.

## 4. Routing

### 4.1 Existing admin route structure

Exact source excerpt from `src/App.jsx:292-306`:

```jsx
<Route
  path="/admin"
>

  {/* /admin/login now redirects to the shared login page */}
  <Route path="login" element={<Navigate to="/login" replace />} />

  {/* Protected Admin Routes */}
  <Route
    element={
      <RequireRole role="ADMIN">
        <AdminLayout />
      </RequireRole>
    }
  >
```

Child routes are relative to `/admin` and are declared through `src/App.jsx:308-402`. Existing groups include:

- `/admin` overview
- `/admin/production/*`
- `/admin/publishing/*`
- `/admin/events/*`
- `/admin/organizers/*`
- `/admin/payouts/*`
- `/admin/ticket-templates`
- `/admin/service-requests`
- `/admin/past-events`
- `/admin/orders`
- `/admin/settings`

Representative exact child route excerpt from `src/App.jsx:314-330`:

```jsx
<Route path="production" element={<Navigate to="/admin/production/overview" replace />} />
<Route path="production/overview" element={<ProdOverview />} />
<Route path="production/requests" element={<ProdRequests />} />
<Route path="production/requests/:id" element={<ProdRequestDetail />} />
<Route path="production/proposals" element={<ProdProposals />} />
<Route path="production/proposals/:id" element={<ProdProposalDetail />} />
<Route path="production/projects" element={<ProdProjects />} />
<Route path="production/projects/:id" element={<ProdProjectDetail />} />
<Route path="production/sourcing" element={<ProdSourcing />} />
<Route path="production/sourcing/:id" element={<ProdSourcingDetail />} />
<Route path="production/funding" element={<ProdFunding />} />
<Route path="production/funding/:id" element={<ProdFundingDetail />} />
<Route path="production/services" element={<ProdServices />} />
<Route path="production/services/:id" element={<ProdServiceDetail />} />
<Route path="production/past" element={<ProdPast />} />
<Route path="production/past/:id" element={<ProdPastDetail />} />
<Route path="production/content" element={<ProdContent />} />
<Route path="production/settings" element={<ProdSettings />} />
```

### 4.2 Talent Management route state

There is no implemented Talent Management route today.

Existing references are marketing/placeholder text:

- `src/pages/GeneralLandingPage.jsx:15`: Talent Management card has `link: '#'`.
- `src/components/Footer/Footer.jsx:20-21`: Talent Management is an operational-arm label linking to `/#arms`.
- `src/pages/production/ProdLive.jsx:13-22`: `ARMS` includes `{ label: 'Talent Management', to: '/talent' }`, but `src/App.jsx` does not define `/talent`.

If the future requirement is an admin area, the natural seam is a new set of child routes inside the protected `/admin` branch in `src/App.jsx:300-402`, with pages imported at the top of `src/App.jsx`. Do not make that change until the implementation task is explicitly authorized.

## 5. Auth and authorization

### 5.1 AuthProvider

`src/context/AuthContext.jsx` is the single React auth context.

Exact source excerpt from `src/context/AuthContext.jsx:7-21`:

```jsx
const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);          // /me payload (organizerProfile is null for admins)
  const [status, setStatus] = useState('loading'); // 'loading' | 'authed' | 'guest'

  const clear = useCallback(() => { setAccessToken(null); setUser(null); setStatus('guest'); }, []);

  const refreshUser = useCallback(async () => {
    const me = await authApi.me();
    setUser(me);
    setStatus('authed');
    return me;
  }, []);
```

Exact boot/login excerpt from `src/context/AuthContext.jsx:23-47`:

```jsx
// Boot: refresh cookie -> access token -> /me
useEffect(() => {
  setAuthFailureHandler(clear);
  (async () => {
    try {
      const { accessToken } = await authApi.refresh();
      setAccessToken(accessToken);
      await refreshUser();
    } catch {
      clear(); // any failure here means "logged out"
    }
  })();
}, [clear, refreshUser]);

// Works for both ORGANIZER and ADMIN; the caller redirects by role
const login = async (email, password) => {
  const { accessToken } = await authApi.login(email.trim().toLowerCase(), password);
  setAccessToken(accessToken);
  return refreshUser();
};

const logout = async () => {
  await authApi.logout().catch(() => {});
  clear();
};
```

Permission helpers from `src/context/AuthContext.jsx:57-66`:

```jsx
export const useCan = () => {
  const { user } = useAuth();
  const perms = user?.access?.permissions || [];
  return (perm) => perms.includes(perm);
};

export function Can({ perm, fallback = null, children }) {
  const can = useCan();
  return can(perm) ? children : fallback;
}
```

### 5.2 Route guards

Exact role/permission excerpt from `src/components/RequireRole.jsx:28-39`:

```jsx
// Team members (STAFF) share the organizer area
const inArea = role === 'ORGANIZER' ? user.role === 'ORGANIZER' || user.role === 'STAFF' : user.role === role;
if (!inArea) return <Navigate to={homeFor(user)} replace />;

if (user.role === 'ORGANIZER') {
  // KYC never submitted, or rejected -> back to onboarding. PENDING/VERIFIED may use the dashboard.
  const p = user.organizerProfile;
  if (!p?.organizerType || p.kycStatus === 'REJECTED') return <Navigate to={ROUTES.organizerRegister} replace />;
}

if (permission && !(user.access?.permissions || []).includes(permission)) return <NoAccess />;
return children;
```

Admin area uses `<RequireRole role="ADMIN">`. A future admin Talent area should rely on server-side authorization and, if backend docs define a permission, may also add `permission="..."` to `RequireRole` or use a module access hook. Do not hide navigation as a substitute for authorization.

### 5.3 Role home routing

`src/config/routes.js:16-26` defines `homeFor(user, from)`.admins are sent to `/admin`, customers to `/publishing/library`, sellers to `/seller`, staff to `/organiser-dashboard`, and organizers to dashboard or registration based on KYC status.

Exact excerpt:

```js
// Where a logged-in user belongs. `from` is where they were headed before logging in.
export const homeFor = (user, from) => {
  const usable = from && from !== ROUTES.login;
  if (user.role === 'ADMIN') return usable && from.startsWith('/admin') ? from : ROUTES.adminHome;
  if (user.role === 'CUSTOMER') return usable && from.startsWith('/publishing') && !from.startsWith('/publishing/sell') ? from : ROUTES.customerLibrary;
  if (user.role === 'SELLER') return usable && from.startsWith('/seller') ? from : ROUTES.sellerHome;
  if (user.role === 'STAFF') return usable && !from.startsWith('/admin') && !from.startsWith('/seller') ? from : ROUTES.organizerDashboard;
  const p = user.organizerProfile;
  if (p?.kycStatus === 'VERIFIED') return usable && !from.startsWith('/admin') && !from.startsWith('/seller') ? from : ROUTES.organizerDashboard;
  return ROUTES.organizerRegister; // finish or track KYC
};
```

## 6. API conventions

### 6.1 Primary authenticated client

Use `src/api/apiClient.js` for authenticated calls. Do not create a second raw axios client.

Exact source excerpt from `src/api/apiClient.js:1-19`:

```js
// src/api/apiClient.js — shared axios client (token in memory, cookie sent automatically)
import axios from 'axios';

let accessToken = null;
let onAuthFailure = () => {};
export const setAccessToken = (t) => { accessToken = t; };
export const setAuthFailureHandler = (fn) => { onAuthFailure = fn; };

const baseURL = import.meta.env.DEV ? '' : (import.meta.env.VITE_API_URL || 'https://stonovah-api-staging.onrender.com');

export const api = axios.create({
  baseURL,
  withCredentials: true, // sends/receives the refreshToken cookie
});

api.interceptors.request.use((cfg) => {
  if (accessToken) cfg.headers.Authorization = `Bearer ${accessToken}`;
  return cfg;
});
```

Refresh behavior from `src/api/apiClient.js:21-42`:

```js
let refreshing = null; // single-flight refresh
api.interceptors.response.use(undefined, async (error) => {
  const original = error.config;
  const url = original?.url || '';
  const skip = url.includes('/auth/refresh-token') || url.includes('/auth/login');
  if (error.response?.status === 401 && !original._retry && !skip) {
    original._retry = true;
    refreshing ??= api.post('/api/auth/refresh-token')
      .then((r) => r.data.accessToken) // NOT wrapped in { data }
      .finally(() => { refreshing = null; });
    try {
      const token = await refreshing;
      setAccessToken(token);
      original.headers.Authorization = `Bearer ${token}`;
      return api(original);
    } catch {
      setAccessToken(null);
      onAuthFailure();
    }
  }
  return Promise.reject(error);
});
```

Error helpers from `src/api/apiClient.js:44-55`:

```js
// ---------- error helpers ----------
export const apiErrorMessage = (err, fallback = 'Something went wrong. Please try again.') => {
  if (!err?.response) return 'Cannot reach the server. Check your connection.';
  return err.response.data?.message || fallback;
};

// Zod errors -> { field: 'first message' }
export const apiFieldErrors = (err) => {
  const e = err?.response?.data?.errors;
  if (!e) return {};
  return Object.fromEntries(Object.entries(e).map(([k, v]) => [k, Array.isArray(v) ? v[0] : String(v)]));
};
```

Key rules:

- Access token is in memory only; do not store it in `localStorage`, `sessionStorage`, URLs, logs, or analytics.
- `withCredentials: true` sends the refresh cookie.
- Refresh is skipped for `/auth/refresh-token` and `/auth/login`.
- Refresh is single-flight via `refreshing`.
- Use `apiErrorMessage(error)` for user-facing toast/error display.
- Use `apiFieldErrors(error)` when backend validation errors are shaped as `{ errors: { field: string | string[] } }`.

### 6.2 Local development proxy

`vite.config.js:5-23` proxies `/api` to `http://localhost:4000` for both dev and preview:

```js
const apiProxy = {
  '/api': {
    target: 'http://localhost:4000',
    changeOrigin: true,
  },
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    proxy: apiProxy,
  },
  preview: {
    proxy: apiProxy,
  },
})
```

`.env.development.local` should keep `VITE_API_URL=/api`. Same-origin `/api` avoids cross-origin refresh-cookie problems between `localhost` and `127.0.0.1`.

### 6.3 Publishing/shared HTTP helpers

`src/api/pubHttp.js` provides helpers used by publishing API modules and reusable for future modules only if the backend envelope matches.

Exact excerpt from `src/api/pubHttp.js:4-25`:

```js
// { data: ... } envelope. Falls back to the body for the few endpoints that have none.
export const data = (r) => r.data?.data ?? r.data ?? null;
// Whole body, for list endpoints that return { data, meta, counts?, stats? }.
export const page = (r) => r.data;

// Drops empty query values so "?search=" never reaches the server.
export const clean = (obj = {}) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== ''));
export const csv = (v) => (Array.isArray(v) ? v.join(',') : v);

// Multipart: scalars as strings, objects and arrays as JSON text, files appended per field name.
export function toForm(fields = {}, files = {}) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    if (v === undefined || v === null) continue;
    if (v instanceof Date) fd.append(k, v.toISOString());
    else if (typeof v === 'object') fd.append(k, JSON.stringify(v));
    else fd.append(k, String(v)); // booleans become "true" / "false", which the server expects
  }
  for (const [k, list] of Object.entries(files)) for (const f of [].concat(list || [])) if (f) fd.append(k, f);
  return fd;
}
export const multipart = { headers: { 'Content-Type': false } };
```

Also available:

- `apiUrl(path)` for absolute public/browser-opened API links.
- `blobGet(url, params)` for authenticated blob responses.
- `downloadBlob(request, fallbackName)` for CSV/blob downloads.
- `openSigned(d)` for short-lived signed URLs.

### 6.4 Module API pattern

Admin modules generally define a base path, small `get/post/patch/put/del/list` wrappers, and an exported API object.

Exact excerpt from `src/api/adminPublishing.js:1-16`:

```js
import { api } from './apiClient';
import { data, page, clean, csv, toForm, multipart, blobGet } from './pubHttp';

const B = '/api/admin/publishing';
const get = (u, params) => api.get(`${B}${u}`, { params: clean(params) });
const post = (u, body) => api.post(`${B}${u}`, body);
const patch = (u, body) => api.patch(`${B}${u}`, body);
const put = (u, body) => api.put(`${B}${u}`, body);
const del = (u) => api.delete(`${B}${u}`);
// CSV and PDF downloads: pass the result to downloadBlob(...)
const asCsv = (u, params) => blobGet(`${B}${u}`, { ...params, format: 'csv' });
const withStatus = (p) => (p ? { ...p, status: csv(p.status) } : p);

export const adminPublishingApi = {
  // ───── access, overview, search, audit, staff ─────
  me: () => get('/me').then(data),
```

Exact excerpt from `src/api/adminProduction.js:1-14`:

```js
// Production admin API. Base: /api/admin/production
import { api } from './apiClient';

const B = '/api/admin/production';
const d = (p) => p.then((r) => r.data.data); // { data }
const whole = (p) => p.then((r) => r.data); // lists: { data, meta, counts, ... }
const get = (url, params) => d(api.get(`${B}${url}`, { params }));
const list = (url, params) => whole(api.get(`${B}${url}`, { params }));
const post = (url, body) => d(api.post(`${B}${url}`, body ?? {}));
const patch = (url, body) => d(api.patch(`${B}${url}`, body));
const put = (url, body) => d(api.put(`${B}${url}`, body));
const del = (url) => api.delete(`${B}${url}`).then((r) => r.data?.data);

// multipart: the browser must add the boundary itself
```

Response conventions observed in source:

- Single resources often unwrap `response.data.data`.
- Lists often keep the whole `response.data` because it includes `{ data, meta, counts, ... }`.
- Some endpoints have no `{ data }` envelope; helpers in `pubHttp.js` account for that.
- Always confirm the Talent Management envelope from backend docs before choosing `data`, `page`, or raw `r.data`.

Authenticated admin API modules:

- `src/api/admin.js`
- `src/api/adminProduction.js`
- `src/api/adminPublishing.js`

Feature/domain API modules:

- `src/api/drm.js`
- `src/api/events.api.js`
- `src/api/events.js`
- `src/api/finance.js`
- `src/api/gate.js`
- `src/api/organizer.js`
- `src/api/production.js`
- `src/api/publishing.js`
- `src/api/publishingSeller.js`
- `src/api/public.js`
- `src/api/sales.js`
- `src/api/serviceRequests.api.js`
- `src/api/settings.js`
- `src/api/team.js`

`src/lib/api.js` is a separate axios instance without the shared auth interceptors. Do not use it for authenticated admin calls.

There is no existing `talent*.js` API module.

## 7. Admin layout and navigation

### 7.1 AdminLayout responsibilities

`src/pages/admin/AdminLayout.jsx` owns:

- shared `Navbar` and `Footer`
- desktop sidebar (`hidden ... lg:block`)
- grouped module navigation
- sidebar badge loading
- active-link logic
- scroll-to-top on route change
- `<Outlet />` page rendering

Exact excerpt from `src/pages/admin/AdminLayout.jsx:12-16`:

```js
const mono = 'font-mono text-[10px] font-bold uppercase tracking-[0.18em]';

const groups = [
  { key: 'production', label: 'Production', badge: '10 SUB', items: [
    ['Overview', '/admin/production/overview'],
```

Current groups:

- `production`: Production module links
- `events`: Events module links
- `publishing`: Publishing module links
- `courses`: placeholder `Soon` links

There is no Talent Management nav group.

### 7.2 Active link logic

Exact excerpt from `src/pages/admin/AdminLayout.jsx:81-91`:

```js
useEffect(() => { window.scrollTo({ top: 0 }); }, [pathname]);

const isActive = (to, also) => {
  if (to === '/admin/events') return pathname === to || /^\/admin\/events\/(?!overview|pending)/.test(pathname);
  return pathname === to || pathname.startsWith(`${to}/`) || (!!also && pathname.startsWith(also));
};

const linkCls = (active) =>
  `flex items-center justify-between rounded-lg px-3 py-2 text-[11px] font-bold uppercase tracking-[0.1em] transition-colors ${
    active ? 'bg-[#e10613] text-white' : 'text-white/60 hover:bg-white/[0.05] hover:text-white'
  }`;
```

Exact nav rendering excerpt from `src/pages/admin/AdminLayout.jsx:126-139`:

```jsx
{g.items.map(([label, to, badge, also]) => (
  <Link key={to} to={to} className={`${linkCls(isActive(to, also))} my-0.5`}>
    {label}
    {badge && badges[badge] > 0 && (
      <motion.span
        key={badges[badge]}
        initial={{ scale: 1.5 }}
        animate={{ scale: 1 }}
        className="rounded bg-[#e10613] px-1.5 py-0.5 font-mono text-[9px] text-white ring-1 ring-white/30"
      >
        {badges[badge]}
      </motion.span>
    )}
  </Link>
))}
```

### 7.3 Badge loading pattern

`src/pages/admin/AdminLayout.jsx:61-79` loads badge counts immediately and every 60 seconds. It intentionally ignores 403 errors so admins without a module's access simply do not see that module's badges.

Exact excerpt:

```js
useEffect(() => {
  const load = () => {
    adminApi.overview()
      .then((o) => setBadges((b) => ({ ...b, pending: o.pendingApprovals, refunds: o.attention.refunds, payouts: o.pendingPayouts + o.attention.advances })))
      .catch(() => {});
    // An admin without Production access gets a 403 here, which simply leaves the badges off.
    adminProductionApi.counts()
      .then((c) => setBadges((b) => ({ ...b, prodRequests: c.requestsNew, prodProposals: c.proposalsPending, prodAlerts: c.sourcingAlerts, prodFunding: c.fundingNew })))
      .catch(() => {});

    // An admin without Publishing access gets a 403 here, which simply leaves the badges off.
    adminPublishingApi.counts()
      .then((c) => setBadges((b) => ({ ...b, pubRequests: c.requestsNew, pubQuotes: c.quotesSent, pubBooks: c.booksPendingReview, pubSellers: c.kycPending, pubOrders: c.ordersPending, pubPayouts: c.payoutsPending })))
      .catch(() => {});
  };
  load();
  const id = setInterval(load, 60000);
  return () => clearInterval(id);
}, []);
```

### 7.4 Adding a future admin module

When explicitly asked to implement Talent Management:

- Add page imports in `src/App.jsx`.
- Add protected child routes under `src/App.jsx:300-402`.
- Add a group or links to `groups` in `src/pages/admin/AdminLayout.jsx:14-50`.
- Optionally add badge loading in `src/pages/admin/AdminLayout.jsx:61-79`, only if backend docs define a counts endpoint.
- Keep desktop/mobile behavior consistent; `AdminLayout`'s sidebar itself is hidden below `lg`, unlike some public/seller layouts that use `MobileDrawer`.

## 8. Module-specific access hooks

Admin modules use module access data from the backend, cached once per browser session.

Exact excerpt from `src/pages/admin/publishing/usePubAccess.js:4-19`:

```js
let cache = null; // one request per session

// can.write: requests, quotes, projects, catalogue, sellers, content, samples
// can.finance: project payments, refunds, payouts, commission
// can.lead: settings, terms, email templates, staff roles
export function usePubAccess() {
  const [me, setMe] = useState(cache);
  useEffect(() => {
    if (cache) return;
    adminPublishingApi.me().then((m) => { cache = m; setMe(m); }).catch(() => setMe({ active: false, permissions: [], role: null }));
  }, []);
  const has = (p) => !!me?.permissions?.includes(p);
  return {
    me, loaded: !!me,
    can: { read: has('publishing.read'), write: has('publishing.write'), finance: has('publishing.finance'), lead: !!me?.active && me?.role === 'LEAD' },
  };
}
```

Production has the same shape in `src/pages/admin/production/useProdAccess.js:4-19`.

For Talent Management, only create an equivalent hook if backend docs expose an access/me contract. Do not guess permission strings.

## 9. Reusable UI and data-loading conventions

There is no generic shared `src/components/ui` directory. Reusable admin primitives live under `src/pages/admin`.

### 9.1 `src/pages/admin/ui.jsx`

Exports observed:

- `fadeUp`
- `Card`
- `Pill`
- `Btn`
- `PageHeader`
- `Modal`
- `CountUp`
- `Img`
- `useNow`

Exact `PageHeader` excerpt from `src/pages/admin/ui.jsx:50-67`:

```jsx
export function PageHeader({ eyebrow, title, desc, children }) {
  return (
    <motion.div initial="hidden" animate="visible" variants={fadeUp}
      className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
      <div className="min-w-0 space-y-2">
        {eyebrow && (
          <p className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-red-500">
            <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
            {eyebrow}
          </p>
        )}
        <h1 className="text-3xl font-black tracking-tight md:text-4xl">{title}</h1>
        {desc && <p className="max-w-2xl text-sm leading-relaxed text-white/55">{desc}</p>}
      </div>
      {children && <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>}
    </motion.div>
  );
}
```

`Modal` closes on Escape/backdrop click and locks body scroll while open.

### 9.2 `src/pages/admin/ui2.jsx`

Exports observed:

- `inputCls`
- `sizeLabel`
- `Toggle`
- `FormField`
- `Avatar`
- `Pagination`
- `DropZone`
- `Select`

Exact `Toggle` excerpt from `src/pages/admin/ui2.jsx:11-20`:

```jsx
export function Toggle({ on, onChange, label, disabled }) {
  return (
    <button
      type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={`h-6 w-11 shrink-0 cursor-pointer rounded-full p-0.5 transition-colors disabled:opacity-50 ${on ? 'bg-[#e10613]' : 'bg-white/15'}`}
    >
      <motion.span animate={{ x: on ? 20 : 0 }} className="block h-5 w-5 rounded-full bg-white" />
    </button>
  );
}
```

Important caveat: `DropZone` only stores file metadata. Real uploads must call the correct API/storage endpoint.

### 9.3 `src/pages/admin/adminBits.jsx`

Exports observed:

- `useLoad`
- `ErrorLine`
- `KV`
- `humanize`
- `ConfirmModal`

Exact `useLoad` excerpt from `src/pages/admin/adminBits.jsx:6-18`:

```js
// Loads data, keeps the previous value while reloading, and exposes reload()
export function useLoad(fn, deps = []) {
  const [state, set] = useState({ data: null, error: '', loading: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    set((s) => ({ ...s, loading: true }));
    fn().then((d) => live && set({ data: d, error: '', loading: false })).catch((e) => live && set((s) => ({ data: s.data, error: apiErrorMessage(e), loading: false })));
    return () => { live = false; };
  }, [...deps, n]); // eslint-disable-line react-hooks/exhaustive-deps
  const setData = (updater) => set((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater }));
  return { ...state, setData, reload: () => setN((x) => x + 1) };
}
```

Use `useLoad` for page data unless the future feature needs a different, backend-driven pattern. It preserves previous data during reload, sets user-facing API errors, exposes `reload()`, and now exposes `setData` for optimistic updates.

### 9.4 Other admin kits

- `src/pages/admin/publishing/pubUi.jsx`: publishing breadcrumbs; `Breadcrumb` at line 44.
- `src/pages/admin/publishing/pubAdminKit.js`: publishing section/problem/save-bar primitives.
- `src/pages/admin/production/prodAdminKit.js` or sibling production kit files: production-specific page helpers.
- `src/pages/admin/publishing/pubSettingsTabs.js`: multi-tab settings subcomponents.
- `src/pages/admin/publishing/usePubAccess.js`, `src/pages/admin/production/useProdAccess.js`: module access.

## 10. Optimistic update pattern

Reference: `src/pages/admin/publishing/PubSettings.jsx`.

The cover-enforcement toggle updates immediately, calls PATCH, replaces state with server result, and rolls back on failure.

Exact excerpt from `src/pages/admin/publishing/PubSettings.jsx:101-114`:

```jsx
const saveCoverEnforcement = async (value) => {
  const previous = coverEnforcement;
  setCoverEnforcement(value);
  setBusy(true);
  try {
    const saved = await A.settings.update(coverEnforcementPatch(value));
    setCoverEnforcement(coverEnforcementAfterSave(saved, value));
    toast.success('Settings saved');
  } catch (e) {
    setCoverEnforcement(coverEnforcementAfterFailure(previous));
    toast.error(apiErrorMessage(e));
  } finally {
    setBusy(false);
  }
};
```

For data loaded with `useLoad`, the equivalent is to call `q.setData(...)`, perform the request, then either keep the server response or call `q.setData(() => previous)` on failure. Several existing admin pages use this pattern for toggles and checkboxes.

Pure transformation/rollback helpers belong in `src/utils/*.test.js`-covered utility files when practical, following `src/utils/publishingSettings.js` and `src/utils/publishingSettings.test.js`.

## 11. Visual/UX conventions

- Dark admin shell: `bg-brand-black`, white text, red accent `#e10613`.
- Fonts: Tailwind `font-mono` for labels/codes, `font-sans` for body.
- Small uppercase tracking labels are common.
- Cards use `rounded-xl border border-white/[0.07] bg-[#161616]`.
- Buttons are uppercase, small, and use `Btn` variants.
- Toasts use `react-hot-toast`: `toast.success`, `toast.error(apiErrorMessage(e))`.
- Motion uses framer-motion with short fade/slide transitions.
- Modals use `ui.jsx` `Modal` or `adminBits.jsx` `ConfirmModal`.
- Tables/forms are page-local; prefer nearby page examples over inventing new abstractions.

Useful representative pages:

- `src/pages/admin/publishing/PubSettings.jsx`: settings form, dirty tracking, access gating, optimistic toggle.
- `src/pages/admin/publishing/PubProjects.jsx`, `src/pages/admin/publishing/PubProjectDetail.jsx`: list/detail page structure.
- `src/pages/admin/production/ProdServices.jsx`, `src/pages/admin/production/ProdServiceDetail.jsx`: catalogue/list/detail patterns.
- `src/pages/admin/production/ProdPast.jsx`, `src/pages/admin/production/ProdPastDetail.jsx`: archive-like data and toggles.
- `src/pages/admin/pages/TicketTemplates.jsx`: forms, table rows, toggles, checkboxes.

## 12. Security and correctness guardrails

- Keep access tokens in memory through `apiClient.js`.
- Do not log tokens, cookies, signed URLs, DRM keys, or raw user data.
- Do not weaken DRM verification or introduce key-bypass paths.
- Do not store raw CEK/key material in browser storage, URLs, logs, or analytics.
- Do not create direct cross-origin API URLs in development; use `/api` and the Vite proxy.
- Do not assume nav visibility protects a route; use route guards and backend authorization.
- Do not assume a Talent Management endpoint from naming conventions; use backend docs.
- Do not change existing working behavior while adding a new module.
- Do not install packages unless the implementation task explicitly requires it and the user approves.

## 13. Recommended future implementation seams

These are integration points, not changes made for this handoff.

If the backend docs describe an admin-only Talent Management API:

- API module: add a new module under `src/api/` (for example `adminTalent.js`) importing `api` from `./apiClient`; derive the base path, methods, response unwrapping, query cleaning, multipart handling, and upload/download behavior from backend docs.
- Access hook: add a module-local hook under the new page folder only if backend docs define an access/me response.
- Pages: add a folder under `src/pages/admin/` following the existing module style, such as `talent/` with list/detail/settings pages as actually required by the API docs.
- Routes: register them under the protected `/admin` branch in `src/App.jsx`.
- Navigation: add a group to `groups` in `src/pages/admin/AdminLayout.jsx`; add badges only if a counts endpoint exists.
- UI: reuse `PageHeader`, `Card`, `Btn`, `Modal`, `Toggle`, `FormField`, `Select`, `Pagination`, `useLoad`, `ErrorLine`, `ConfirmModal`, and toasts.
- Tests: extract pure helpers into `src/utils/` and add `src/utils/*.test.js` tests when useful.
- Verify with `& npm.cmd test`, `& npm.cmd run lint`, and `& npm.cmd run build`.

If the future requirement is public/seller/customer-facing instead of admin, choose the matching route area and auth guard (`RequireRole role="SELLER"`, `role="CUSTOMER"`, or no guard), and follow the corresponding existing page folder rather than forcing it into `/admin`.

## 14. Reference file map

Line numbers are from inspection time and may drift.

| File | Why it matters |
| --- | --- |
| `index.html` | HTML shell and React entry. |
| `src/main.jsx` | StrictMode boot and global CSS. |
| `src/App.jsx` | Route registry; admin routes at `292-403`. |
| `package.json` | Scripts and dependency versions. |
| `vite.config.js` | `/api` dev/preview proxy. |
| `.env.development.local` | Local `VITE_API_URL=/api`. |
| `src/api/apiClient.js` | Shared token/refresh/error client. |
| `src/api/pubHttp.js` | Shared data/page/query/multipart/blob helpers. |
| `src/api/admin.js` | Traditional admin API module pattern. |
| `src/api/adminPublishing.js` | Modern publishing admin API module pattern. |
| `src/api/adminProduction.js` | Modern production admin API module pattern. |
| `src/lib/api.js` | Separate unauthenticated client; avoid for admin calls. |
| `src/config/routes.js` | `ROUTES` and `homeFor`. |
| `src/context/AuthContext.jsx` | Auth provider, `useAuth`, `useCan`, `Can`. |
| `src/components/RequireRole.jsx` | Route role/permission guard. |
| `src/pages/admin/AdminLayout.jsx` | Admin shell, groups, badges, active nav, `Outlet`. |
| `src/pages/admin/ui.jsx` | Card, Btn, Pill, PageHeader, Modal, CountUp, Img. |
| `src/pages/admin/ui2.jsx` | Toggle, FormField, Select, Pagination, inputCls, DropZone. |
| `src/pages/admin/adminBits.jsx` | `useLoad`, ErrorLine, KV, ConfirmModal. |
| `src/pages/admin/publishing/pubUi.jsx` | Publishing breadcrumb primitive. |
| `src/pages/admin/publishing/usePubAccess.js` | Module access hook pattern. |
| `src/pages/admin/production/useProdAccess.js` | Module access hook pattern. |
| `src/pages/admin/publishing/PubSettings.jsx` | Form/dirty/access/optimistic reference. |
| `src/utils/publishingSettings.js` | Pure optimistic helper pattern. |
| `src/utils/publishingSettings.test.js` | Utility test pattern. |
| `src/pages/GeneralLandingPage.jsx` | Placeholder Talent Management marketing card. |
| `src/components/Footer/Footer.jsx` | Placeholder Talent Management footer label. |
| `src/pages/production/ProdLive.jsx` | Placeholder `/talent` arm link with no matching route. |

## 15. Open questions for the implementation task

Ask for or confirm from backend docs before coding:

- Is Talent Management admin-only, seller-facing, public, or multi-area?
- What are the exact endpoint base paths and methods?
- What are the response envelopes for single resources and lists?
- What permission strings, if any, gate read/write/finance/lead actions?
- Are uploads, documents, media, contracts, or profile photos involved?
- Are there counts/badges for admin navigation?
- Are there customer-visible Talent Management pages, or only an admin back office?
- Should any existing placeholder `/talent` or `link: '#'` be replaced, and only if explicitly requested?
