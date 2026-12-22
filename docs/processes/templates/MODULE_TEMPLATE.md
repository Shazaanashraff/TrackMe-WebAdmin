# <MODULE NAME> — Web Admin

> **Copy this file to `docs/modules/<NAME>.md` when documenting a module.**
> Delete this quote block and every `<…>` placeholder. Keep sections 1–8 in this order —
> `CLAUDE.md`, [`docs/README.md`](../../README.md) and `scripts/check-docs.mjs` assume it. Match the
> house style of [`modules/AUTH.md`](../../modules/AUTH.md): terse, one job per file in the tables.
> Then add the doc to the `MODULES` map in `scripts/check-docs.mjs`, to `CLAUDE.md` → "Where to
> look", and to [`docs/README.md`](../../README.md).

**Status:** `<PLANNED | IN-PROGRESS | SHIPPED | SHIPPED-REGRESSION | DEPRECATED>` — <one line; if
not SHIPPED, say what is missing or broken and link the issue>

**Role:** `<manager | super-admin | both | public>` — <one line: which `<Routes>` tree in
`src/App.jsx` the page sits in, and that the backend, not the UI, is the access gate>

---

## 1. Purpose

<2–4 sentences: what this module does for the user, and the one hard constraint that shapes it.
If part of it is invisible in the UI (backend-enforced, dev-build only, release plumbing), say so.>

## 2. Key files (one job each)

| File | Responsibility |
|---|---|
| `src/pages/…` | <the route-level page> |
| `src/hooks/use-….js` | <TanStack Query hooks: query keys, cache policy, invalidations> |
| `src/api.js` | <the `adminApi.*` functions this module calls> |

> Include pages, components, hooks, `adminApi` functions, `src/lib` helpers, and the tests that are
> the executable spec. A backend route or socket event gets its own row pointing at the backend
> repo's module doc.

## 3. Data flow

```
Page → hook (TanStack Query, qk.*) → adminApi.* (src/api.js) → backend /api/…
```
<Replace with the real flow. Name the query keys (`qk.*`) and what each mutation invalidates.>

## 4. Contracts (API / socket / storage)

| Kind | Name | Shape / notes |
|---|---|---|
| REST | `<METHOD> /api/…` | <request → response> |
| Socket | `<event>` | <payload; who emits, who listens> |
| Storage | `<key>` | <localStorage / sessionStorage> |

Backend side: `https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/<NAME>.md`.

> A contract change updates this table **and** the backend module doc in the same change — see
> [`DOCS_RULES.md`](../DOCS_RULES.md).

## 5. Not visible in the frontend

<What an agent cannot learn from the screens: backend-enforced rules (manager scoping, audit
logging, rate limits), env vars, dev-only gating, data-model quirks. Delete only if there is
genuinely nothing.>

## 6. Known gotchas

- <sharp edges, deliberate trade-offs, live regressions with a link>

## 7. Tests covering this module

| Layer | File | What it locks |
|---|---|---|
| Unit / RTL (Vitest) | `src/**/__tests__/…` | <…> |
| E2E (Playwright) | `e2e/….spec.ts` | <journey> |

See [`ADDING_A_TEST.md`](../../testing/ADDING_A_TEST.md) for how to add one; every test needs a
[`TESTING_GUIDE.md`](../../testing/TESTING_GUIDE.md) row.

## 8. Change protocol

Any change to this module must:
1. Run this module's tests green as a baseline.
2. Build **page → hook → `src/api.js`** (never call `fetch` from a page or hook).
3. Add or adjust tests for every changed behaviour, including the other role being refused.
4. Re-run green: `npm run lint`, `npm test`, and the affected Playwright spec.
5. Update **this doc**, the [`TESTING_GUIDE.md`](../../testing/TESTING_GUIDE.md) row, and add a
   [`CHANGES.md`](../../CHANGES.md) entry before pushing (see [`DOCS_RULES.md`](../DOCS_RULES.md)).

---

<Optional extra sections: offline behaviour as `## 7a.` after §7; the 375px responsive notes and
dated design decisions ("## No booking metrics (2026-09-23)") as their own `##` headings after §8.>
