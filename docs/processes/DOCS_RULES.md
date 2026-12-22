# Docs rules — web-admin

**Every change updates its docs, in the same commit or PR.** A change is not done while a doc
still describes the old behaviour. This page says which doc to touch for which kind of change.
The pre-push check ([`scripts/check-docs.mjs`](../../scripts/check-docs.mjs)) warns about the
first three rows; the rest is on you.

## The five things every change checks

1. **The module doc of every module it touches** (`docs/modules/<NAME>.md`): key files, contracts,
   gotchas, tests, Status. A new module gets a new doc copied from
   [`templates/MODULE_TEMPLATE.md`](templates/MODULE_TEMPLATE.md), plus a line in the `MODULES`
   map of `scripts/check-docs.mjs` and in `CLAUDE.md` → "Where to look".
2. **A [`docs/CHANGES.md`](../CHANGES.md) entry**, newest on top, using the template at the top of
   that file.
3. **A [`testing/TESTING_GUIDE.md`](../testing/TESTING_GUIDE.md) row** for every new or changed
   test. A new Playwright spec also gets a line in
   [`testing/TEST_PLAN_E2E.md`](../testing/TEST_PLAN_E2E.md).
4. **The process docs in `docs/processes/`** when the way work gets done changes (setup, env vars,
   branching, CI, release, deploy).
5. **The map in [`docs/README.md`](../README.md)** when a doc is added, moved or removed.

## Which doc for which change

| You changed… | Update |
|---|---|
| a page, hook, component or `src/lib` helper of one module | that module's `docs/modules/*.md` |
| an `adminApi` method's URL, method, headers or body | the module doc's §4 Contracts, and the backend repo's module doc (full GitHub link) |
| a socket event name or payload | `docs/modules/TRACKING.md` or `NOTIFICATIONS.md`, and backend `docs/modules/REALTIME.md` |
| auth storage, refresh, the 401 handling or the role gate | [`modules/AUTH.md`](../modules/AUTH.md) and [`overview/DATA_LAYER.md`](../overview/DATA_LAYER.md) |
| the query client, persistence, error shape or offline handling | [`overview/DATA_LAYER.md`](../overview/DATA_LAYER.md) |
| folders, layers, routing or the stack | [`overview/ARCHITECTURE.md`](../overview/ARCHITECTURE.md) and `CLAUDE.md` → "Architecture at a glance" |
| design tokens, the type scale, the shared kit's look | [`design/`](../design/README.md) |
| an environment variable | [`processes/SETUP.md`](SETUP.md), `.env.example`, `README.md` and the module doc that reads it |
| a test (added, renamed, removed) | [`testing/TESTING_GUIDE.md`](../testing/TESTING_GUIDE.md); a new test folder or command also goes in [`testing/README.md`](../testing/README.md) |
| CI, the hooks, the scripts | [`BRANCHING_AND_PRS.md`](BRANCHING_AND_PRS.md), [`testing/README.md`](../testing/README.md) |
| a feature that is removed | the module doc (say it was removed and when), or delete the doc and its map lines if the whole module is gone |

## Docs that do not change

- **`docs/history/`** holds finished one-off plans and progress logs. Each starts with a
  "Historical:" line. Leave them as the record; write new decisions in the live docs instead.
- **Old `docs/CHANGES.md` entries** are a log. Do not rewrite them, except to keep a link working
  after a doc moves.
- **`todos/`** is a separate routine system with its own rules (`todos/CLAUDE.md`).

## Cross-repo links

Links to another Track Me repo are full GitHub URLs on `main`, pointing at a module doc where
possible, for example
`https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/ADMIN.md`. Relative
`../backend/...` paths only worked in the old combined repository.
