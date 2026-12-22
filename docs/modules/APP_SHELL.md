# APP SHELL — Web Admin

The frame every signed-in page sits in: the sidebar and its role-based nav, the Topbar, the error
boundary, the offline and sandbox banners, the 404 page, light/dark mode, and the dev-only
styleguide.

**Status:** `SHIPPED`

**Role:** both. `ProtectedShell` in `src/App.jsx` renders `AppShell` around whichever role's
`<Routes>` tree applies; the nav list is chosen by role (`SUPER_ADMIN_NAV` or `MANAGER_NAV`).
Showing or hiding a nav entry is not access control: the route tree and the backend are.

---

## 1. Purpose

Give both roles the same "Atlas" floating shell: a collapsible sidebar with the role's pages and
live badges, a Topbar with breadcrumbs, a page search (⌘K / Ctrl+K), refresh, theme toggle, the
manager's notification bell and a user menu, and safe fallbacks when something breaks (error
boundary), the network drops (offline banner) or a path does not exist (404).

## 2. Key files (one job each)

| File | Responsibility |
|---|---|
| `src/layout/AppShell.jsx` | Sidebar (collapsed state saved under `localStorage['webadmin-sidebar-collapsed']`; a `Sheet` below `md`), `SUPER_ADMIN_NAV` / `MANAGER_NAV`, nav badges (pending enrollments, custom routes to review — managers only), sign-out, `<Outlet context={{ user, onUserUpdate }} />`. |
| `src/layout/Topbar.jsx` | Breadcrumb (`ROUTE_LABELS`, else derived from the path), ⌘K command dialog listing the nav, refresh (`onRefresh`, spinner while any query fetches), theme toggle, `NotificationBell` for managers, user menu with sign-out, mobile menu button. |
| `src/layout/ErrorBoundary.jsx` | Catches a render error anywhere in the app and offers Reload. |
| `src/layout/OfflineBanner.jsx` | Banner while `navigator.onLine` is false, and a short "back online" note after. |
| `src/layout/SandboxBanner.jsx` | Banner while Developer Mode's sandbox is on (see [`DEVELOPER_MODE.md`](DEVELOPER_MODE.md)). |
| `src/layout/AppLoading.jsx` | Full-screen loader during session hydration and lazy loads. |
| `src/pages/NotFoundPage.jsx` | 404 inside the shell, with a link to the role's dashboard. |
| `src/pages/StyleGuidePage.jsx` | `/styleguide`, dev build only: every primitive and kit component in both themes. |
| `src/theme/ColorMode.jsx` | `ColorModeProvider` / `useColorMode`: one light/dark switch for MUI and the Tailwind `dark` class on `<html>`. |
| `src/hooks/use-typography-scope.js` | Puts `type-single` on `<html>` for managers (Inter everywhere); super-admins keep Uber Move headings. |
| `src/hooks/use-online-status.js`, `use-is-mobile.js`, `use-media-query.js` | `useOnlineStatus`, `useIsMobile`, `useMediaQuery`: online state and breakpoint hooks the shell and pages share. |
| `src/hooks/use-refresh.js` | `useRefreshData()` — invalidates every active query; behind the Topbar refresh button. |
| `src/App.jsx` | `ProtectedShell` (role gate + route trees), `LandingGate` at `/`, the legacy `/manager/shuttles` redirect to `/manager/vehicles`. |

## 3. Data flow

```
App → ProtectedShell(auth) → AppShell(user, onLogout, onRefresh, onUserUpdate)
        ├─ Topbar → useColorMode(), useIsFetching(), NotificationBell (managers)
        ├─ useEnrollmentRequestCount({ enabled: manager })  → Enrollments badge
        ├─ useCustomRoutePendingCount({ enabled: manager }) → Custom routes badge
        └─ <Outlet context={{ user, onUserUpdate }} />       → the page
```

The badge counts are disabled for a super-admin, so the shell never fires a request that would
answer 403.

## 4. Contracts

| Kind | Name | Notes |
|---|---|---|
| REST | `GET /api/manager/enrollment-requests/count` | Enrollments badge, polled every 30 s. See [`ENROLLMENT_REQUESTS.md`](ENROLLMENT_REQUESTS.md). |
| REST | `GET /api/manager/custom-routes/count` | Custom routes badge. See [`CUSTOM_ROUTES.md`](CUSTOM_ROUTES.md). |
| Storage | `webadmin-sidebar-collapsed` | `'true'` / `'false'`. |
| Storage | `webadmin-color-mode` | `light` / `dark`, remembered per browser (`ColorMode.jsx`). |

The bell's notification calls are in [`NOTIFICATIONS.md`](NOTIFICATIONS.md).

## 5. Not visible in the frontend

- `/styleguide` and `/developer` routes and the Developer nav entry are compiled out of a
  production build (`import.meta.env.DEV`).
- Endpoints the shell fires on every manager page must be mocked in `mockManagerShellBackend()`
  (`e2e/helpers.ts`), or every Playwright spec breaks.
- The typography and dark-mode classes go on `<html>`, not a wrapper, because Radix portals
  dialogs and menus into `document.body`.

## 6. Known gotchas

- Signing out or switching role unmounts the shell; `useTypographyScope` removes its class on
  unmount so the login screen starts from the base tokens.
- The ErrorBoundary replaces the whole shell, so a crash in one page takes the nav with it. The
  `useBlocker` crash on the enrollment form was exactly this (see [`AUTH.md`](AUTH.md) "Router
  type").

## 7. Tests covering this module

| Layer | File | What it locks |
|---|---|---|
| RTL (Vitest) | `src/layout/__tests__/AppShell.test.jsx` | nav per role (Releases and Enrollment form super-admin only, Custom routes manager only), badges and that a super-admin never asks for them, `aria-current`, wordmarks, collapse persisted, sign-out, refresh, theme, landmarks. |
| RTL (Vitest) | `src/layout/__tests__/Topbar.test.jsx` | breadcrumbs, the bell for managers only, theme toggle, refresh, mobile menu, user menu and sign-out, the ⌘K / Ctrl+K command dialog. |
| RTL (Vitest) | `src/layout/__tests__/ErrorBoundary.test.jsx`, `OfflineBanner.test.jsx`, `AppLoading.test.jsx` | recovery after reload, offline and back-online banners, the loader. |
| RTL (Vitest) | `src/pages/__tests__/NotFoundPage.test.jsx`, `StyleGuidePage.test.jsx` | the 404 link per role; the styleguide renders. |
| Unit | `src/theme/__tests__/ColorMode.test.jsx`, `src/hooks/__tests__/use-typography-scope.test.jsx` | the light/dark switch drives both systems; the manager type scope. |
| RTL (Vitest) | `src/__tests__/App.test.jsx` | the role gate and route trees. |
| E2E (Playwright) | `e2e/responsive-manager.spec.ts`, `e2e/touch-targets.spec.ts` | the shell and every manager page at 375px; 44px touch targets. |

## 8. Change protocol

See [`MODULE_TEMPLATE.md`](../processes/templates/MODULE_TEMPLATE.md) §8. A new page adds its nav
entry with the right role, its breadcrumb label in `Topbar.jsx`, and a test that the other role
does not get it. A new request fired by the shell goes into `mockManagerShellBackend()` too.
