# Web Admin Docs

The documentation map for web-admin, the React + Vite portal for Track Me managers and
super-admins. [`../CLAUDE.md`](../CLAUDE.md) routes you here. Every doc under `docs/` is listed
below, one line each. When you add, move or remove a doc, update this map
([`processes/DOCS_RULES.md`](processes/DOCS_RULES.md)).

- **[CHANGES.md](CHANGES.md)** — the per-change session log, newest on top. Add an entry before
  every push.
- **[../CHANGELOG.md](../CHANGELOG.md)** — release notes (repo root).

## overview/ — how the app fits together
- **[overview/ARCHITECTURE.md](overview/ARCHITECTURE.md)** — what the portal is, the stack, the
  folder map, the layers, routing and roles, cross-cutting rules.
- **[overview/DATA_LAYER.md](overview/DATA_LAYER.md)** — `src/api.js`, session refresh, the error
  shape, the query cache and its persistence, the two sockets, offline behaviour.

## modules/ — one doc per feature area
Each follows [`processes/templates/MODULE_TEMPLATE.md`](processes/templates/MODULE_TEMPLATE.md)
and states which role it serves.

- **[modules/ACCOUNTS.md](modules/ACCOUNTS.md)** — manager accounts (super-admin) and the manager's
  Drivers directory, including the audited password view.
- **[modules/APP_RELEASES.md](modules/APP_RELEASES.md)** — the super-admin `/releases` registry of
  driver/rider app builds, and the public endpoint the landing page reads for download links.
- **[modules/APP_SHELL.md](modules/APP_SHELL.md)** — sidebar and role nav with badges, Topbar,
  error boundary, offline and sandbox banners, 404, light/dark mode, the dev-only styleguide.
- **[modules/AUTH.md](modules/AUTH.md)** — login, forgot-password, session storage and refresh,
  ending a session, the role gate, the data router.
- **[modules/BUSES.md](modules/BUSES.md)** — the manager's Vehicles page and shuttle services
  (vehicle + driver assignment, enrollment key).
- **[modules/CUSTOM_ROUTES.md](modules/CUSTOM_ROUTES.md)** — driver-recorded routes a manager
  reviews and confirms (Pickup / Drop).
- **[modules/DASHBOARD.md](modules/DASHBOARD.md)** — the super-admin and manager dashboards.
- **[modules/DEVELOPER_MODE.md](modules/DEVELOPER_MODE.md)** — sandbox toggle, test catalog and
  local runner. Super-admin, dev build only.
- **[modules/ENROLLMENT_FORM.md](modules/ENROLLMENT_FORM.md)** — the super-admin's per-organization
  enrollment form fields, with the unsaved-changes guard.
- **[modules/ENROLLMENT_REQUESTS.md](modules/ENROLLMENT_REQUESTS.md)** — the manager's Pending /
  Enrolled / Declined queue for passenger enrollments.
- **[modules/LANDING.md](modules/LANDING.md)** — the public landing page at `/` and the open items
  before launch.
- **[modules/NOTIFICATIONS.md](modules/NOTIFICATIONS.md)** — the manager's Topbar bell, live over
  Socket.IO.
- **[modules/OPERATIONS.md](modules/OPERATIONS.md)** — super-admin system overview, per-manager
  drill-down, vehicle-request approvals, audit log.
- **[modules/ROUTES.md](modules/ROUTES.md)** — the super-admin route catalogue by province.
- **[modules/SETTINGS.md](modules/SETTINGS.md)** — own-profile settings for both roles, the
  manager's QR boarding switch.
- **[modules/TRACKING.md](modules/TRACKING.md)** — the manager's live map: fleet snapshot,
  selected-vehicle socket stream, map states, fallback map.

## processes/ — how work gets done
- **[processes/SETUP.md](processes/SETUP.md)** — local setup, environment variables, commands.
- **[processes/ADDING_A_FEATURE.md](processes/ADDING_A_FEATURE.md)** — page → hook → `api.js`,
  role scoping, definition of done.
- **[processes/WORKING_AN_ISSUE.md](processes/WORKING_AN_ISSUE.md)** — issue → regression tests →
  PR → merge, for agents and manual sessions alike.
- **[processes/BRANCHING_AND_PRS.md](processes/BRANCHING_AND_PRS.md)** — branch names, one PR per
  change, the PR description, the checks that must pass, who merges.
- **[processes/RELEASING.md](processes/RELEASING.md)** — build and release gates; the Vercel deploy
  steps are not written down yet.
- **[processes/DOCS_RULES.md](processes/DOCS_RULES.md)** — which doc to update for which kind of
  change.
- **[processes/templates/MODULE_TEMPLATE.md](processes/templates/MODULE_TEMPLATE.md)** — copy to
  start a module doc.

## testing/ — tests and coverage
- **[testing/README.md](testing/README.md)** — every test folder, what it covers, the command to
  run it, and what CI runs (lint + build only).
- **[testing/TESTING_GUIDE.md](testing/TESTING_GUIDE.md)** — the traceability table: behaviour ↔
  test file ↔ when to update.
- **[testing/ADDING_A_TEST.md](testing/ADDING_A_TEST.md)** — which layer to write, Vitest and
  Playwright recipes, registering the test.
- **[testing/TEST_PLAN_E2E.md](testing/TEST_PLAN_E2E.md)** — the Playwright specs, one line each.
- **[testing/TEST_PLAN_INTEGRATION.md](testing/TEST_PLAN_INTEGRATION.md)** — pointer to the
  backend-owned integration plan and the flows that matter here.

## design/ — the look
- **[design/README.md](design/README.md)** — where the design lives in code, and the history.
- **[design/DESIGN_LANGUAGE.md](design/DESIGN_LANGUAGE.md)** — the "Atlas" design language.
- **[design/DESIGN_TOKENS.md](design/DESIGN_TOKENS.md)** — the Tailwind tokens and the MUI theme.

## history/ — finished plans, kept for the record
Each starts with a "Historical:" note; they may not match the code.

- **[history/redesign/README.md](history/redesign/README.md)** — index of the July 2026 Atlas
  redesign.
- **[history/redesign/00-REDESIGN-PLAN.md](history/redesign/00-REDESIGN-PLAN.md)** — the master
  plan (also `design-options.html`, `design-options-2.html`, `preview.html`).
- **[history/redesign/02-COMPONENT-INVENTORY.md](history/redesign/02-COMPONENT-INVENTORY.md)** —
  the planned component kit.
- **[history/redesign/03-PAGE-SPECS.md](history/redesign/03-PAGE-SPECS.md)** — the per-page specs.
- **[history/redesign/04-VERIFICATION-CHECKLIST.md](history/redesign/04-VERIFICATION-CHECKLIST.md)**
  — the redesign's sign-off checklist.
- **[history/redesign/PROGRESS.md](history/redesign/PROGRESS.md)** — the checkpoint log.
- **[history/stress-testing/README.md](history/stress-testing/README.md)** — a load-testing plan
  that was never carried out.
- **[history/stress-testing/IMPLEMENTATION_PLAN.md](history/stress-testing/IMPLEMENTATION_PLAN.md)**
  — its detailed plan.

## Outside docs/
- **`todos/`** — a separate routine system for queued work, with its own rules in
  `todos/CLAUDE.md`. Not part of this map.
- **Enforcement:** [`../scripts/check-docs.mjs`](../scripts/check-docs.mjs) + `.githooks/pre-push`
  warn when code changes without its docs. Enable with `git config core.hooksPath .githooks`.
