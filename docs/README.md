# Web Admin Docs Index

The documentation map for web-admin. [`../CLAUDE.md`](../CLAUDE.md) routes you here.
**Modules** = "how does page/feature X work". **Guides** = "how do I do task Y".

> New module docs start from [`guides/_MODULE_TEMPLATE.md`](guides/_MODULE_TEMPLATE.md).
> Every module doc must state **which role** (manager / super-admin) the feature serves.

## Modules (per page/feature)
- **[modules/APP_RELEASES.md](modules/APP_RELEASES.md)** — super-admin registry of driver/rider
  app builds at `/releases`, and the public `GET /api/app-releases/latest` endpoint the landing
  page reads for live download links.
- **[modules/DEVELOPER_MODE.md](modules/DEVELOPER_MODE.md)** — sandbox toggle, test catalog, local
  runner. Super-admin only, dev-only build.
- **[modules/ENROLLMENT_REQUESTS.md](modules/ENROLLMENT_REQUESTS.md)** — manager's approval queue
  for private-driver enrollment requests, incl. managed-rider-profile account surfacing.
- **[modules/LANDING.md](modules/LANDING.md)** — the public landing page at `/`: hero, scroll story,
  rider/driver section, and the three open items before launch.
- **[modules/TRACKING.md](modules/TRACKING.md)** — manager fleet snapshot, selected-vehicle live
  socket stream, map states and authorization.
- **[modules/LANDING.md](modules/LANDING.md)** — public "/" marketing page, split into one
  component per section (hero, overview + use-cases, app downloads, Manager/Super Admin split,
  closing CTA), plus the `/admin/*` route reprefix it originally shipped with.
- **[modules/APP_RELEASES.md](modules/APP_RELEASES.md)** — driver/rider app download links on the
  landing page, and the super-admin `/admin/releases` page that registers them. Binaries are
  committed into `public/downloads/` by hand (see the doc for the hosting-model tradeoff).

The rest are all currently **stubs** — each names its source files and must be filled in by the
next change touching it:
[AUTH](modules/AUTH.md) · [DASHBOARD](modules/DASHBOARD.md) · [ACCOUNTS](modules/ACCOUNTS.md) ·
[BUSES](modules/BUSES.md) · [ROUTES](modules/ROUTES.md) ·
[OPERATIONS](modules/OPERATIONS.md) · [SETTINGS](modules/SETTINGS.md)

## Guides
- **[guides/ADDING_A_FEATURE.md](guides/ADDING_A_FEATURE.md)** — page → hook → `api.js`, plus role scoping.
- **[guides/ADDING_A_TEST.md](guides/ADDING_A_TEST.md)** — Vitest + Playwright recipes.
- **[guides/RELEASING.md](guides/RELEASING.md)** — ⚠️ deploy target is **undocumented**; read before assuming.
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
- **[testing/README.md](testing/README.md)** — strategy, incl.
  [unit-test strategy](testing/WEB_ADMIN_UNIT_TEST_STRATEGY.md) and
  [helper refactor plan](testing/WEB_ADMIN_HELPER_REFACTOR_PLAN.md).
- **[TEST_PLAN_UNIT.md](TEST_PLAN_UNIT.md)** / **[TEST_PLAN_INTEGRATION.md](TEST_PLAN_INTEGRATION.md)** / **[TEST_PLAN_E2E.md](TEST_PLAN_E2E.md)**

## Status & log
- **[CHANGES.md](CHANGES.md)** — session log (write before every push).
- **[../CHANGELOG.md](../CHANGELOG.md)** · **[PROGRESS.md](PROGRESS.md)** ·
  **[RESTRUCTURE_PLAN.md](RESTRUCTURE_PLAN.md)** · **[SELF_CONTAINED_CHECKLIST.md](SELF_CONTAINED_CHECKLIST.md)**
- **Enforcement:** [`../scripts/check-docs.mjs`](../scripts/check-docs.mjs) + `.githooks/pre-push`.
  Enable with `git config core.hooksPath .githooks`.
