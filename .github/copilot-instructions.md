# Copilot Instructions — web-admin

## Before you start

Check claude-mem for prior context before reading files or exploring the codebase.
This avoids re-analyzing files already covered in a previous session and saves tokens.

```
/mem-search <topic>
get_observations([IDs])
```

Only read files directly when claude-mem has no relevant context, or to verify a memory is still current.

---

## Project

React 18 + Vite admin portal. UI is Radix + Tailwind (shadcn-style); MUI is still present for
the theme provider and the auth pages. Data fetching is TanStack Query.

---

## Rules
- All HTTP calls go through src/api.js.
- Keep auth refresh and redirect behavior consistent.
- Docs map: docs/README.md. Every change updates its docs (module doc, docs/CHANGES.md,
  docs/testing/TESTING_GUIDE.md, docs/processes/ when a process changes, the docs map) — see
  docs/processes/DOCS_RULES.md.

---

## Testing policy (no untested code)
- Any feature or behavior change must add unit tests for new or changed helpers and components.
- Any backend contract change requires updated integration tests and a new row in docs/testing/TESTING_GUIDE.md.
- Keep `npm test`, `npm run test:e2e`, `npm run lint` and `npm run build` green before marking work done.
