# TODO 016 — Accessibility + responsive pass

**Phase:** 4 · **Priority:** P3 · **Depends on:** 003
**Cite:** ../docs/ui-audit/WEB_ADMIN_UI_AUDIT.md §5

## Why
At the time this was written the shell was desktop-only (permanent 260px drawer, no mobile
collapse) and several controls lacked labels/roles. A production admin panel should be usable on a
laptop-to-tablet range and pass basic a11y.

**Done, confirmed 2026-09-14.** `src/layout/AppShell.jsx` now has a real desktop sidebar
(`hidden md:flex`, collapsible) plus a Radix `Sheet` off-canvas drawer below `md`, triggered by a
hamburger in `Topbar.jsx`. Live-browser verified at 375/768/1280px: the drawer opens, traps
keyboard focus (`Tab` cycles within it), and closes on `Escape`; the desktop sidebar collapses/
shows correctly with no horizontal scroll at any width. Icon-only controls carry `aria-label`s and
the global `:focus-visible` outline is visible on every interactive element (verified with real
keyboard events, not scripted `.focus()`). See `docs/redesign/PROGRESS.md`'s 2026-09-14 findings
and `docs/redesign/04-VERIFICATION-CHECKLIST.md` §E. Automated coverage added in
`e2e/responsive.spec.ts`.

## Step-by-step
1. ~~Make the sidebar responsive: permanent on `md+`, a temporary `Drawer` with a hamburger toggle
   below `md`. Content must not sit under the drawer on small screens.~~ Done.
2. ~~Add `aria-label`s / roles to icon-only controls kept after todo 003 (refresh, notifications,
   avatar menu). Ensure focus-visible styles from the theme.~~ Done.
3. Check color contrast of the greys/greens against WCAG AA (the muted `#67748e`/`#9ca3af` on white
   for small text); bump where failing. — not re-verified this session; the color tokens have
   changed since this was written (Atlas re-skin), so this specific contrast pair may no longer
   apply. Worth a fresh contrast pass if this becomes a live concern.
4. ~~Keyboard: dialogs trap focus (MUI does this), nav items reachable, no positive `tabindex`.~~
   Done for the Radix `Sheet` (MUI dialogs weren't re-checked, out of scope for this pass).
5. ~~Tests: sidebar toggles on small viewport (e2e or component); icon buttons expose accessible
   names.~~ Done — `e2e/responsive.spec.ts`.

## Design references
- Responsive sidebar: shadcn Sidebar (mobile behavior) https://ui.shadcn.com/docs/components/sidebar ;
  MUI responsive Drawer https://mui.com/material-ui/react-drawer/#responsive-drawer .
- Contrast: WCAG AA (4.5:1 text) — verify with any contrast checker.

## Out of scope
Full mobile redesign of every page body; deep audit beyond the shell + shared controls.

## Completion test
`todos/completion-tests/todo-016.sh` — shell renders a mobile drawer toggle (grep for a temporary
`Drawer`/menu button in the shell); icon buttons in the shell have `aria-label`; lint + test green;
`npm run test:e2e` if a responsive e2e is added.

## Blocked
None — closed 2026-09-14.
