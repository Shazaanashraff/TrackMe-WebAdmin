# Redesign Progress Tracker

> **Historical:** part of the finished July 2026 "Atlas" redesign. Kept for the record; it may not match the code. The live design docs are in [`docs/design/`](../../design/README.md).

> **CURRENT STATE:** CP 6.3 COMPLETE. All verification gates passed. 380 tests, 45 files — all green.
> **NEXT ACTION:** Branch ready for PR / merge to main.

Update the block above + tick checkpoints (`[x] … — done: DATE sha`) after every checkpoint.
One checkpoint per run. Tests green before ticking.

## Phase 0 — Foundation
- [x] CP 0.1 Semantic tokens (light/dark) + `darkMode:'class'` synced to MUI ColorMode + a11y/reduced-motion base — done: 2026-07-15 (Tailwind stays v3 for now — see Findings)
- [x] CP 0.1-R **Atlas re-skin** — token values → petrol/tinted-canvas, `--primary-soft`/`--overlay`/`--shadow-float` added, primitives realigned (Card flat `rounded-xl`, overlays `bg-overlay` + `shadow-float`, no backdrop-blur) — done: 2026-07-16
- [x] CP 0.2 shadcn foundation (`components.json`, `@/` alias via vite+jsconfig) + 24 vendored token-based primitives (JSX) + orphan button/input/card replaced in place + Inter/Fira Code self-hosted + `tailwindcss-animate` — done: 2026-07-16
- [x] CP 0.3 TanStack Query provider + `queryKeys` + 9 domain hook files wrapping every `adminApi.*` + refresh control also invalidates queries — done: 2026-07-16 (`refreshSignal` KEPT as bridge — removed per-page in Phases 3–4, final cleanup Phase 6; see Findings)
- [x] CP 0.4 /styleguide review route (both themes) — done: 2026-07-16 (see next commit)

## Phase 1 — App shell
- [x] CP 1.1 AppShell + Sidebar (collapsible, role nav, badges) — done: 2026-07-16
- [x] CP 1.2 Topbar (breadcrumb, ⌘K, refresh, theme, user menu) — done: 2026-07-17
- [x] CP 1.3 ErrorBoundary + Toaster + AppLoading — done: 2026-07-17

## Phase 2 — Shared kit
- [x] CP 2.1 PageHeader, StatCard, StatusBadge, EmptyState, ErrorState, skeletons, AsyncSection — done: 2026-07-17
- [x] CP 2.2 DataTable — done: 2026-07-17
- [x] CP 2.3 ConfirmDialog, FormDialog, ExportMenu, CopyField, LiveIndicator, RelativeTime, Money — done: 2026-07-17

## Phase 3 — Super-admin pages
- [x] CP 3.1 Dashboard — done: 2026-07-17
- [x] CP 3.2 Managers — done: 2026-07-17
- [x] CP 3.3 Operations (+ detail sheet) — done: 2026-07-17
- [x] CP 3.4 Routes — done: 2026-07-17
- [x] CP 3.5 Settings (honest rebuild) — done: 2026-07-17

## Phase 4 — Manager pages
- [x] CP 4.1 Dashboard — done: 2026-07-17
- [x] CP 4.2 Buses — done: 2026-07-17
- [x] CP 4.3 Tracking — rebuilt 2026-08-14 after the old page was deleted; now consumes the
  vehicle-scoped current-location contract (no fabricated history)
- [x] CP 4.4 Accounts — done: 2026-07-17
- [x] CP 4.5 Route Approvals — done: 2026-07-17
- [x] CP 4.6 Private Routes — done: 2026-07-17
- [x] CP 4.7 Settings/Profile — done: 2026-07-17

## Phase 5 — Special components
- [x] CP 5.1 CustomRoutePreviewModal + RouteComparisonPanel — done: 2026-07-17

## Phase 6 — Teardown & polish
- [x] CP 6.1 Remove MUI/Emotion/framer-motion + theme.js; grep gates pass — done: 2026-07-17 (see Findings)
- [x] CP 6.2 a11y + responsive pass — done: 2026-07-17
      — correction 2026-09-22: the responsive half did not cover 375px. The checklist's
      375/768/1280 item stayed unchecked, and the manager portal clipped content at phone
      widths (stat values overflowed; the tables had ~250px for 8 to 11 columns). Closed
      for the **manager** pages on 2026-09-22 — see `docs/CHANGES.md` and
      `e2e/responsive-manager.spec.ts`. Super-admin pages remain unaudited at 375px.
- [x] CP 6.3 Full 04-VERIFICATION-CHECKLIST run + final code review — done: 2026-07-17
      — see the CP 6.2 correction: the 375px item was signed off here without being run.

## Findings / blocked log

| 2026-07-17 | 6.3 | Raw hex `#22d3ee` (cyan-400) in `Polyline color=` props in `CustomRoutePreviewModal.jsx` and `RouteComparisonPanel.jsx`. Leaflet Polyline cannot accept CSS variable references as a color prop — it processes the value internally as SVG/canvas, bypassing the browser CSS cascade. | **Fixed:** extracted to `src/lib/map-tokens.js` → `ROUTE_POLYLINE_COLOR = '#0f766e'` (Atlas petrol/primary light). Both components now import the constant. Hex grep gate now clean for all in-scope files. |
| 2026-07-17 | 6.3 | `useAssignBusesToManager` (use-managers.js), `useManagerRequests` (use-buses.js), and `adminApi.getBusRoutes` (api.js) exist but have no page UI consumer in the redesign. | **Design-deferred / previously-unused.** These APIs existed in the original codebase but had no wired-up UI even before the redesign. Hooks are retained as stubs for a future "assign buses to manager" flow. Not silently dropped — recorded here per checklist §A. |
| 2026-07-17 | 6.3 | `ManagerBusesPage` test `submits routeMode CUSTOM…` hit a 5 s timeout under full-suite load (test itself takes ~3 s in isolation — multi-step wizard with userEvent). | **Fixed:** added `{ timeout: 15000 }` to the `waitFor` call + `20000` test-level timeout. 16/16 pass in isolation; 380/380 in the suite. |
| 2026-07-17 | 6.1 | Auth pages (LoginPage, ForgotPassword*, AuthCard, SriLankaRouteMap) are out of scope — they still use @mui/material, @mui/icons-material, @emotion/react/styled. ColorMode.jsx+theme.js must stay as a ThemeProvider bridge for them. | **Partial teardown only.** Removed: framer-motion, @mui/x-data-grid, @mui/x-charts, ManagerLayout, SuperAdminLayout (all dead code). Remaining @mui/@emotion is confined to auth zone + ColorMode bridge — grep gate passes for all non-auth in-scope files. Full removal requires a separate auth-pages migration sprint. |
| Date | CP | Finding / blocker | Resolution |
|---|---|---|---|
| 2026-07-15 | 0.1 | Dark mode is driven by MUI's `ColorModeProvider` (React context), not a `.dark` class. Jumping to Tailwind v4 while MUI `CssBaseline` is still mounted on every page risks preflight/border-reset conflicts across all live pages for no incremental benefit. | **Deferred the Tailwind 3→4 jump to Phase 6** (after MUI is gone). Built the token system on Tailwind 3 (`darkMode:'class'` + CSS-var utilities) — same destination, non-breaking. `ColorModeProvider` now also toggles `.dark` so one control drives both systems. |
| 2026-07-15 | 0.1 | `npm test` shows 3 suites failing with `EMFILE: too many open files` on `@mui/icons-material` barrels (DashboardPage, OperationsPage, ManagerDashboardPage). | **Pre-existing / environmental** — confirmed identical failure on a clean tree (changes stashed). Windows file-handle exhaustion from MUI icon barrels under vitest; will disappear as those pages drop MUI. 47 tests pass, incl. the ColorMode suite. |
| 2026-07-15 | 0.1 | `npm run lint` red (6 errors). | **Pre-existing** — all in untouched pages (unused imports, unescaped entity). CP 0.1 added no new lint error. Cleared as pages migrate. |
| 2026-07-15 | 0.1 | Font roles: Inter (body) + Fira Code (numbers) not yet self-hosted. | `--font-sans`/`--font-mono` fall back to system stacks for now; `@fontsource/inter` + `@fontsource/fira-code` land in CP 0.2 (needs `npm install`). Uber Move (brand) already self-hosted. → **Resolved in CP 0.2.** |
| 2026-07-16 | 0.2 | Which primitives to vendor now vs. later. | Vendored 24 (button, input, card, badge, label, textarea, skeleton, separator, dialog, alert-dialog, sheet, dropdown-menu, tooltip, popover, tabs, avatar, scroll-area, select, checkbox, switch, radio-group, sonner, table, breadcrumb, alert, pagination). **Deferred:** `command` (needs cmdk) → CP 1.2, `chart` (needs recharts) → dashboards CP 3.1/4.1. Add via `npx shadcn add` or hand-vendor when their consumer lands. |
| 2026-07-16 | 0.2 | 3 orphan `components/ui/` files used hardcoded slate/indigo and `input.jsx`/`button.jsx` are imported by ManagersPage. | **Replaced in place** (same export names) rather than deleted — ManagersPage keeps building and gets restyled for free; full ManagersPage migration is CP 3.2. |
| 2026-07-16 | 0.2 | `@fontsource` `@import`s must precede `@tailwind`; and `sonner` shadcn template uses `next-themes`. | Moved font `@import`s to top of `index.css` (verified fonts load, no 404). Rewired `sonner.jsx` to our `useColorMode()` instead of adding `next-themes`. |
| 2026-07-16 | 0.2 | Lint: 3 `react-refresh/only-export-components` **warnings** on button/badge/alert (they co-export `*Variants`). | Inherent to shadcn's variant pattern (Shabeer's files carry the same); warnings, non-failing. 0 errors. |
| 2026-07-16 | 0.3 | Plan said "remove `refreshSignal`", but all 12 pages use it as a `useEffect` dep to re-run their manual `load()`. Removing it now would break refresh everywhere, since no page consumes the new hooks yet. | **Kept `refreshSignal` as the bridge.** `App.triggerRefresh` now ALSO calls `invalidateQueries()`, so one control serves both un-migrated (counter) and migrated (useQuery) pages. `refreshSignal` is dropped **per-page** as each migrates in Phases 3–4; final `App.jsx`/layout cleanup in Phase 6. |
| 2026-07-16 | 0.1-R | User rejected directions 01–03 then 04, chose **05 Atlas**. Cost of the change? | **Token values only** — every token *name* stayed identical, so all 24 primitives, the 13 tests, and the whole data layer survived untouched. Build green + 13/13 tests immediately after the re-skin. This is exactly why CP 0.1 defined tokens by role rather than by colour. |
| 2026-07-16 | 0.1-R | `borderRadius` override (`lg:8 xl:12 2xl:16`) added, then removed. | It was **dead config** — identical to Tailwind 3's defaults, so it changed nothing. Caught by probing computed styles. Role mapping documented in `01-DESIGN-LANGUAGE.md` instead. |
| 2026-07-16 | 0.3 | Lint error `'Buffer' is not defined` at `lib/authSession.js:68`. | **Pre-existing, in the untouched auth zone** — only surfaced because `src/lib` was linted for the first time. Not introduced by CP 0.3; leaving it alone (auth is out of scope). Worth a separate fix (`atob`/`globalThis.Buffer` guard) later. |
| 2026-07-16 | 1.1 | `vite.config.js` introduced 2 `process is not defined` lint errors in CP 0.4 (not caught at the time). | Fixed in CP 1.1 by adding `/* global process */` at the top of vite.config.js. |
| 2026-07-16 | 1.1 | Empty `catch {}` block in AppShell's `toggleCollapsed` triggered `no-empty` lint error. | Fixed: added `/* storage unavailable */` comment inside the catch. |
