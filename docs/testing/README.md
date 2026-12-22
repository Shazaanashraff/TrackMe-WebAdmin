# Testing — web-admin

Every place tests live in this repo, what each covers, how to run it, and whether CI runs it.
What each behaviour is covered by is in [`TESTING_GUIDE.md`](TESTING_GUIDE.md); how to write a new
test is in [`ADDING_A_TEST.md`](ADDING_A_TEST.md).

## At a glance

| Suite | Where | Tool | Command | In CI? |
|---|---|---|---|---|
| Unit and component | `src/**/__tests__/*.test.{js,jsx}` | Vitest + Testing Library (jsdom) | `npm test` | **No** — run it locally |
| Browser journeys (e2e) | `e2e/*.spec.ts` | Playwright (Chromium) | `npm run test:e2e` | **No** — needs a browser |
| Lint | the whole repo | ESLint | `npm run lint` | **Yes** |
| Production build | the whole app | Vite | `npm run build` | **Yes** |
| Landing page size budget | `dist/assets/LandingPage-*.js` | `scripts/check-landing-budget.mjs` | `npm run build && npm run check:landing-budget` | No |
| Docs staleness check | the pushed diff | `scripts/check-docs.mjs` | `node scripts/check-docs.mjs` (pre-push hook) | No |

**What CI runs:** `.github/workflows/ci.yml` runs on every push and on every PR to `main`, on
Node 20: `npm ci`, then `npm run lint`, then `npm run build`. It does not run Vitest or
Playwright, so run both yourself before you open a PR and say so in its description (see
[`../processes/BRANCHING_AND_PRS.md`](../processes/BRANCHING_AND_PRS.md)).

## Unit and component tests (Vitest)

- **Where:** next to the code, in `__tests__/` folders:

  | Folder | Covers |
  |---|---|
  | `src/__tests__/` | `App.jsx` routing and session handling, `api.js` (`request()`, refresh, auth), the MUI theme |
  | `src/pages/__tests__/` | one file per portal page (data wiring, the four UI states, role-specific behaviour) |
  | `src/pages/landing/__tests__/` | the public landing page: sections, scroll and film maths, lead form, download links |
  | `src/pages/releases/__tests__/` | the super-admin Releases page |
  | `src/hooks/__tests__/` | TanStack Query hooks: query keys, polling, invalidation, optimistic updates |
  | `src/components/__tests__/` | `CustomRoutePreviewModal` |
  | `src/components/shared/__tests__/` | the shared kit (`DataTable`, `AsyncSection`, dialogs, states, `OrganizationPicker`, …) |
  | `src/components/ui/__tests__/` | the Radix + Tailwind primitives |
  | `src/components/auth/__tests__/`, `src/components/manager/__tests__/` | auth card and map, the manager notification bell |
  | `src/layout/__tests__/` | `AppShell`, `Topbar`, `ErrorBoundary`, `OfflineBanner`, `AppLoading` |
  | `src/lib/__tests__/` | pure helpers: auth session, query client persistence, polyline, number plate, sockets, maps key, … |
  | `src/theme/__tests__/` | the light/dark `ColorModeProvider` |

- **Setup:** `vite.config.js` (`test` block: `jsdom`, globals) and `src/test/setup.js`.
  `e2e/` is excluded from Vitest.
- **No network:** tests mock `src/api.js` (or `fetch`) — they never reach a backend.
- **Run:**
  ```bash
  npm test                                         # the whole suite, once (vitest run)
  npm run test:watch                               # watch mode
  npx vitest run src/pages/__tests__/RoutesPage.test.jsx   # one file
  ```

## Browser journeys (Playwright)

- **Where:** `e2e/*.spec.ts`, one journey per spec; shared login shortcuts and the mocked backend
  are in `e2e/helpers.ts`. Config: `playwright.config.ts` (Chromium only, starts
  `npm run dev -- --port 5173` itself). The list of specs is in
  [`TEST_PLAN_E2E.md`](TEST_PLAN_E2E.md).
- **Needs a browser:** install Chromium once with `npx playwright install chromium`. Every route
  is mocked in the browser, so no backend or database is needed.
- **Not in CI:** the workflow has no browser step. Run it locally when a page or a flow changes.
- **Run:**
  ```bash
  npm run test:e2e                          # all specs
  npx playwright test e2e/login.spec.ts     # one spec
  ```

## Integration tests

There are none in this repo. The API contracts this portal relies on are tested by the backend's
integration suite; [`TEST_PLAN_INTEGRATION.md`](TEST_PLAN_INTEGRATION.md) lists the flows that
matter to the portal and points there.

## Other test-like checks

- **`todos/completion-tests/`** holds shell scripts that belong to the `todos/` routine system.
  They are not part of `npm test`.
- The old stress-testing plan was never carried out; it is kept in
  [`../history/stress-testing/`](../history/stress-testing/README.md).

## When to update tests (and this folder)

Update the tests and their [`TESTING_GUIDE.md`](TESTING_GUIDE.md) rows when any of these change:

- an `adminApi` method's URL, method, headers or body;
- auth storage, refresh handling or the role gate;
- validation or payload shaping in a page or helper;
- the numbers a dashboard or Operations view derives;
- the steps of a manager or super-admin flow (routes, vehicles, drivers, tracking, enrollments);
- an environment variable name.

A new test folder, tool or command also gets a row in this README. Which docs to update for
non-test changes is in [`../processes/DOCS_RULES.md`](../processes/DOCS_RULES.md).
