# Design Tokens

The portal has two token sets while it finishes moving from MUI to Radix + Tailwind:

- **Tailwind / "Atlas" tokens (where new UI goes):** CSS variables in `src/index.css` (`:root` for
  light, `.dark` for dark), mapped to Tailwind names in `tailwind.config.cjs`. The design language
  is in [`redesign/01-DESIGN-LANGUAGE.md`](redesign/01-DESIGN-LANGUAGE.md); the live catalogue is
  the dev-only `/styleguide` page (`src/pages/StyleGuidePage.jsx`).
- **MUI theme (this page):** `src/theme.js`'s `buildTheme(mode)`, applied by `ColorModeProvider`
  (`src/theme/ColorMode.jsx`, mounted in `src/main.jsx`) with `<ThemeProvider>` + `<CssBaseline />`.
  The same provider toggles the `.dark` class on `<html>`, so one switch drives both sets. MUI is
  now used mainly by the auth pages (`components/auth/`, Login, ForgotPassword*, ActivateAccount).

Consume MUI tokens through `theme.palette.*` / `theme.custom.*` (e.g. `const theme = useTheme()` or
an `sx={(theme) => ({...})}` callback). Do not hardcode hex literals in pages/components.

## Palette (MUI, light mode; dark values are in `theme.js`)

| Token | Value | Intent |
|---|---|---|
| `palette.primary.main` | `#2f2f2f` | Primary text / dark UI accents |
| `palette.primary.dark` | `#161616` | Gradient start, hover states |
| `palette.primary.light` | `#4a4a4a` | Gradient end |
| `palette.secondary.main` | `#5e5e5e` | Secondary accents |
| `palette.info.main` | `#17c1e8` | Informational accents |
| `palette.success.main` | `#82d616` | Success / positive states |
| `palette.warning.main` | `#fbcf33` | Warning states |
| `palette.error.main` | `#ea0606` | Error / destructive states |
| `palette.background.default` | `#f8f9fa` | App/page background |
| `palette.background.paper` | `#ffffff` | Card/surface background |
| `palette.text.primary` | `#2f2f2f` | Headings, primary body text |
| `palette.text.secondary` | `#6b7280` | Secondary/muted text |
| `palette.divider` | `rgba(0,0,0,0.08)` | Divider lines |

## Custom tokens (`theme.custom`)

| Token | Value | Intent |
|---|---|---|
| `custom.gradients.primary` | `linear-gradient(310deg, #161616 0%, #4a4a4a 100%)` (dark: `#3F6FF3` → `#6f8ffb`) | Sidebar logos, active nav items, primary CTA buttons |
| `custom.border` | `#d2d6da` | Input/field borders outside MUI's default outlined-input styling |

## Spacing / shape / shadows

- `spacing`: 8px base unit (MUI default, declared explicitly).
- `shape.borderRadius`: 8px standard unit; Cards use a fixed 16px (`components.MuiCard`).
- `shadows`: a short custom scale (`none` / xs / sm / md / lg) — see `theme.js` for exact values;
  indices above `4` fall back to `none` rather than MUI's default shadow ramp.

## Typography

Font family: `"Uber Move", sans-serif`. Headings (`h1`–`h6`) are weight 800; body/subtitle/caption
weights and sizes are declared explicitly in `theme.js` — see that file for the full scale.

## Component defaults

`theme.components` sets defaults for `MuiCard`, `MuiButton`, `MuiDivider`, `MuiTableCell` and
`MuiTextField` so pages stop repeating `sx={{ borderRadius, boxShadow, border }}` on every Card.

## Where the MUI tokens are used

The pages that still render MUI components (the auth pages listed above) read these tokens. Every
other page has moved to the Tailwind/Atlas tokens.
