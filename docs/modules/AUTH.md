# AUTH — Web Admin

Login, forgot/reset password, session persistence, refresh, and the manager vs super-admin gate.

**Status:** `SHIPPED`

**Role:** Both. This is the gate everything else sits behind — `ProtectedShell` in `App.jsx`
decides which of the two role-branched `<Routes>` trees (super-admin vs manager) a session sees,
or bounces to `/login` if there's no valid session at all.

---

## 1. Purpose

Authenticate a manager or super-admin, keep them signed in across reloads (with a Remember-me
choice of `localStorage` vs `sessionStorage`), silently refresh an access token in the background,
and surface a login failure's *actual* cause (wrong credentials vs a deactivated account) rather
than one generic string. Forgot/reset-password is reached from `LoginPage`. There is no invite or
first-login activation page: the backend no longer issues manager setup links, so the old
`/activate` page (`ActivateAccountPage`) and its `account-setup` API calls were removed on
2026-12-22, and `/activate` now falls through like any other unknown path.

## 2. Key files

| File | Responsibility |
|---|---|
| `src/App.jsx` | `LoginShell` (login submission, role validation, post-login navigation), top-level `App` (session hydration + silent refresh on load, logout with server revocation, profile patches to the stored user), `ProtectedShell` (role-branched route trees + the auth gate). |
| `src/pages/LoginPage.jsx` | The login form; renders whatever `error` string `LoginShell` passes it verbatim, no message processing of its own. |
| `src/pages/ForgotPasswordRequestPage.jsx` / `ForgotPasswordVerifyPage.jsx` / `ForgotPasswordResetPage.jsx` | The 3-step OTP reset flow; persist `email`/`resetToken` to `sessionStorage` (`lib/forgotPasswordSession.js`) so a refresh mid-flow doesn't restart it. |
| `src/lib/authSession.js` | `readStoredAuth`/`writeStoredAuth`/`clearStoredAuth` (Remember-me storage), `getJwtPayload`/`isJwtExpired` (client-side JWT decode, no signature check — expiry only). |
| `src/hooks/use-refresh.js` | `useRefreshData()` — invalidates every active TanStack Query cache; used by the Topbar manual refresh control, unrelated to token refresh. |
| `src/api.js` | The one HTTP layer. Owns the bearer token attach, the 401 retry-after-refresh flow, and `REFRESH_EXEMPT_PATHS` (login/refresh/logout/forgot-password — endpoints a refresh attempt would be pointless or recursive for). |

## 3. Data flow

```
LoginShell.handleLogin ──> adminApi.login(email, password, rememberMe) ──> POST /api/auth/login
  success → clearPersistedQueryCache() → writeStoredAuth() → navigate to role's dashboard
  failure → setError(err.message) → LoginPage renders it verbatim

App mount ──> readStoredAuth() ──> if refreshToken present ──> adminApi.refreshSession()
  success → the rotated tokens are already stored; null means signed out meanwhile
  rejected (err.status 401/403) → clearStoredAuth() → back to /login
  network/other failure → keep the stored session, don't log out on a blip

Sign out ──> clearStoredAuth() + clearPersistedQueryCache() at once ──> adminApi.logout(oldTokens), not awaited

Mid-session 401 ──> request() refreshes once and retries
  refresh rejected (401/403), or the 401 comes back anyway ──> handleUnauthorized():
    clearStoredAuth() + clearPersistedQueryCache() ──> /login?reason=session_expired
  refresh got no verdict (offline, 5xx, rate limit) ──> session kept, the error surfaces
```

Since 2026-12-22 **any** 401 that a refresh cannot fix ends the session (a revoked session, code
`SESSION_REVOKED`, or a deleted account, "User not found"), not only a "not authorized" message.
A 403 ends it only when its code is `SESSION_REVOKED` or its message says the token was refused; a
plain role refusal leaves the session alone. The sign-in and password-reset calls are exempt,
because their 401 means a wrong password. Clearing the persisted query cache on every one of these
paths is what stops the next manager on a shared browser seeing the last one's rows.

### Refresh-token rotation

The backend replaces the refresh token on every refresh and refuses the old one, so exactly one
caller may spend it:

- **Within a tab**, `getSharedRefresh()` gives concurrent callers one refresh call.
- **Across tabs**, the refresh runs under the Web Locks lock `admin-auth-refresh`. A tab that
  waited re-reads storage and skips the call if the token already changed.
- **If storage changes while a refresh is in flight** (sign-out, new sign-in, another tab), the
  stored session wins: it is neither overwritten nor cleared.
- **Only a 401 or 403 from the refresh ends a session.** Offline, 5xx and rate limits keep it.
- **Never write tokens from React state.** `App`'s `auth` state holds the tokens from page load;
  profile patches merge into `readStoredAuth()` instead.

Every request goes through `src/api.js`'s single `request()` helper — see
[`api.js's request() error surfacing (issue #42)`](../testing/TESTING_GUIDE.md) row for the shape it
throws on failure.

## 4. Contracts

| Kind | Name | Notes |
|---|---|---|
| REST | `POST /api/auth/login` | `{ email, password, rememberMe }` (`rememberMe` picks the longer backend session, see §5) → `{ token/accessToken, refreshToken, user }`. `user.role` must be `super-admin` or `admin` (manager) — any other role is rejected client-side even on a 200. |
| REST | `POST /api/auth/refresh-token` | Silent refresh on app load and on a 401 mid-session (single-flight — concurrent 401s share one refresh call). |
| REST | `POST /api/auth/logout` | Best-effort server-side session invalidation with the bearer token (refreshing an expired one first, without storing it); the client clears its own storage regardless. |
| REST | `POST /api/auth/forgot-password/request-otp` / `verify-otp` / `reset` | The 3-step reset flow. |
| Storage | `admin-auth` (`localStorage` or `sessionStorage`, never both) | Whichever the last `writeStoredAuth(auth, rememberMe)` call chose; `readStoredAuth` checks `localStorage` first, falls back to `sessionStorage`. |

Backend side: [`AUTH.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/AUTH.md) — four-collection identity model
(`User`/`Driver`/`Manager`/`SuperAdmin`), the `login` controller's distinct
401/403 responses referenced below.

## 5. Not visible in the frontend

- **The backend decides how long a session lasts** (issue #143). By default, "Remember me" gives a
  refresh token that lasts 30 days from the latest refresh and never past 90 days from the password
  sign-in; without it, 7 days from the latest refresh. Logout, a password change or reset, and
  deactivation end the stored session. A backend deployed without the #143 change ignores
  `rememberMe`.
- **Wrong credentials and a deactivated account already render distinct, actionable messages** —
  this is a backend fact, not a frontend one. `authController.js`'s `login` returns 401
  `"Invalid email or password"` (or `"Invalid driver ID or password"`) for a bad credential check,
  and a separate 403 `"Account has been deactivated. Contact super admin."` once credentials
  match but `isActive === false`. `LoginShell.handleLogin`'s catch does `err.message || 'Login
  failed'` with no normalization, and `LoginPage` renders that string as-is — so the distinction
  reaches the user unmodified (issue #70). Don't add message rewriting here; if the wording ever
  needs to change, change it in the backend controller so REST clients besides this one stay in
  sync.
- **A network/timeout failure during silent token refresh is treated differently from a genuine
  rejection.** `api.js`'s thrown `Error` always carries `error.status` from the HTTP response; a
  failure that never got a response (offline, timeout) has no `status` at all. `App`'s mount-time
  refresh only calls `clearStoredAuth()` when `err.status` is `401` or `403` — anything else (a
  blip, the backend restarting) leaves the stored session alone rather than logging the user out
  on every flaky reload.
- **The same `error.status`-presence signal is how the app-wide `ErrorState` component tells a
  network/timeout failure apart from a server rejection**, not just during token refresh.
  `src/components/shared/error-state.jsx`'s `humanizeError` checks `error.status` first (401/403/
  404/5xx get specific copy); an error with **no** `status` at all — the request never got a
  response — renders "Network error. Check your connection and try again." instead of falling
  through to raw, often-unhelpful message text. This matters because a real fetch-level failure's
  message varies by browser/cause ("Failed to fetch", Safari's "Load failed", a timeout
  `AbortError`) and doesn't reliably contain the word "network", so message-text sniffing alone
  used to miss most of them (issue #76). `AsyncSection`/`ErrorState` consumers (`DashboardPage`,
  `ManagerDashboardPage`, `ManagerTrackingPage`, `OperationsPage`, `RoutesPage`) get this for free;
  a status-bearing error whose status doesn't match one of the specific buckets still shows its own
  message verbatim (e.g. a 400 validation rejection), unchanged from before.
- **`REFRESH_EXEMPT_PATHS`** in `api.js` is why login itself never gets caught in a refresh-retry
  loop: login, refresh, logout, and the three forgot-password endpoints are excluded from the
  "401 → try refresh → retry" path, since none of them can be fixed by refreshing a token that
  doesn't exist yet.
- **`isJwtExpired`/`getJwtPayload` decode the JWT client-side with no signature verification** —
  they exist purely to proactively refresh a token that's about to expire before firing a request
  with it, not as any kind of security check. The server is always the real authority.

## 6. Known gotchas

- **Where the refresh token lives, and the trade-off.** It is stored in `localStorage` (Remember
  me) or `sessionStorage`, so any script running on this origin can read it: an XSS bug would leak a
  long-lived credential. An `httpOnly` cookie would prevent that, but needs backend work (setting
  the cookie, CSRF protection, credentialed CORS), and the portal and API are on different sites
  (`vercel.app` and `onrender.com`), where browsers may block the cookie as third-party. Revisit if
  both move under one domain. Until then rotation limits how long a copied token stays useful.
- **One session per account.** The backend stores a single refresh-token hash per profile, so
  signing in on a second browser or device makes the first one's next refresh fail and signs it out.
- **Two storages, chosen once at login, never split.** `writeStoredAuth` always clears both
  `localStorage` and `sessionStorage` before writing to just one, based on `rememberMe` — there is
  no code path that reads from one and writes to the other mid-session.
- `ProtectedShell`'s role check (`isSuperAdmin`/`isManager`) is a **UI convenience**, not the
  access boundary — every backend endpoint re-checks the role independently. A bug here would be a
  bad user experience, not a security hole.
- `toast.success('Logged out successfully')` / `toast('Data refreshed')` in `App.jsx` are unrelated to the
  auth *logic* — don't confuse them with error surfacing; they're plain confirmations.

## 7. Tests covering this module

| Layer | File | What it locks |
|---|---|---|
| Unit | `src/__tests__/App.test.jsx` | role-gated routing, login submission incl. distinct wrong-password vs deactivated-account messages (issue #70), session hydration/silent-refresh, logout. |
| Unit | `src/__tests__/api.test.js` | `request()`'s error surfacing, token-refresh retry gating, single-flight refresh, proactive refresh. |
| Unit | `src/__tests__/api.auth.test.js` | refresh-token rotation across tabs, `rememberMe` on login, logout revocation, an unrefreshable 401 ending the session and clearing the cache, the sandbox base URL. |
| Unit | `src/pages/__tests__/ForgotPasswordVerifyPage.test.jsx`, `ForgotPasswordResetPage.test.jsx`, `ForgotPasswordRequestPage.test.jsx` | the OTP reset flow, including refresh-survival via `sessionStorage`. |
| Unit | `src/pages/__tests__/LoginPage.test.jsx` | mobile decorative background map — a second, `aria-hidden`/`pointer-events: none` copy of `SriLankaRouteMap` renders behind the form on mobile viewports (issue #79); the desktop side panel's map stays the only one reachable by role, so `getByRole('img', ...)` queries against it are unaffected. |
| e2e (Playwright) | `e2e/login.spec.ts` | the real login form, typed and submitted (not the `loginAsManager`/`loginAsSuperAdmin` shortcut), for both roles this portal serves, plus the invalid-credentials, unsupported-role, and session-expiry-redirect cases (issue #28). |
| e2e (Playwright) | `e2e/password-reset.spec.ts` | the full 3-screen forgot-password journey as one continuous flow, plus an expired code and a mid-flow refresh (issue #28). |

## 7a. Offline behaviour (Offline & Caching Audit §7)

LoginPage and the three ForgotPassword steps each call `useOnlineStatus()`
and, while `navigator.onLine` is false, disable their submit button and show a warning `Alert`
("You need a connection to sign in.", etc.). The expiring-code pages (verify, reset) add
a "don't wait — the code expires" note. **Auth submits are never queued** — the user must see the
real result (including "email already taken" / an expired token).

## 8. Change protocol

See [`MODULE_TEMPLATE.md`](../processes/templates/MODULE_TEMPLATE.md). Any change to `request()`'s
error/retry behavior needs a test proving the exempt-paths list and the single-flight refresh
still hold — a regression here breaks every page in the app, not just one.
## Router type (data router, since 2026-09-22)

`src/main.jsx` mounts a **data router**:

```jsx
const router = createBrowserRouter([{ path: '*', element: <App /> }])
<RouterProvider router={router} />
```

`App` still declares its own `<Routes>`/`<Route>` tree as a *descendant* of that one splat
route. The splat route exists purely to provide the data-router context, which
`useBlocker` requires — `EnrollmentFormPage` uses it to guard unsaved edits, and under the
previous plain `BrowserRouter` that page threw "useBlocker must be used within a data
router" and the `ErrorBoundary` replaced the whole shell.

Two consequences to keep in mind:

- **Do not swap this back to `BrowserRouter`.** It breaks the super-admin `/enrollment-form` page.
  `e2e/enrollment-form-guard.spec.ts` is the regression guard; the Vitest spec for that
  page mocks `useBlocker` away and cannot catch it.
- Because the routes are descendant routes rather than route objects, the data-router
  *features* (`loader`, `action`, `useNavigation`, `useFetcher`) are **not** available.
  Only the context-dependent hooks like `useBlocker` work. Wiring loaders up means
  converting `App`'s role-conditional routing into route objects, which would also mean
  moving every test wrapper from `MemoryRouter` to `createMemoryRouter`.
