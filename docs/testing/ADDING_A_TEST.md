# Adding a test — web-admin

Which layer to write, how to run it, and where to register it. This stack is **Vitest + Playwright**
— not Jest, and there is no Maestro here.

Traceability (the source of truth for what is covered) lives in
[`TESTING_GUIDE.md`](TESTING_GUIDE.md); every test folder, its command and whether CI runs it are
in [`README.md`](README.md), including when a test must be updated. The Playwright specs are
listed in [`TEST_PLAN_E2E.md`](TEST_PLAN_E2E.md); backend-owned integration coverage is pointed to
by [`TEST_PLAN_INTEGRATION.md`](TEST_PLAN_INTEGRATION.md).

**Policy:** no untested code. For this app that includes **role scoping** — assert that a manager
view doesn't render another manager's resources.

## Which layer?

| If you changed… | Write a… |
|---|---|
| a pure helper (`lib/polyline`, `lib/number-plate`, `lib/authSession`) | **Vitest unit** test |
| a hook's query key, cache policy, or invalidation (`hooks/use-*.js`) | **Vitest** test with a `QueryClientProvider` wrapper |
| a component's render/interaction (`components/`, `layout/`) | **Vitest + Testing Library** |
| a page's data wiring or empty/error states (`pages/`) | **Vitest** with `api.js` mocked |
| a user journey across pages (login → navigate → act) | **Playwright E2E** |
| anything role-scoped | a test per role — manager **and** super-admin |

## Running

```bash
npm test           # vitest run
npm run test:watch # vitest
npm run test:e2e   # playwright
```

Test setup lives in `src/test/setup.js`. Existing suites to copy the pattern from: `src/lib/__tests__/`,
`src/hooks/__tests__/`, `src/components/__tests__/`, `src/pages/__tests__/`,
`src/layout/__tests__/`, `src/theme/__tests__/`, `src/pages/landing/__tests__/`.

## Unit / component recipe

1. Mock `src/api.js` — **never** let a test hit the network. It's the single HTTP layer, so one
   mock covers every call the unit makes.
2. For hooks, wrap in a fresh `QueryClient` per test (`retry: false`) so cache state can't leak
   between cases.
3. Assert the contract, not the implementation: query keys, invalidation sets, `enabled` gating,
   and what the user actually sees.
4. Cover the four states every data view has: loading, empty, error, populated.

## Playwright recipe

Specs live in `e2e/` (config: `playwright.config.ts`; shared mocks in `e2e/helpers.ts`). Drive real navigation and assert on visible text/roles
rather than internal state. Keep one journey per spec.

---

## Register it (don't skip)

1. Add the row in [`TESTING_GUIDE.md`](TESTING_GUIDE.md): behaviour ↔ file ↔ layer ↔ trigger.
2. A new Playwright spec also gets a line in [`TEST_PLAN_E2E.md`](TEST_PLAN_E2E.md).
3. A new test folder, tool or command also gets a row in [`README.md`](README.md).
4. Keep `lint`, `test`, `test:e2e`, and `build` green before marking work done. CI only runs
   `lint` and `build`, so the tests are on you.
