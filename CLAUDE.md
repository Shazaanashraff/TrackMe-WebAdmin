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
   - **Setting up locally** → [`docs/processes/SETUP.md`](docs/processes/SETUP.md)
   - **Adding a feature** → [`docs/processes/ADDING_A_FEATURE.md`](docs/processes/ADDING_A_FEATURE.md)
   - **Adding a test** → [`docs/testing/ADDING_A_TEST.md`](docs/testing/ADDING_A_TEST.md)
     (where every suite lives and what CI runs: [`docs/testing/README.md`](docs/testing/README.md))
   - **Branches and PRs** → [`docs/processes/BRANCHING_AND_PRS.md`](docs/processes/BRANCHING_AND_PRS.md)
   - **Cutting a release** → [`docs/processes/RELEASING.md`](docs/processes/RELEASING.md)
   - **Working a GitHub issue** (agent routine/schedule or manual "finish up #N") →
     [`docs/processes/WORKING_AN_ISSUE.md`](docs/processes/WORKING_AN_ISSUE.md)
4. Before you push, update the docs your change touches (see "Every change updates its docs"
   below) and append an entry to [`docs/CHANGES.md`](docs/CHANGES.md).

**One-time setup per clone:**
```bash
git config core.hooksPath .githooks
```

> **Two roles, one app.** Nearly every page is either manager-scoped or super-admin-scoped. A
> manager must only ever see their **own** resources — the backend enforces this, and the UI must
> not imply otherwise. When in doubt read the backend's
> [`docs/modules/ADMIN.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/ADMIN.md).

---

## Where to look (the map)

| I need to… | Read |
|---|---|
| Understand the whole app: stack, folders, layers, routing | [`docs/overview/ARCHITECTURE.md`](docs/overview/ARCHITECTURE.md) |
| HTTP, refresh, errors, query cache + persistence, sockets, offline | [`docs/overview/DATA_LAYER.md`](docs/overview/DATA_LAYER.md) |
| Login / forgot-password / session + role gate | [`docs/modules/AUTH.md`](docs/modules/AUTH.md) |
| Sidebar, nav badges, Topbar, error boundary, banners, 404, light/dark | [`docs/modules/APP_SHELL.md`](docs/modules/APP_SHELL.md) |
| Dashboards (super-admin + manager) | [`docs/modules/DASHBOARD.md`](docs/modules/DASHBOARD.md) |
| Manager accounts (super-admin) / the Drivers directory (manager) | [`docs/modules/ACCOUNTS.md`](docs/modules/ACCOUNTS.md) |
| Passenger enrollment approval queue | [`docs/modules/ENROLLMENT_REQUESTS.md`](docs/modules/ENROLLMENT_REQUESTS.md) |
| Enrollment form fields per organization (super-admin) | [`docs/modules/ENROLLMENT_FORM.md`](docs/modules/ENROLLMENT_FORM.md) |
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
| Design language / tokens / styleguide | [`docs/design/README.md`](docs/design/README.md) · [`DESIGN_LANGUAGE.md`](docs/design/DESIGN_LANGUAGE.md) · [`DESIGN_TOKENS.md`](docs/design/DESIGN_TOKENS.md) |
| Tests: where they live, what CI runs, what is covered, how to add one | [`docs/testing/README.md`](docs/testing/README.md) · [`TESTING_GUIDE.md`](docs/testing/TESTING_GUIDE.md) · [`ADDING_A_TEST.md`](docs/testing/ADDING_A_TEST.md) |
| Local setup, env vars | [`docs/processes/SETUP.md`](docs/processes/SETUP.md) |
| Which doc to update for which change | [`docs/processes/DOCS_RULES.md`](docs/processes/DOCS_RULES.md) |
| Finished plans (the July 2026 redesign, the stress-test plan) | [`docs/history/`](docs/README.md#history--finished-plans-kept-for-the-record) |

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
                    public       Login, ForgotPassword{Request,Verify,Reset},
                                 NotFound, StyleGuide (dev build only)
  hooks/            TanStack Query hooks: use-dashboard, use-managers, use-operations,
                    use-system-routes, use-vehicles, use-drivers, use-shuttles,
                    use-custom-routes, use-enrollment-requests, use-enrollment-schema,
                    use-tracking, use-manager-notifications, use-app-releases, use-profile,
                    use-route-qr; plus UI hooks (use-online-status, use-refresh, use-is-mobile, …)
  components/       ui/ (Radix + Tailwind primitives), shared/ (DataTable, dialogs, states),
                    auth/ (MUI auth card + map), manager/ (notification bell, payments preview),
                    tracking/ (LeafletFleetMap fallback), CustomRoutePreviewModal
  layout/           AppShell + nav, Topbar, ErrorBoundary, Offline/Sandbox banners
  lib/              authSession, queryClient, queryKeys, apiMode, tracking-socket,
                    notification-socket, polyline, map-tokens, googleMaps, marker-glide,
                    vehicle-icon, devkit, …
  theme.js          MUI theme (buildTheme)
  theme/            ColorMode.jsx: light/dark provider for MUI and the Tailwind `dark` class
```

**Stack:** Vite · React 18 · React Router · TanStack Query (+ Table) · **Radix + Tailwind**
(shadcn-style) alongside **MUI** — both are present; new UI follows the Radix/Tailwind "Atlas"
design language in [`docs/design/DESIGN_LANGUAGE.md`](docs/design/DESIGN_LANGUAGE.md). Realtime via
`socket.io-client`. More in [`docs/overview/ARCHITECTURE.md`](docs/overview/ARCHITECTURE.md).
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
  [`docs/testing/TESTING_GUIDE.md`](docs/testing/TESTING_GUIDE.md) row. CI runs only lint and
  build, so run `npm test` (and `npm run test:e2e` when a page or flow changed) yourself.
- **Every change updates its docs**, in the same change (details:
  [`docs/processes/DOCS_RULES.md`](docs/processes/DOCS_RULES.md)):
  1. the module doc of every module it touches — a new module gets a new doc from
     [`docs/processes/templates/MODULE_TEMPLATE.md`](docs/processes/templates/MODULE_TEMPLATE.md),
     plus a line in `scripts/check-docs.mjs`'s `MODULES` map and in "Where to look" above;
  2. a [`docs/CHANGES.md`](docs/CHANGES.md) entry;
  3. a [`docs/testing/TESTING_GUIDE.md`](docs/testing/TESTING_GUIDE.md) row for new or changed tests;
  4. the [`docs/processes/`](docs/README.md#processes--how-work-gets-done) docs when a process
     changes;
  5. the map in [`docs/README.md`](docs/README.md) when a doc is added, moved or removed.
- **Schema and CRUD changes must work in sandbox.** If a change here depends on a new
  backend model/field/endpoint, the backend's `scripts/seed-sandbox.js` needs the matching fixture
  in the same change — see the backend's [`docs/modules/SANDBOX.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/SANDBOX.md).
- **Log the session.** Append to [`docs/CHANGES.md`](docs/CHANGES.md) before every push.
- **Cross-repo links are full GitHub URLs** on `main` (e.g. the backend's
  [`docs/modules/REALTIME.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/REALTIME.md)); `../backend/...` paths do not exist in this repo.

---

## Running

```bash
npm run dev        # vite
npm run build
npm test           # vitest run
npm run test:e2e   # playwright
npm run lint
npm run check:landing-budget   # after npm run build
```

Developer Mode (dev-only `/developer` page, super-admin): the sandbox toggle needs the backend's
`npm run dev:sandbox` running. The test catalog and runner (`tools/devkit`, 127.0.0.1:5099) lived
in the old combined repository and are not in this repo. See
[`docs/modules/DEVELOPER_MODE.md`](docs/modules/DEVELOPER_MODE.md).
