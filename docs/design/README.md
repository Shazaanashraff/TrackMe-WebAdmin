# Design — web-admin

The portal's look: the "Atlas" design language (petrol teal on a tinted canvas, a floating shell)
built with Radix primitives and Tailwind v3, plus the MUI theme the auth pages still use.

| Doc | What it holds |
|---|---|
| [`DESIGN_LANGUAGE.md`](DESIGN_LANGUAGE.md) | The Atlas design language: the floating shell, colour roles (light/dark), type, spacing, elevation, icons, motion and accessibility rules. New UI follows it. |
| [`DESIGN_TOKENS.md`](DESIGN_TOKENS.md) | Where the tokens live: the Tailwind CSS variables (`src/index.css`, `tailwind.config.cjs`) and the MUI theme (`src/theme.js`) used by Login and Forgot password. |

## Where the design lives in code

- **Tokens:** CSS variables in `src/index.css` (`:root` light, `.dark` dark), mapped to Tailwind
  names in `tailwind.config.cjs`. Never put a raw hex value in a component.
- **Light / dark:** `src/theme/ColorMode.jsx` drives both MUI and the Tailwind `dark` class from
  one toggle in the Topbar.
- **Primitives:** `src/components/ui/` (shadcn-style Radix + Tailwind, JSX).
- **Shared kit:** `src/components/shared/` (`PageHeader`, `DataTable`, `AsyncSection`,
  `SummaryCard`, dialogs, empty/error/offline states, `StatusBadge`, `StaleChip`, …).
- **Live catalogue:** the dev-only `/styleguide` page (`src/pages/StyleGuidePage.jsx`), in both
  themes.
- **Motion:** short CSS transitions only (button press, rows easing in, status fades, count-up
  numbers), all off under `prefers-reduced-motion`. The public landing page has its own GSAP
  motion system, documented in [`../modules/LANDING.md`](../modules/LANDING.md).
- **Responsive floor:** every manager page works at 375px; see the "Responsive behaviour"
  section of each module doc and `e2e/responsive-manager.spec.ts`.

## History

The July 2026 "Atlas" redesign (plan, component inventory, page specs, verification checklist and
progress log) is finished and kept in [`../history/redesign/`](../history/redesign/README.md) for
the record. Treat it as intent, not inventory.
