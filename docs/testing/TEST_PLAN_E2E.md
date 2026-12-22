# Web Admin E2E Plan (Playwright)

Every spec runs against a mocked backend (`e2e/helpers.ts`), so no live API or database is needed.
Run with `npm run test:e2e` (`npx playwright install chromium` once first). Per-case detail and the
"update when" triggers are in [`TESTING_GUIDE.md`](TESTING_GUIDE.md).

| Spec | Role | Journey |
|---|---|---|
| `e2e/login.spec.ts` | both | Real click-through sign-in for a manager and a super-admin, rejected login, session-expiry redirect, Remember me and two tabs. |
| `e2e/password-reset.spec.ts` | public | Request code → verify code → set a new password as one flow; rejected code; hard refresh mid-flow. |
| `e2e/cross-role-onboarding.spec.ts` | both | A super-admin creates a manager, who signs in and creates their first vehicle. |
| `e2e/routes.spec.ts` | super-admin | Edit, Deactivate/Activate and Delete on the route catalogue. |
| `e2e/settings.spec.ts` | both | Edit your own name; reach the password-reset flow; the manager QR boarding switch. |
| `e2e/enrollment-form-guard.spec.ts` | super-admin | The enrollment form loads on the real data router and blocks leaving with unsaved changes. |
| `e2e/custom-routes.spec.ts` | manager | Create a vehicle with a custom (driver-recorded) route; review, name and confirm a recorded route. |
| `e2e/enrollment-tabs.spec.ts` | manager | The Pending / Enrolled / Declined tab row never scrolls (issue #144). |
| `e2e/responsive-manager.spec.ts` | manager | Every manager page free of horizontal overflow at 375x800, light and dark, plus the service dialog with its enrollment key revealed. |
| `e2e/touch-targets.spec.ts` | manager | Every control is at least 44px and 8px apart on a coarse pointer at 375x800. |
| `e2e/landing.spec.ts` | public | The landing page at `/`: hero film, story film, nav, opening, smooth scrolling, phone layouts, signed-in redirect. |

Add a row here when you add a spec.
