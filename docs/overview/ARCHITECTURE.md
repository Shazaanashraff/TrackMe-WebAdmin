# Architecture — web-admin

How the admin portal fits together: the stack, the folders, the layers and the routing. The data
layer (HTTP, caching, errors, sockets, offline) has its own page:
[`DATA_LAYER.md`](DATA_LAYER.md). Per-feature detail is in [`../modules/`](../README.md#modules).

## What it is

One React single-page app with three audiences:

- **Super-admins** (`role: 'super-admin'`): managers, operations, the route catalogue, app
  releases, the enrollment form, settings, and Developer Mode in a dev build.
- **Managers** (`role: 'admin'`): their own vehicles and shuttle services, custom routes, live
  tracking, drivers, enrollment requests, settings.
- **The public:** the landing page at `/`, sign-in and forgot-password.

It talks to one backend, the Track Me API
([TrackMe-backend](https://github.com/Shazaanashraff/TrackMe-backend)), over REST and Socket.IO.
It shares no code with the passenger or driver apps.

## Stack

| Area | Choice |
|---|---|
| Build | Vite, React 18, JavaScript (JSX), `@/` alias to `src/` (`vite.config.js`, `jsconfig.json`) |
| Routing | React Router: a data router in `src/main.jsx` with one splat route, and `App.jsx`'s own `<Routes>` trees under it |
| Server state | TanStack Query, persisted to `localStorage` (see [`DATA_LAYER.md`](DATA_LAYER.md)) |
| UI | Radix primitives + Tailwind v3 ("Atlas", shadcn-style) for the portal; MUI only for the auth pages and the theme bridge |
| Tables / charts | `@tanstack/react-table` via the shared `DataTable`; Recharts via `components/ui/chart.jsx` |
| Maps | Google Maps (`@vis.gl/react-google-maps`) for live tracking with a Leaflet / OpenStreetMap fallback; Leaflet for route previews |
| Realtime | `socket.io-client` (live tracking, manager notifications) |
| Toasts | `sonner` |
| Landing page motion | GSAP + ScrollTrigger + Lenis, in a lazy chunk with a size budget |
| Tests | Vitest + Testing Library (unit), Playwright (e2e); see [`../testing/README.md`](../testing/README.md) |
| Hosting | Static build on Vercel (`vercel.json` rewrites every path to `index.html`); see [`../processes/RELEASING.md`](../processes/RELEASING.md) |

## Folder map

```
src/
  main.jsx          Mounts the query persister, ColorModeProvider and the data router.
  App.jsx           Session hydration, login, logout, and the routes: public pages, then one
                    role-branched <Routes> tree per role inside ProtectedShell.
  api.js            adminApi — the single HTTP layer. Every request goes through request().
  pages/            One file per route. landing/ is the public page at `/`; releases/ is the
                    super-admin Releases page. VehicleAssignment.jsx is the shuttle-service
                    dialog both Vehicles and Drivers open.
  hooks/            TanStack Query hooks per domain (use-managers, use-vehicles, use-shuttles,
                    use-tracking, …) plus UI hooks (use-online-status, use-refresh, use-is-mobile,
                    use-count-up, use-chart-ready, use-typography-scope, use-media-query).
  components/
    ui/             Radix + Tailwind primitives (button, dialog, select, table, …).
    shared/         The composed kit: DataTable, AsyncSection, PageHeader, SummaryCard,
                    ConfirmDialog, FormDialog, empty/error/offline states, OrganizationPicker, …
    auth/           MUI auth card and the decorative Sri Lanka route map.
    manager/        notification bell, payments preview.
    tracking/       LeafletFleetMap (the OpenStreetMap fallback for live tracking).
    CustomRoutePreviewModal.jsx   Review-and-confirm dialog for driver-recorded routes.
  layout/           AppShell (sidebar + nav badges), Topbar, ErrorBoundary, OfflineBanner,
                    SandboxBanner, AppLoading.
  lib/              Pure helpers and adapters: authSession, queryClient, queryKeys, apiMode,
                    tracking-socket, notification-socket, polyline, map-tokens, googleMaps,
                    marker-glide, vehicle-icon, journey, labels, number-plate, phone-number,
                    organization-choice, serviceTypes, devkit, utils.
  theme.js          MUI theme (buildTheme) for the auth pages.
  theme/            ColorMode.jsx: one light/dark switch for MUI and the Tailwind `dark` class.
  test/setup.js     Vitest setup.
e2e/                Playwright specs and helpers.
scripts/            check-docs.mjs (pre-push docs check), check-landing-budget.mjs.
docs/               This documentation; the map is docs/README.md.
todos/              A separate routine system with its own rules (todos/CLAUDE.md).
```

## Layers

```
page (src/pages)  →  hook (src/hooks, TanStack Query, qk.*)  →  adminApi (src/api.js)  →  backend
      ↑                                                                    ↑
 components/ui + components/shared                         lib/authSession (tokens), lib/apiMode (base URL)
```

- **Pages** compose the kit and handle the four states (loading, empty, error, populated). They
  hold no fetch logic.
- **Hooks** own the query key, cache policy, polling and invalidation for one domain.
- **`src/api.js`** is the only place that calls `fetch` for the Track Me API. Deliberate
  exceptions: `src/lib/devkit.js` and the `/health` check on the dev-only Developer page (see
  [`../modules/DEVELOPER_MODE.md`](../modules/DEVELOPER_MODE.md)), and the public landing page's
  unauthenticated download-links call (`src/pages/landing/useAppDownloadLinks.js`).
- **`src/lib`** holds pure helpers and the two socket adapters.

## Routing and roles

- `/` is `LandingGate`: the landing page for a visitor, the right dashboard for a signed-in
  manager or super-admin.
- `/login` and `/forgot-password/*` are public.
- Everything else renders `ProtectedShell`, which picks one of two `<Routes>` trees by
  `auth.user.role`, inside `AppShell`. Any other role, or no session, goes to `/login`.
- `/styleguide` and `/developer` exist only in a dev build (`import.meta.env.DEV`).
- **The UI gate is convenience, not security.** Every backend endpoint checks the role again, and
  every manager endpoint scopes to the caller's own resources. See
  [`../modules/AUTH.md`](../modules/AUTH.md) and [`../modules/APP_SHELL.md`](../modules/APP_SHELL.md).

## Cross-cutting rules

- All HTTP through `src/api.js`; never pass a token by hand.
- No fabricated data: a missing value shows an honest empty or zero state.
- New UI follows [`../design/DESIGN_LANGUAGE.md`](../design/DESIGN_LANGUAGE.md); no raw hex in
  components.
- Every manager page works at a 375px-wide screen (`e2e/responsive-manager.spec.ts`) and every
  control is at least 44px on touch (`e2e/touch-targets.spec.ts`).
- Mutating controls are disabled while offline ("Unavailable offline").
- The landing page's JavaScript stays under its gzipped budget
  (`npm run build && npm run check:landing-budget`).
