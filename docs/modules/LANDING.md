# LANDING — TrackMe Admin Portal

**Status:** `SHIPPED` — the public "/" marketing page, plus the `/admin/*` reprefix of every
super-admin route it pushed the real dashboards behind. Restructured 2026-10-02 into one
component per section (was a single file) so each section can be restyled independently —
content/behaviour unchanged by that split; see §2.

---

## 1. Purpose

The public-facing one-pager at `/`: what TrackMe is (live tracking, route catalogue, QR
attendance, private routes), who it's for (use-case cards, plus Manager Portal vs Super Admin),
driver/rider app downloads, and a "Sign In" CTA. Before this, an unauthenticated visitor hitting
`/` was redirected straight to `/login` with no explanation of the product. The hero's background
video/poster are a fixed dark design independent of the app's light/dark toggle — there's no
theme switch in reach on a page a visitor sees before signing in.

## 2. Key files (one job each)

`LandingPage.jsx` is a thin composition root; each section is its own file under
`src/components/landing/` so one section can be restyled without touching the others.

| File | Responsibility |
|---|---|
| `src/pages/LandingPage.jsx` | Composition root: renders Hero → Overview → AppDownloads (lazy-mounted) → RoleSplit → ClosingCta in order, inside the `.landing-dark` wrapper. Owns the `React.lazy()` + `Suspense` + `use-in-view` wiring for `AppDownloadsSection` only. |
| `src/components/landing/HeroSection.jsx` | Hero: background video/poster, nav, headline, CTA. Owns the autoplay-fix `useEffect`/`videoRef` logic and the `usePrefersReducedMotion` poster fallback. Its "See what's inside" anchor points at `#overview`. |
| `src/components/landing/OverviewSection.jsx` | The main "what TrackMe is" section, wrapper `id="overview"` (was `id="features"` on the inner grid div before the split — the hero's anchor was updated to match). Two subsections: the original 6-card `FEATURES` bento grid ("What TrackMe gives you"), and a "Who it's for" use-case row directly below it (university shuttle fleets, corporate commuter shuttles, school transport, city/public transit operators — one sentence each, same `FeatureCard` component). |
| `src/components/landing/AppDownloadsSection.jsx` | Driver/Rider app download cards (Android `<a download>`, iOS "Open in TestFlight"). This section's data contract, hosting model, and lazy-mount gotcha are owned by [`APP_RELEASES.md`](APP_RELEASES.md) — read that doc, not this one, for anything behavioural about it. |
| `src/components/landing/RoleSplitSection.jsx` | Manager Portal vs Super Admin split panel — unchanged content from the original single-file version. |
| `src/components/landing/ClosingCtaSection.jsx` | Closing CTA footer — unchanged content from the original single-file version. |
| `src/components/landing/shared.jsx` | `FeatureCard` and `SignInLink` — small presentational components used by more than one section, kept here once instead of duplicated per-file. |
| `src/hooks/use-prefers-reduced-motion.js` | `matchMedia`-backed hook; swaps the hero `<video>` for the static poster `<img>` when the visitor has asked for reduced motion. |
| `src/hooks/use-in-view.js` | `IntersectionObserver`-backed `[ref, isInView]` hook, generic (not landing-specific) but introduced for `AppDownloadsSection`'s lazy-mount — see [`APP_RELEASES.md`](APP_RELEASES.md) §6 for the one gotcha that trips up manual testing. |
| `public/90408-626004752.mp4` | Hero background video (muted/looped), sourced from Pixabay. |
| `public/landing-hero-poster.jpg` | Poster frame for the `<video>` and the reduced-motion fallback image — extracted from the video itself via ffmpeg. |
| `src/index.css` (`.landing-dark` / `.landing-light`) | `--lp-*` CSS variables restating the Atlas light/dark hex values under their own names, so the page's fixed dark hero / light body sections are immune to an ancestor `.dark` class left on `<html>` from a prior admin session. Every section file above uses this same `--lp-*` pattern — keep using it for anything new here, never the theme-toggle-bound `bg-surface` tokens. |
| `src/App.jsx` (`RootRoute`) | Top-level `/` route: authenticated super-admin/manager → redirected to their dashboard; everyone else → `LandingPage`. |

> **App releases cross-reference.** `AppDownloadsSection` and the super-admin page that feeds it
> (`/admin/releases`) are documented as their own module — [`APP_RELEASES.md`](APP_RELEASES.md) —
> because they carry a real API contract and a hosting-model decision that doesn't belong in a
> "this page is static" doc. This file only owns where that section sits in the page composition
> and its lazy-mount wiring.

## 3. Data flow

Static for every section except `AppDownloadsSection`, which has its own API contract — see
[`APP_RELEASES.md`](APP_RELEASES.md) §3–4. Every "Sign In" control everywhere else is a plain
`react-router-dom` `<Link to="/login">`.

## 4. Contracts (API / socket / storage)

None at this file's level. `AppDownloadsSection`'s contract (`GET /api/app-releases`) lives in
[`APP_RELEASES.md`](APP_RELEASES.md) §4.

## 5. Not visible in the frontend

- The `/admin/*` reprefix shipped alongside this page (not a separate change): every super-admin
  route that used to be flat (`/dashboard`, `/managers`, `/operations`, `/routes`, `/settings`,
  `/enrollment-form`, dev-only `/developer`) now lives under `/admin/*`, mirroring `/manager/*`.
  `AppShell.jsx`'s `SUPER_ADMIN_NAV` and `Topbar.jsx`'s `ROUTE_LABELS`/`rootHref` moved with it —
  see those files' module docs (`DASHBOARD.md`, `SETTINGS.md`) for their own route mentions. The
  2026-10-02 split added one more entry to both: `/admin/releases` → "App releases" /
  "App Releases" (see [`APP_RELEASES.md`](APP_RELEASES.md)).
- `prefers-reduced-motion` handling is hero-specific. `index.css`'s existing global
  `@media (prefers-reduced-motion: reduce)` rule only zeroes CSS animation/transition durations;
  it has no effect on an autoplaying `<video>`, which is why `usePrefersReducedMotion` exists.

## 6. Known gotchas / regressions

- The hero `<video>` explicitly calls `.play()` via a ref in a `useEffect`, instead of relying on
  the `autoPlay` attribute alone. React sets the `muted` prop as a DOM property during commit,
  which can land just after the browser's own autoplay-gating check runs — the video silently
  never starts because at that instant it looked unmuted (facebook/react#10389). Confirmed this
  actually happens in a real browser (autoplay silently failed before this fix, with no console
  error) — don't revert to attribute-only `autoPlay` without re-testing in a non-headless browser.
- The hero video/poster paths (`/90408-626004752.mp4`, `/landing-hero-poster.jpg`) are hardcoded
  string literals at the top of `HeroSection.jsx` (moved here from `LandingPage.jsx` in the
  2026-10-02 split), not config — replacing the hero asset means swapping the file in `public/`
  and updating those two constants together.
- None of the section files reuse the shared `Button`/`Card` primitives (`src/components/ui/`)
  for their interactive elements: those are hard-wired to the global semantic tokens
  (`bg-primary`, etc.) that follow the app's light/dark toggle, which this page intentionally
  ignores. Their controls are hand-styled with the `--lp-*` variables instead — `shared.jsx`'s
  `SignInLink`/`FeatureCard` included.
- `AppDownloadsSection`'s lazy-mount means it is genuinely absent from the DOM until scrolled
  near — see [`APP_RELEASES.md`](APP_RELEASES.md) §6 before assuming a manual check against
  `window.scrollTo` will trigger it.

## 7. Tests covering this module

| Layer | File | What it locks |
|---|---|---|
| Unit/RTL | `src/pages/__tests__/LandingPage.test.jsx` | the composed page: hero headline + feature headings + "who it's for" cards render; every "Sign In" CTA links to `/login`; the hero video has the right `src`/`poster`/`muted`/`loop`/`playsInline`/`autoplay`; `prefers-reduced-motion: reduce` swaps it for the static poster `<img>` instead; the hero's anchor link points at `#overview`; `AppDownloadsSection` does not mount (or fetch) until `use-in-view` reports in-view. |
| Unit/RTL | `src/components/landing/__tests__/AppDownloadsSection.test.jsx` | see [`APP_RELEASES.md`](APP_RELEASES.md) §7. |
| Unit/RTL | `src/pages/releases/__tests__/AppReleasesPage.test.jsx` | see [`APP_RELEASES.md`](APP_RELEASES.md) §7. |
| RTL | `src/__tests__/App.test.jsx` | an unauthenticated visitor at `/` sees the landing page, not a `/login` redirect; an authenticated super-admin/manager at `/` is redirected to their own dashboard; the old flat super-admin paths (e.g. `/dashboard`) no longer resolve post-reprefix; `/admin/releases` resolves for a super-admin and 404s for a manager. |
| RTL | `src/layout/__tests__/AppShell.test.jsx`, `src/layout/__tests__/Topbar.test.jsx` | nav links and breadcrumbs resolve under the new `/admin/*` paths, including the new "App releases" entry. |

See [`ADDING_A_TEST.md`](../guides/ADDING_A_TEST.md) for how to add one, and the
[`TESTING_GUIDE.md`](../TESTING_GUIDE.md) traceability row that must exist.

## 8. Change protocol

Any change to this module must:
1. Run this module's tests green as a baseline.
2. Most sections are static — no screen → hook → api → client chain to preserve, but any new
   interactive element must still go through `react-router-dom`, not a raw `<a href>` or
   `window.location` (except the deliberate plain `<a>` download/TestFlight links in
   `AppDownloadsSection`, which are not in-app navigation). If the change touches
   `AppDownloadsSection` or `AppReleasesPage`, follow [`APP_RELEASES.md`](APP_RELEASES.md) §8
   instead — this file's protocol is for the other four sections.
3. Keep each section in its own file under `src/components/landing/` — don't fold two sections
   back into one file, since the whole point of the split was independent restyling.
4. Add/adjust tests for every changed behaviour (a change with no test is not done).
5. Re-run green (`lint`, `test`).
6. Update **this doc** + the [`TESTING_GUIDE.md`](../TESTING_GUIDE.md) row, and append a
   [`CHANGES.md`](../CHANGES.md) entry before pushing.
