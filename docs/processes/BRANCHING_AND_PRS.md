# Branching and pull requests — web-admin

How a change gets from a branch to `main`. Issue-driven work follows the same rules, wrapped by
[`WORKING_AN_ISSUE.md`](WORKING_AN_ISSUE.md).

## Branches

- `main` is the only long-lived branch. It must always build and pass lint.
- Branch from a fresh `main`:
  ```bash
  git checkout main && git pull
  git checkout -b <type>/<short-slug>
  ```
- Names in use: `issue/<N>-<slug>` for a GitHub issue, `feat/…`, `fix/…`, `docs/…`, `chore/…`
  for other work, and `claude/<name>` for agent sessions.
- Enable the pre-push docs check once per clone: `git config core.hooksPath .githooks`.

## One PR per change

- One PR does one thing: one fix, one feature, one cleanup. Split unrelated changes.
- A backend contract change is cross-repo: open the matching backend PR and link the two.
- Before pushing, add the [`docs/CHANGES.md`](../CHANGES.md) entry and update the docs listed in
  [`DOCS_RULES.md`](DOCS_RULES.md).

## PR description

- **Title:** `<type>(<scope>): <summary>`, plain English, for example
  `fix(tracking): show a missing speed as Not reported`.
- **Body:**
  - what changed and why, in a few plain sentences;
  - `Closes #<N>` when it finishes an issue;
  - the checks you ran, as ticked boxes (`npm run lint`, `npm test`, `npm run build`, and
    `npm run test:e2e` when a page or flow changed);
  - any contract impact and the linked backend PR;
  - known follow-ups.

## Checks that must pass

| Check | Where it runs | Command |
|---|---|---|
| Lint | CI (`.github/workflows/ci.yml`, every push and every PR to `main`) | `npm run lint` |
| Build | CI | `npm run build` |
| Unit and component tests | locally, before the PR | `npm test` |
| Browser journeys | locally, when a page or flow changed (needs Chromium) | `npm run test:e2e` |
| Landing page size | locally, when `src/pages/landing/` changed | `npm run build && npm run check:landing-budget` |
| Docs in step | pre-push hook (warning) | `node scripts/check-docs.mjs` |

CI does **not** run the Vitest or Playwright suites, so a green CI badge does not mean the tests
pass. Run them yourself and say so in the PR body. See [`../testing/README.md`](../testing/README.md).

## Who merges

The author (a person or an agent session) merges their own PR once CI is green and they have
checked the diff themselves: squash merge, delete the branch.

```bash
gh pr merge <N> --squash --delete-branch
```

Never merge with a red check. If a check cannot be made green inside the PR's scope, leave the PR
open and say why in its description.
