# Data layer — web-admin

How data moves between the portal and the Track Me API: the one HTTP layer, the session and its
refresh, errors, the query cache and its persistence, the two sockets, and offline behaviour.

```
page → hook (TanStack Query, qk.*) → adminApi.* → request() in src/api.js → fetch(getApiBaseUrl() + path)
```

## 1. `src/api.js` — the single HTTP layer

- `adminApi` holds one function per endpoint. Pages and hooks never call `fetch` themselves.
- `request(path, options)`:
  - reads the stored session (`lib/authSession.js`) and attaches `Authorization: Bearer <token>`;
  - refreshes an already-expired access token **before** sending (`isJwtExpired`);
  - on a **401**, refreshes once and retries the request once (`retryAfterRefresh: false` on the
    retry). A **403** is a role or deactivation refusal and is never retried;
  - when a 401 cannot be fixed by a refresh, ends the session: clears the stored auth and the
    persisted query cache, then sends the browser to `/login?reason=session_expired`. Sign-in and
    password-reset calls are exempt (their 401 means a wrong password);
  - a refresh that got **no verdict** (offline, 5xx, rate limit) never ends the session.
- `REFRESH_EXEMPT_PATHS` lists the endpoints a refresh cannot help: login, refresh, logout and the
  three forgot-password calls.
- **Refresh is single-flight.** Concurrent callers in one tab share one refresh
  (`getSharedRefresh()`); across tabs the refresh runs under the Web Lock `admin-auth-refresh`,
  because the backend rotates the refresh token and refuses the old one. Detail:
  [`../modules/AUTH.md`](../modules/AUTH.md).
- **Base URL:** `getApiBaseUrl()` from `lib/apiMode.js`, read on every call: `VITE_API_URL`
  (default `http://localhost:5000`), or the sandbox URL when Developer Mode's toggle is on in a dev
  build.

## 2. Errors

`request()` throws an `Error` whose:

- `message` is the backend's `message`, or every validation message joined with `; `;
- `fieldErrors` is the full list of validation messages;
- `status` is the HTTP status. **No `status` means the request never got a response** (offline,
  timeout, DNS), which is how the UI tells "the server said no" from "the network failed".

`components/shared/error-state.jsx` (`humanizeError`) turns that into copy: 401/403/404/5xx get
specific text, an error with no `status` reads "Network error. Check your connection and try
again.", anything else shows the server's own message. `AsyncSection` wraps a data view with the
loading skeleton, `ErrorState` with Retry, the offline card, and keeps the last good data on
screen when a background refetch fails. Toasts (`sonner`) use `toast.success` / `toast.error`.

## 3. The query cache (`src/lib/queryClient.js`, `src/lib/queryKeys.js`)

- Defaults: `staleTime` 30 s, `gcTime` 24 h, queries `retry: 1`, mutations `retry: 0`,
  `networkMode: 'offlineFirst'`, no refetch on window focus unless a hook asks for it.
- Every key comes from `qk.*` in `src/lib/queryKeys.js`. Mutations invalidate the keys they
  change in `onSuccess`.
- Long-lived lists set a longer `staleTime` (the route catalogue 15 min, organizations and the
  enrollment schema 1 h). Live-ish data polls: custom routes every 30 s, the enrollment count every
  30 s, notifications every 60 s, the manager fleet snapshot every 30 s.
- The Topbar's refresh button calls `useRefreshData()`, which invalidates every active query.

## 4. Persistence

- `main.jsx` wraps the app in `PersistQueryClientProvider`; successful queries are written to
  `localStorage` under `trackme-admin-query-cache` (versioned by `PERSIST_SCHEMA_VERSION`).
- **Never persisted:** any key with a `'live'` segment (vehicle positions) and any key with an
  `'enrollment-key'` segment (a credential). Failed queries are not persisted either.
- `clearPersistedQueryCache()` wipes memory and disk. It runs on sign-in, on sign-out and when a
  401 ends the session, so one manager never sees another's rows on a shared browser.
- Session tokens live separately, under `admin-auth` in `localStorage` (Remember me) or
  `sessionStorage`, never both.

## 5. Realtime (Socket.IO)

| Adapter | Used by | Events | Doc |
|---|---|---|---|
| `lib/tracking-socket.js` | `hooks/use-tracking.js` (Live tracking) | `vehicle:subscribe` / `vehicle:unsubscribe` out; `vehicle:update`, `vehicle:status` in | [`../modules/TRACKING.md`](../modules/TRACKING.md) |
| `lib/notification-socket.js` | `hooks/use-manager-notifications.js` (the bell) | `notification:new` in | [`../modules/NOTIFICATIONS.md`](../modules/NOTIFICATIONS.md) |

Both connect to `getApiBaseUrl()` over websockets, and both pass `auth` as a function so every
reconnect sends the newest access token. A socket only speeds things up: REST polling stays the
fallback, and a socket error never replaces real data with a made-up state. Event names and
payloads are a contract with the backend's
[`REALTIME.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/REALTIME.md).

## 6. Offline

- `hooks/use-online-status.js` reads `navigator.onLine`; `layout/OfflineBanner.jsx` shows the
  banner and a short "back online" note.
- With cached data a view keeps it on screen under "Offline — showing saved information" with a
  `StaleChip`; with nothing cached it shows the calm `OfflineCard`, never the red error state.
- Every control that writes is disabled offline with an "Unavailable offline" note. Writes are
  never queued, and sign-in / password reset need a connection.
- Live tracking never plots a saved position.
