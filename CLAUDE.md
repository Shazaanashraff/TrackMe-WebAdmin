# web-admin — Pingo Admin Portal

React 18 + Vite portal for **managers** and **super-admins**: fleet, drivers, routes, live
tracking, and operations.

**This file is a router, not a manual.** It gives you the shape of the app and points you at the
one doc you need. Deep detail lives in [`docs/`](docs/README.md) — do not duplicate it here.

---

## Session start

1. Check claude-mem for prior context (`/mem-search <topic>`) before re-reading files.
2. Open [`docs/README.md`](docs/README.md) — the documentation map.
3. Doing feature / test / release work? Go straight to the matching guide:
   - **Adding a feature** → [`docs/guides/ADDING_A_FEATURE.md`](docs/guides/ADDING_A_FEATURE.md)
   - **Adding a test** → [`docs/guides/ADDING_A_TEST.md`](docs/guides/ADDING_A_TEST.md)
   - **Cutting a release** → [`docs/guides/RELEASING.md`](docs/guides/RELEASING.md)
   - **Working a GitHub issue** (agent routine/schedule or manual "finish up #N") →
     [`docs/guides/WORKING_AN_ISSUE.md`](docs/guides/WORKING_AN_ISSUE.md)
4. Before you push, append an entry to [`docs/CHANGES.md`](docs/CHANGES.md).

**One-time setup per clone:**
```bash
git config core.hooksPath .githooks
```

> **Two roles, one app.** Nearly every page is either manager-scoped or super-admin-scoped. A
> manager must only ever see their **own** resources — the backend enforces this, and the UI must
> not imply otherwise. When in doubt read
> [`backend/docs/modules/PRIVATE_ROUTES.md`](../backend/docs/modules/PRIVATE_ROUTES.md) §6.

---

## Where to look (the map)

| I need to… | Read |
|---|---|
| Login / forgot-password / session + role gate | [`docs/modules/AUTH.md`](docs/modules/AUTH.md) |
| Dashboards (super-admin + manager) | [`docs/modules/DASHBOARD.md`](docs/modules/DASHBOARD.md) |
| Manager accounts (super-admin) / the Drivers directory (manager) | [`docs/modules/ACCOUNTS.md`](docs/modules/ACCOUNTS.md) |
| Passenger enrollment approval queue | [`docs/modules/ENROLLMENT_REQUESTS.md`](docs/modules/ENROLLMENT_REQUESTS.md) |
| Vehicles, shuttle services (assignment, enrollment key) | [`docs/modules/BUSES.md`](docs/modules/BUSES.md) |
| Custom routes (driver-recorded: review + confirm) | [`docs/modules/CUSTOM_ROUTES.md`](docs/modules/CUSTOM_ROUTES.md) |
| Routes catalogue | [`docs/modules/ROUTES.md`](docs/modules/ROUTES.md) |
| Live tracking map | [`docs/modules/TRACKING.md`](docs/modules/TRACKING.md) |
| Public landing page (`/`) | [`docs/modules/LANDING.md`](docs/modules/LANDING.md) |
| Operations page | [`docs/modules/OPERATIONS.md`](docs/modules/OPERATIONS.md) |
| Settings | [`docs/modules/SETTINGS.md`](docs/modules/SETTINGS.md) |
| Manager notification bell | [`docs/modules/NOTIFICATIONS.md`](docs/modules/NOTIFICATIONS.md) |
| App releases (`/releases`) + landing download links | [`docs/modules/APP_RELEASES.md`](docs/modules/APP_RELEASES.md) |
| Developer Mode (`/developer`, dev build) | [`docs/modules/DEVELOPER_MODE.md`](docs/modules/DEVELOPER_MODE.md) |
| Design tokens / styleguide / the "Atlas" redesign | [`docs/DESIGN_TOKENS.md`](docs/DESIGN_TOKENS.md) · [`docs/redesign/`](docs/redesign/README.md) |
| Tests: what is covered, how to add one | [`docs/TESTING_GUIDE.md`](docs/TESTING_GUIDE.md) · [`docs/guides/ADDING_A_TEST.md`](docs/guides/ADDING_A_TEST.md) |

---

## Architecture at a glance

```
src/
  api.js            The single HTTP layer (adminApi). Every request goes through it.
  App.jsx           Routes: public pages, then one role-branched <Routes> tree per role.
  pages/            One file per route, plus landing/ (the public page at `/`) and releases/:
                    super-admin  Dashboard, Managers, Operations, Routes, releases/AppReleases,
                                 Settings, EnrollmentForm, Developer (dev build only)
                    manager      ManagerDashboard, ManagerVehicles, ManagerCustomRoutes,
                                 ManagerTracking, ManagerAccounts (Drivers), ManagerRequests,
                                 ManagerSettings; VehicleAssignment is the shuttle-service dialog
                                 both Vehicles and Drivers open from ?service= / ?vehicle= / ?driver=
                    public       Login, ForgotPassword{Request,Verify,Reset}, ActivateAccount,
                                 NotFound, StyleGuide (dev build only)
  hooks/            TanStack Query hooks: use-dashboard, use-managers, use-operations,
                    use-system-routes, use-vehicles, use-drivers, use-shuttles,
                    use-custom-routes, use-enrollment-requests, use-enrollment-schema,
                    use-tracking, use-manager-notifications, use-app-releases, use-profile,
                    use-route-qr; plus UI hooks (use-online-status, use-refresh, use-is-mobile, …)
  components/       ui/ (Radix + Tailwind primitives), shared/ (DataTable, dialogs, states),
                    auth/ (MUI auth card + map), manager/ (notification bell, payments preview),
                    CustomRoutePreviewModal
  layout/           AppShell + nav, Topbar, ErrorBoundary, Offline/Sandbox banners
  lib/              authSession, queryClient, queryKeys, apiMode, tracking-socket,
                    notification-socket, polyline, map-tokens, googleMaps, devkit, …
  theme.js          MUI theme (buildTheme)
  theme/            ColorMode.jsx: light/dark provider for MUI and the Tailwind `dark` class
```

**Stack:** Vite · React 18 · React Router · TanStack Query (+ Table) · **Radix + Tailwind**
(shadcn-style) alongside **MUI** — both are present; new UI follows the Radix/Tailwind "Atlas"
direction in [`docs/redesign/`](docs/redesign/README.md). Realtime via `socket.io-client`.
Tests: **Vitest** (unit) + **Playwright** (E2E).

---

## The non-negotiables

- **All HTTP goes through `src/api.js`.** Never call `fetch`/`axios` from a page or hook directly —
  it bypasses auth refresh and redirect handling. The one deliberate exception is
  `src/lib/devkit.js` (Developer page only), which talks to the local, unauthenticated devkit
  runner, not the TrackMe API — see
  [`docs/modules/DEVELOPER_MODE.md`](docs/modules/DEVELOPER_MODE.md).
- **Keep auth refresh + redirect behaviour consistent** (`lib/authSession.js`).
- **Manager scoping is not cosmetic.** Never render another manager's resources, and never rely on
  hiding a control as the access rule — the backend is the gate.
- **No untested code.** Behaviour changes ship with Vitest coverage and a
  [`docs/TESTING_GUIDE.md`](docs/TESTING_GUIDE.md) row.
- **No undocumented module.** Update the [`docs/modules/`](docs/modules/) doc, from
  [`docs/guides/_MODULE_TEMPLATE.md`](docs/guides/_MODULE_TEMPLATE.md).
- **Schema and CRUD changes must work in sandbox.** If a change here depends on a new
  backend model/field/endpoint, `backend/scripts/seed-sandbox.js` needs the matching fixture in
  the same change — see [`backend/docs/modules/SANDBOX.md`](../backend/docs/modules/SANDBOX.md).
- **Log the session.** Append to [`docs/CHANGES.md`](docs/CHANGES.md) before every push.

---

## Running

```bash
npm run dev        # vite
npm run build
npm test           # vitest run
npm run test:e2e   # playwright
npm run lint
```

Developer Mode (dev-only `/developer` page, super-admin): from the repo root,
`npm run devkit:catalog` regenerates the test catalog and `npm run devkit` starts the local
runner on 127.0.0.1:5099. The sandbox toggle also needs `backend`'s `npm run dev:sandbox`
running. See [`docs/modules/DEVELOPER_MODE.md`](docs/modules/DEVELOPER_MODE.md).
