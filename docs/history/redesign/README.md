# web-admin Redesign — shadcn/ui Overhaul

> **Historical:** part of the finished July 2026 "Atlas" redesign. Kept for the record; it may not match the code. The live design docs are in [`docs/design/`](../../design/README.md).

Full visual + component rebuild of the manager and super-admin portals, modeled on the
**Shabeer / Lanka Textiles** project (`S:\Shabeer`) — refined-minimal (Linear/Stripe register),
Tailwind v4 semantic tokens, shadcn/ui primitives, a shared component kit, and first-class
loading / empty / error states on every page.

**Auth pages (Login, Forgot Password x3) are OUT OF SCOPE — already implemented.**

> **Status (2026-12-22):** this plan was carried out in July 2026 (see [PROGRESS.md](PROGRESS.md))
> and is kept as the design record. The code has moved on since, so treat these docs as intent,
> not inventory: the app runs Tailwind **v3** (`tailwind.config.cjs`), not v4, and some kit
> components in [02-COMPONENT-INVENTORY.md](02-COMPONENT-INVENTORY.md) were later removed as
> unused (`StatCard`, `ExportMenu`, `CopyField`) or never built (`KpiGrid`). The
> current kit is whatever is in `src/components/shared/` and `src/components/ui/`, shown on the
> dev-only `/styleguide` page.

## Documents

| Doc | What it holds |
|---|---|
| [00-REDESIGN-PLAN.md](00-REDESIGN-PLAN.md) | Master plan: stack decisions, migration strategy, phases, checkpoints, todo-backlog mapping |
| [DESIGN_LANGUAGE.md](../../design/DESIGN_LANGUAGE.md) (was 01-DESIGN-LANGUAGE.md; moved to `docs/design/` because it is still the live spec) | Tokens (light/dark), typography, spacing, icons, elevation, a11y rules |
| [02-COMPONENT-INVENTORY.md](02-COMPONENT-INVENTORY.md) | Every shadcn primitive + shared kit component + shell component, with props and states |
| [03-PAGE-SPECS.md](03-PAGE-SPECS.md) | Per-page spec for all 12 pages: layout, data, skeleton, empty/error states, interactions |
| [04-VERIFICATION-CHECKLIST.md](04-VERIFICATION-CHECKLIST.md) | Feature-parity + anti-hallucination checklist; the final code-review gate |
| [PROGRESS.md](PROGRESS.md) | The checkpoint tracker, closed at CP 6.3 |

## Rules that carry over unchanged

- All HTTP through `src/api.js` (`adminApi.*`) — never `fetch()` in a page/component.
- No fabricated data, ever — honest empty/zero states when a real value is missing.
- Testing policy: no untested code; feature tests + completion tests both green.
- Preserve auth refresh + redirect behavior (`lib/authSession.js` untouched).
