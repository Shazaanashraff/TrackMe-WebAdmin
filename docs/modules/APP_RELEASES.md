# APP_RELEASES — TrackMe Admin Portal

**Status:** `SHIPPED` — public download links on the landing page's `AppDownloadsSection`, plus
the super-admin `AppReleasesPage` at `/admin/releases` that registers them. Built against a
backend API contract delivered by a parallel workstream (see §4) — if any shape below drifts from
the live backend, trust the backend's own docs/route and fix this file.

**Serves:** the public landing page (unauthenticated) for downloads; `/admin/releases` is
super-admin only for registering/retracting releases.

---

## 1. Purpose

Lets a super-admin register built driver/rider app binaries (or TestFlight invite links) and
exposes the latest active one per (app, platform) pair on the public landing page, so a visitor
can download the Android APK or join iOS TestFlight without going through an app store listing.

**Hosting model — read this before changing anything here.** Built APK/IPA binaries are committed
directly into `web-admin/public/downloads/` (a deliberate choice over backend storage or S3, made
for simplicity). This permanently grows the git repo's size over time — a known, accepted
tradeoff, not an oversight. **This page is the only way to register a release.** There is no
file-upload: whoever runs a build must manually commit the binary into `public/downloads/`, then
come to `/admin/releases` and fill in the matching `downloadUrl` (e.g.
`/downloads/trackme-driver-1.2.0.apk`) by hand. An iOS release's `downloadUrl` is a TestFlight
invite link instead of a binary — there is nothing to commit for that platform.

## 2. Key files (one job each)

| File | Responsibility |
|---|---|
| `src/components/landing/AppDownloadsSection.jsx` | Public section on `/`: two cards (Driver App, Rider App), each with an Android download link (version + formatted file size) and/or an iOS "Open in TestFlight" link, derived from `GET /api/app-releases`. Shows a disabled "Coming soon" state per platform when no release exists yet instead of erroring. Lazy-mounted — see `LandingPage.jsx` / `use-in-view.js` below. |
| `src/pages/releases/AppReleasesPage.jsx` | Super-admin page at `/admin/releases`: a Driver/Rider tab switch, a form to register a new release, and a history table (version, platform, versionCode, createdAt, isActive) with a retract/reactivate toggle. Visually simple by design — correctness and structure over polish, another developer refines the look later. |
| `src/hooks/use-app-releases.js` | TanStack Query hooks: `useAppReleases` (public list), `useAppReleaseHistory(app)` (super-admin), `useCreateAppRelease`, `useUpdateAppReleaseStatus` (both invalidate `qk.appReleases.all()` on success). |
| `src/api.js` | `getAppReleases`, `createAppRelease`, `getAppReleaseHistory`, `updateAppReleaseStatus` — the only HTTP entry points for this module, per the app's "all HTTP goes through `api.js`" rule. |
| `src/lib/queryKeys.js` | `qk.appReleases.{all,public,history}` — the key factory entries this module's hooks derive from. |
| `src/hooks/use-in-view.js` | `IntersectionObserver`-backed `[ref, isInView]` hook (`rootMargin: '200px'`), generic — not specific to this module, but it exists because of it. Used to defer `AppDownloadsSection`'s mount (and therefore its `getAppReleases()` call) until the visitor scrolls near it. |
| `src/pages/LandingPage.jsx` | Wraps `AppDownloadsSection` in `React.lazy()` + `Suspense`, and only renders it past a placeholder `<div ref={...}>` once `use-in-view` reports `isInView`. |
| `src/layout/AppShell.jsx` / `src/layout/Topbar.jsx` | `SUPER_ADMIN_NAV` gains an "App releases" entry (`/admin/releases`); `Topbar`'s `ROUTE_LABELS` maps it to "App Releases" for the breadcrumb. |
| `public/downloads/` | Where built binaries are committed by hand (see hosting model above). `.gitkeep` holds the empty directory in git until the first real binary lands. |
| Backend (other repo) | `GET /api/app-releases` (public), `GET /api/app-releases/history?app=` , `POST /api/app-releases`, `PATCH /api/app-releases/:id` (all auth'd except the first) — see that repo's own docs for the authoritative contract. |

## 3. Data flow

```
LandingPage → (scroll near) → AppDownloadsSection → useAppReleases → adminApi.getAppReleases
  → GET /api/app-releases (public, no token)

AppReleasesPage → useAppReleaseHistory(app) → adminApi.getAppReleaseHistory
  → GET /api/app-releases/history?app=driver|rider (super-admin auth)
AppReleasesPage → useCreateAppRelease → adminApi.createAppRelease
  → POST /api/app-releases (super-admin auth) → invalidates qk.appReleases.all()
AppReleasesPage → useUpdateAppReleaseStatus → adminApi.updateAppReleaseStatus
  → PATCH /api/app-releases/:id { isActive } (super-admin auth) → invalidates qk.appReleases.all()
```

## 4. Contracts (API / socket / storage)

| Kind | Name | Shape / notes |
|---|---|---|
| REST | `GET /api/app-releases` | Public. `{ releases: [{ _id, app: 'driver'\|'rider', platform: 'android'\|'ios', version, versionCode, downloadUrl, releaseNotes, mandatory, fileSizeBytes, isActive, createdAt }] }` — latest **active** release per (app, platform), up to 4 entries. |
| REST | `GET /api/app-releases/history?app=driver\|rider` | Super-admin auth. `{ releases: [...] }`, all records for that app, newest first (active + retracted). |
| REST | `POST /api/app-releases` | Super-admin auth. Body `{ app, platform, version, versionCode, downloadUrl, releaseNotes, mandatory, fileSizeBytes }` → 201, creates a release. |
| REST | `PATCH /api/app-releases/:id` | Super-admin auth. Body `{ isActive }` → toggles a release's active flag (retract/reactivate). |

> `"rider"` is the API's and this module's name for what the rest of the folder structure/repo
> umbrella calls "user-app". Do not introduce a third spelling.

## 5. Not visible in the frontend

- **Binaries are never fetched by this module's own code.** The Android `<a download>` and iOS
  "Open in TestFlight" `<a>` are plain links — the browser only fetches the target when clicked,
  so there is no additional lazy-loading needed on the binaries themselves (only the section
  around them is lazy-mounted).
- **The backend decides what "latest active" means** (likely most-recent `createdAt` with
  `isActive: true` per app+platform) — this module trusts whatever `GET /api/app-releases`
  returns and does no client-side "latest" computation of its own.
- **`mandatory` and `releaseNotes` are captured and stored but not yet consumed anywhere in this
  app.** They exist for a future in-app update-prompt feature in the driver/rider apps themselves
  (a different repo) — nothing here reads them back.

## 6. Known gotchas / regressions

- **Lazy-mount depends on a real scroll container.** `AppDownloadsSection` only mounts once its
  wrapping `<div ref={...}>` (see `LazyAppDownloads` in `LandingPage.jsx`) crosses the
  `IntersectionObserver`'s `rootMargin: '200px'` threshold. The app's actual scroll container is
  `#root` (`index.css`: `html, body, #root { height: 100%; }`, with `#root` carrying
  `overflow-y: auto`), **not** `window`/`document.body` — `window.scrollTo()` /
  `Element.scrollIntoView()` against `document.body` will silently do nothing while testing this
  by hand in a console; scroll `document.getElementById('root')` instead (or, in a real browser,
  just actually scroll — mouse wheel/trackpad events target the real hit-tested scroll container
  regardless of this quirk).
- **`formatFileSize` in `AppDownloadsSection.jsx` is a small local helper, not shared.** If a
  second place in the app ever needs to format bytes, promote it to `src/lib/` instead of copying
  it — don't let a third copy appear.
- **No file-upload, by design** (see §1's hosting model). A PR that adds one without first
  reading and updating this doc's hosting-model note is making an undocumented architecture
  change, not just a feature add.
- **`AppReleasesPage` has no delete.** Retiring a bad release is "Retract" (`isActive: false`),
  which removes it from the public landing page but keeps the history row — there is intentionally
  no hard-delete endpoint in the contract.

## 7. Tests covering this module

| Layer | File | What it locks |
|---|---|---|
| Unit/RTL | `src/components/landing/__tests__/AppDownloadsSection.test.jsx` | both app cards render; an Android release renders a `download` link with the right `href`, version, and formatted file size; an iOS release renders "Open in TestFlight" linking to the raw `downloadUrl`; a missing platform/app shows disabled "Coming soon" instead of erroring, including when the fetch itself rejects. |
| Unit/RTL | `src/pages/releases/__tests__/AppReleasesPage.test.jsx` | defaults to the driver tab and fetches its history; the create form submits the exact payload shape (including the number coercion for `versionCode`/mandatory boolean); the history table renders version/platform/versionCode/createdAt/status; the retract/reactivate button calls `updateAppReleaseStatus` with the toggled flag; switching tabs refetches the other app's history. |
| Unit/RTL | `src/pages/__tests__/LandingPage.test.jsx` | the lazy-mount contract specifically: `AppDownloadsSection` is absent from the DOM/accessibility tree and `getAppReleases()` is never called until the `IntersectionObserver` reports the placeholder is intersecting, at which point both the section and the fetch appear. |
| RTL | `src/__tests__/App.test.jsx` | `/admin/releases` is reachable for a super-admin and renders `AppReleasesPage`; a manager hitting the same path gets `NotFoundPage`, not the page. |
| RTL | `src/layout/__tests__/AppShell.test.jsx`, `src/layout/__tests__/Topbar.test.jsx` | the "App releases" nav entry is present for super-admin; the `/admin/releases` breadcrumb resolves to "App Releases". |

See [`ADDING_A_TEST.md`](../guides/ADDING_A_TEST.md) for how to add one, and the
[`TESTING_GUIDE.md`](../TESTING_GUIDE.md) traceability row that must exist.

## 8. Change protocol

Any change to this module must:
1. Run this module's tests green as a baseline.
2. Implement **screen → hook (TanStack Query) → `api.js`** — never a raw `fetch` from a page.
3. If the backend contract in §4 changes, update this table in the same change (and confirm with
   whichever repo owns `backend` — this doc was written against a contract delivered in parallel,
   not verified against a live running backend).
4. Add/adjust tests for every changed behaviour (a change with no test is not done).
5. Re-run green (`lint`, `test`).
6. Update **this doc** + the [`TESTING_GUIDE.md`](../TESTING_GUIDE.md) row, and append a
   [`CHANGES.md`](../CHANGES.md) entry before pushing.
