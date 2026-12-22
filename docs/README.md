# Web Admin Docs Index

The documentation map for web-admin. [`../CLAUDE.md`](../CLAUDE.md) routes you here.
**Modules** = "how does page/feature X work". **Guides** = "how do I do task Y".

> New module docs start from [`guides/_MODULE_TEMPLATE.md`](guides/_MODULE_TEMPLATE.md).
> Every module doc must state **which role** (manager / super-admin) the feature serves.

## Modules (per page/feature)
- **[modules/ACCOUNTS.md](modules/ACCOUNTS.md)** — manager accounts (super-admin) and the manager's
  driver directory.
- **[modules/APP_RELEASES.md](modules/APP_RELEASES.md)** — super-admin registry of driver/rider
  app builds at `/releases`, and the public `GET /api/app-releases/latest` endpoint the landing
  page reads for live download links.
- **[modules/AUTH.md](modules/AUTH.md)** — login, forgot-password, account activation, session and
  role gate.
- **[modules/BUSES.md](modules/BUSES.md)** — the manager's Vehicles page, including shuttle services
  (vehicle + driver assignment, enrollment key).
- **[modules/CUSTOM_ROUTES.md](modules/CUSTOM_ROUTES.md)** — driver-recorded routes a manager
  reviews and confirms.
- **[modules/DASHBOARD.md](modules/DASHBOARD.md)** — super-admin and manager dashboards.
- **[modules/DEVELOPER_MODE.md](modules/DEVELOPER_MODE.md)** — sandbox toggle, test catalog, local
  runner. Super-admin only, dev-only build.
- **[modules/ENROLLMENT_REQUESTS.md](modules/ENROLLMENT_REQUESTS.md)** — manager's approval queue
  for passenger enrollment requests, incl. managed-rider-profile account surfacing.
- **[modules/LANDING.md](modules/LANDING.md)** — the public landing page at `/`: hero, scroll story,
  rider/driver section, and the three open items before launch.
- **[modules/NOTIFICATIONS.md](modules/NOTIFICATIONS.md)** — the manager's Topbar bell: riders leaving or
  coming back because of an account deletion, live over Socket.IO.
- **[modules/OPERATIONS.md](modules/OPERATIONS.md)** — super-admin fleet overview, vehicle-request
  approvals, audit log.
- **[modules/SETTINGS.md](modules/SETTINGS.md)** — own-profile settings for both roles, manager QR
  boarding switch.
- **[modules/TRACKING.md](modules/TRACKING.md)** — manager fleet snapshot, selected-vehicle live
  socket stream, map states and authorization.

[ROUTES](modules/ROUTES.md) is still a **stub** — it names its source files and must be filled in by
the next change touching it.

## Guides
- **[guides/ADDING_A_FEATURE.md](guides/ADDING_A_FEATURE.md)** — page → hook → `api.js`, plus role scoping.
- **[guides/ADDING_A_TEST.md](guides/ADDING_A_TEST.md)** — Vitest + Playwright recipes.
- **[guides/RELEASING.md](guides/RELEASING.md)** — build and release gates; ⚠️ the Vercel deploy steps are not yet written down.
- **[guides/WORKING_AN_ISSUE.md](guides/WORKING_AN_ISSUE.md)** — issue → regression tests → PR →
  merge, for agents and manual sessions alike.
- **[guides/_MODULE_TEMPLATE.md](guides/_MODULE_TEMPLATE.md)** — copy to start a module doc.

## Design
- **[DESIGN_TOKENS.md](DESIGN_TOKENS.md)** — the token set.
- **[redesign/README.md](redesign/README.md)** — the "Atlas" redesign: plan, design language,
  component inventory, page specs, verification checklist, progress.

## Testing
- **[TESTING_GUIDE.md](TESTING_GUIDE.md)** — traceability table.
- **[QA_UPDATE_TRIGGERS.md](QA_UPDATE_TRIGGERS.md)** — when to update tests + docs.
- **[TEST_PLAN_E2E.md](TEST_PLAN_E2E.md)** — the Playwright specs.
- **[TEST_PLAN_INTEGRATION.md](TEST_PLAN_INTEGRATION.md)** — pointer to the backend-owned integration plan.
- **[testing/README.md](testing/README.md)** — the (unimplemented) stress-testing plan.

## Status & log
- **[CHANGES.md](CHANGES.md)** — session log (write before every push).
- **[../CHANGELOG.md](../CHANGELOG.md)** — release notes.
- **Enforcement:** [`../scripts/check-docs.mjs`](../scripts/check-docs.mjs) + `.githooks/pre-push`.
  Enable with `git config core.hooksPath .githooks`.
