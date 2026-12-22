# CHANGES — web-admin session log

Append-only running log of what each work session changed. **Newest entry on top.**
The pre-push check ([`scripts/check-docs.mjs`](../scripts/check-docs.mjs)) expects a new entry
when source under `src/` changed. One entry per session/PR is enough.

**Before you push, add an entry using this template:**

```md
## YYYY-MM-DD — <short title>
- **Branch:** <branch>
- **Modules touched:** <link docs/modules/*>
- **What changed:** <1–4 bullets, plain English>
- **Why:** <the reason / ticket / todo id>
- **Contract impact:** <none | which backend endpoint/socket payload, + which backend doc updated>
- **Tests:** <added/updated files, or "none — docs only">
- **Docs updated:** <docs/modules/*.md, TESTING_GUIDE row — or "n/a">
- **Follow-ups / known issues:** <or "none">
```

## 2026-12-22 — Docs reorganised into overview / modules / processes / testing / design / history
- **Branch:** claude/project-thread-2yu7g9
- **Modules touched:** docs only — [AUTH](modules/AUTH.md), [DASHBOARD](modules/DASHBOARD.md), [TRACKING](modules/TRACKING.md), [CUSTOM_ROUTES](modules/CUSTOM_ROUTES.md), [ENROLLMENT_REQUESTS](modules/ENROLLMENT_REQUESTS.md), [DEVELOPER_MODE](modules/DEVELOPER_MODE.md), [OPERATIONS](modules/OPERATIONS.md), [BUSES](modules/BUSES.md), [ROUTES](modules/ROUTES.md) (written), new [APP_SHELL](modules/APP_SHELL.md) and [ENROLLMENT_FORM](modules/ENROLLMENT_FORM.md)
- **What changed:**
  - Moved (with `git mv`): `guides/` → `processes/` (template → `processes/templates/MODULE_TEMPLATE.md`, `ADDING_A_TEST.md` → `testing/`); `TESTING_GUIDE.md` and `TEST_PLAN_*.md` → `testing/`; `DESIGN_TOKENS.md` and the live design language → `design/`; the finished redesign plans and the never-run stress-test plan → `history/`, each with a "Historical:" note. `QA_UPDATE_TRIGGERS.md` was folded into `processes/DOCS_RULES.md` and `testing/README.md`, then deleted.
  - New: `overview/ARCHITECTURE.md`, `overview/DATA_LAYER.md`, `processes/SETUP.md`, `processes/BRANCHING_AND_PRS.md`, `processes/DOCS_RULES.md`, `testing/README.md` (every test folder, commands, what CI runs), `design/README.md`; `docs/README.md` now lists every doc.
  - Module docs checked against the code: DASHBOARD no longer claims the dashboards return bookings/reviews; TRACKING drops the Drivers-page Location column (removed 2026-12-20) and adds the fallback map, marker glide and van icon; AUTH documents that any unrefreshable 401 ends the session and clears the cache, and the `/enrollment-form` path; CUSTOM_ROUTES documents numbered stop pins and the fit-after-open map; ENROLLMENT_REQUESTS adds the remove (`DELETE`) contract; DEVELOPER_MODE says the devkit runner is not in this repo; ROUTES was a stub and is now written; APP_SHELL and ENROLLMENT_FORM had no doc.
  - Cross-repo links are now full GitHub URLs; links to the backend's removed `PRIVATE_ROUTES.md` point at its `ADMIN.md`. `CLAUDE.md` map and rules updated ("Every change updates its docs"); `scripts/check-docs.mjs` module map and doc paths, the pre-push hook, the issue template, copilot instructions and code comments that named doc paths follow the new layout.
- **Why:** the project owner asked for module-level docs in a proper folder structure, with processes, change logging and tests documented.
- **Contract impact:** none.
- **Tests:** none — docs and comments only. `npx vitest run` and `npm run lint` re-run green.
- **Docs updated:** everything under `docs/`, `CLAUDE.md`, `README.md`, `CHANGELOG.md`.
- **Follow-ups / known issues:** the Vercel deploy steps in `processes/RELEASING.md` are still unwritten; CI runs lint + build only, not the tests.

## 2026-12-22 — Manager walk-through: live map, sign-out, alerts and micro animations
- **Branch:** claude/project-thread-x2nlcr
- **Modules touched:** [TRACKING](modules/TRACKING.md), [AUTH](modules/AUTH.md), [CUSTOM_ROUTES](modules/CUSTOM_ROUTES.md), [BUSES](modules/BUSES.md), [DASHBOARD](modules/DASHBOARD.md)
- **What changed:**
  - Live tracking: the socket re-reads the newest token on every reconnect (it used to fall back to 30 s polling every 15 minutes); the camera frames a van once instead of re-zooming on every fix; markers are kept and glide between fixes instead of blinking; with no Google key, or a refused one, the map falls back to OpenStreetMap (Leaflet) instead of "Map unavailable"; the panel shows the route's name.
  - Sign-in: any 401 a refresh can't fix (revoked session, deleted account) now ends the session and clears the cached data; signing in starts from an empty cache, so a new manager never sees the last one's rows.
  - Custom route review map waits for the route, then fits it once the dialog has opened (it used to open on central Sri Lanka); stop pins are numbered and bundled (no CDN). A live route being re-recorded keeps its name and reads "Live · re-recording".
  - Error toasts use `toast.error` and successes `toast.success` (green tick); "Checking assignment..." offers Retry when the request failed; deactivated vehicles say "Deactivated" not "inactive"; "Offline" is grey, not red; "Migration required" explains itself; the login eye icon now shows the action; the Drop journey shows its name.
  - Micro animations: button press scale, table rows easing in, live/offline dot colour fade, nav badge pop, selected-vehicle panel fade, dashboard numbers counting up. All off with reduced motion.
- **Why:** shazaan asked for a user's-eye review of the manager workflows (map wrong or not working, wrong icons) plus micro animations.
- **Contract impact:** reads the new `vehicle.routeName` on `GET /api/manager/vehicles/live` and `dropRouteName` on `GET /api/manager/vehicles` (backend change in the same session, documented in backend docs/modules/BUSES.md and REALTIME.md).
- **Tests:** ManagerTrackingPage, tracking-socket, marker-glide (new), api.auth, CustomRoutePreviewModal, ManagerCustomRoutesPage, use-count-up (new); sonner mocks forward `toast.success`/`toast.error` to the same spy.
- **Docs updated:** docs/modules/TRACKING.md, TESTING_GUIDE rows.
- **Follow-ups / known issues:** `google.maps.Marker` is deprecated (move to AdvancedMarker with a map id); the assignment switch is still off on the live server until the shuttle setup script runs and `SHUTTLE_ASSIGNMENTS_ENABLED=true` is set.

## 2026-12-22 — Remove the dead manager invite page; fix the enrollment-key browser test
- **Branch:** claude/project-thread-2yu7g9
- **Modules touched:** [AUTH](modules/AUTH.md), [BUSES](modules/BUSES.md), [ACCOUNTS](modules/ACCOUNTS.md)
- **What changed:**
  - Removed the `/activate` invite page (`ActivateAccountPage.jsx`), its route, its test, and `adminApi.validateAccountSetup` / `completeAccountSetup`. The backend no longer issues manager setup links, so nothing could reach it. An old `/activate` link now goes to the login form like any unknown path (new App test).
  - The phone-width browser test that revealed enrollment keys still looked for "Show key" on the Drivers list; keys moved into the shared service dialog on 2026-12-20. It now opens a driver's service dialog from "View details" and checks the revealed key row there. `mockManagerPortalData` serves one shuttle service and the shuttle key endpoint instead of the removed per-driver key endpoint.
  - Added component tests for the dialog's key buttons (Show/Hide, Copy, Replace key, Restore previous key), which had none.
- **Why:** dead code after the backend stopped sending invite links; a browser test checking a page that no longer has the button.
- **Contract impact:** the web admin no longer calls `POST /api/auth/account-setup/validate` or `/complete` (being removed on the backend separately). No other change.
- **Tests:** removed `src/pages/__tests__/ActivateAccountPage.test.jsx`; added `src/pages/__tests__/VehicleAssignment.key.test.jsx` and an `/activate` case in `src/__tests__/App.test.jsx`; rewrote the key case in `e2e/responsive-manager.spec.ts` (parses and lists; not run here, no Playwright browser could be downloaded).
- **Docs updated:** AUTH.md, BUSES.md, ACCOUNTS.md, CLAUDE.md, docs/README.md, DESIGN_TOKENS.md, TEST_PLAN_E2E.md, TESTING_GUIDE rows; `scripts/check-docs.mjs` drops `ActivateAccountPage`.
- **Follow-ups / known issues:** run `npm run test:e2e` where Chromium is installed to confirm the rewritten browser test.

## 2026-12-22: Live tracking no longer shows a missing speed as 0 km/h
- **Branch:** claude/project-thread-uthd8v
- **Modules touched:** live tracking ([TRACKING.md](modules/TRACKING.md))
- **What changed:** the selected vehicle's Speed reads "Not reported" when the driver app sent no speed, instead of 0 km/h. A real 0 still shows 0 km/h.
- **Why:** `Number(null)` is 0, so a van with no speed looked stopped. Pairs with the driver app now sending speed (driver-app issue #54).
- **Contract impact:** none; `speed` was already optional on `vehicle:update` and the fleet snapshot.
- **Tests:** `src/pages/__tests__/ManagerTrackingPage.test.jsx` (two cases).
- **Docs updated:** TRACKING.md, TESTING_GUIDE row.
- **Follow-ups / known issues:** none.

## 2026-12-22 — Stale docs and legacy code cleanup
- **Branch:** claude/project-thread-2yu7g9
- **Modules touched:** [ACCOUNTS](modules/ACCOUNTS.md), [BUSES](modules/BUSES.md), [DASHBOARD](modules/DASHBOARD.md), [OPERATIONS](modules/OPERATIONS.md), [ENROLLMENT_REQUESTS](modules/ENROLLMENT_REQUESTS.md), [APP_RELEASES](modules/APP_RELEASES.md), [LANDING](modules/LANDING.md)
- **What changed:**
  - Removed code nothing imported: shared `StatCard`, `ExportMenu`, `CopyField`, `StepRail` (and the three that had tests), landing `screens/play.js` (and its test block), the Vite template's `src/assets/react.svg`; unused hooks `useAppReleases`, `useAssignVehiclesToManager`, `useManagerVehicle`, `useResetVehicleAccountPassword`, the `adminApi` methods only they called (`getAppReleases`, `assignVehiclesToManager`, `getManagerVehicleById`, `resetManagerVehicleAccountPassword`) plus the never-called `getVehicleRoutes`, and query keys `qk.vehicles.byId` / `qk.appReleases.list`.
  - Removed finished or never-followed plans: `docs/PROGRESS.md`, `RESTRUCTURE_PLAN.md`, `SELF_CONTAINED_CHECKLIST.md`, `TEST_PLAN_UNIT.md`, `testing/WEB_ADMIN_HELPER_REFACTOR_PLAN.md`, `testing/WEB_ADMIN_UNIT_TEST_STRATEGY.md` (all described a `src/helpers/` tree and bus-era API names that do not exist). Moved the 13 ticked todos from `todos/active/` to `todos/complete/`.
  - Brought docs in line with the code: CLAUDE.md (page/hook lists, map), README, copilot instructions, docs index, DESIGN_TOKENS, RELEASING (Vercel, `dist/` not committed), ADDING_A_TEST/FEATURE, module template, TEST_PLAN_E2E (now the real spec list), TEST_PLAN_INTEGRATION; ACCOUNTS and BUSES rewritten for the 2026-12-20 move of enrollment keys and assignment into the shuttle-service dialog (`VehicleAssignment.jsx`), which shipped without doc updates; DASHBOARD and OPERATIONS for the rebuilt pages (no stat cards).
  - `scripts/check-docs.mjs` module map points at real files again (it still matched `ManagerBusesPage`/`use-buses`) and covers the newer module docs.
- **Why:** owner asked for stale documentation and legacy code to be cleaned up.
- **Contract impact:** none. The removed `adminApi` methods were never called; their backend endpoints are untouched.
- **Tests:** deleted `stat-card`, `export-menu`, `copy-field` tests and the `play helpers` block of `landing/__tests__/screens.test.jsx`. Not run in this session (no `node_modules`); CI runs lint and build.
- **Docs updated:** listed above; TESTING_GUIDE rows fixed (paths to moved tests, rows for removed code dropped, rows for `VehicleAssignment.test.jsx` and `use-service-keys.test.jsx`).
- **Follow-ups / known issues:** `e2e/responsive-manager.spec.ts` "revealed enrollment keys do not overflow" still looks for Show key on `/manager/accounts`, which no longer has one, so it will fail until rewritten against the service dialog. The old "Show key disabled offline for a key not yet viewed" gate did not move with the key. `ShuttleKey`'s controls have no RTL test.

## 2026-12-16: Managers see Pickup and Drop on custom routes
- **Branch:** feat/manager-pickup-drop
- **Modules touched:** custom routes, vehicles table ([CUSTOM_ROUTES.md](modules/CUSTOM_ROUTES.md))
- **What changed:** the Custom routes list labels each journey of a two-journey shuttle "Pickup" or "Drop" (desktop and mobile card); the review dialog title names the journey ("Review recorded route · Drop"); the Vehicles table shows both routes ("Pickup: ... / Drop: ...") when the shuttle has a Drop. A single-route vehicle looks exactly as before.
- **Why:** the driver app can now record Pickup and Drop separately (driver-app `90b365c`); managers confirm each one and need to tell them apart.
- **Contract impact:** none; reads `direction`, `pairedRouteId` (custom-routes list) and `dropRouteId` (vehicles list), which the backend already sends.
- **Tests:** new `lib/__tests__/journey.test.js`; additions to `ManagerCustomRoutesPage`, `CustomRoutePreviewModal`, `ManagerVehiclesPage` tests.
- **Docs updated:** CUSTOM_ROUTES.md, TESTING_GUIDE row.
- **Follow-ups / known issues:** the Vehicles table does not show the Drop route's recording progress (only its id); the live Tracking page does not label the running journey; not tried in a browser.

## 2026-12-11: The vehicle owns the organization; one way to create vehicles and drivers
- **Branch:** feature/vehicle-owns-organization
- **Modules touched:** [BUSES](modules/BUSES.md), [ACCOUNTS](modules/ACCOUNTS.md), [OPERATIONS](modules/OPERATIONS.md), [ENROLLMENT_REQUESTS](modules/ENROLLMENT_REQUESTS.md)
- **What changed:**
  - New shared `OrganizationPicker` (category, organization, inline Create new) and `lib/organization-choice.js`.
  - Vehicles: Add Vehicle drops the Vehicle ID (generated from the plate) and the Service Type; both dialogs use the picker; route lists show only routes of the vehicle's service.
  - Drivers: Add Driver drops the Organization step and picks the vehicle from the fleet instead of a typed number; Edit Driver shows the organization read-only.
  - Operations: the vehicle Edit dialog sets the organization instead of a service type.
- **Why:** creating a driver could also create a vehicle, and both forms asked for the organization, so they could disagree. The vehicle is now the single source; its service type and its driver's organization follow from it.
- **Contract impact:** matches the backend change on the same branch (`backend/docs/CHANGES.md`, 2026-12-11): `POST /api/manager/vehicle-accounts` ignores `vehicleId` and `serviceType`; `PUT /api/manager/vehicles/:id` takes `organizationId`; `POST /api/manager/drivers` needs a fleet vehicle and takes no organization; `PUT /api/vehicle/:id` refuses `serviceType`/`organization`/`vehicleId` and takes `organizationId` from a super admin.
- **Tests:** ManagerVehiclesPage, ManagerAccountsPage and OperationsPage tests updated; new `organization-picker.test.jsx`; Playwright `cross-role-onboarding`, `custom-routes` and the vehicle create mock in `e2e/helpers.ts` updated.
- **Docs updated:** BUSES.md §5a, ACCOUNTS.md, OPERATIONS.md, ENROLLMENT_REQUESTS.md, TESTING_GUIDE rows.
- **Follow-ups / known issues:** school, university and office vehicles can only take routes of their own service (existing backend rule), so a public route is no longer offered to them. Playwright `custom-routes.spec.ts` "review the route, name it and confirm" fails on main too (`getByLabel('To')` also matches "Stop 1 name"); not touched here.

## 2026-11-28 — Sessions: stop early sign-outs, send Remember me (issue #143, web part)
- **Branch:** issue/143-remember-me-sessions
- **Modules touched:** [AUTH](modules/AUTH.md)
- **What changed:**
  - Saving a profile change no longer writes page-load tokens back over rotated ones.
  - Tabs take turns refreshing (Web Locks) and never overwrite or clear tokens another tab just stored.
  - A refresh that fails because of the network or a server error no longer signs the user out.
  - Sign out now calls `POST /api/auth/logout`; login now sends `rememberMe`.
- **Why:** GitHub issue #143: manager sessions end too soon.
- **Contract impact:** login body gains `rememberMe`. The backend reads it from its own `issue/143-remember-me-sessions` change; until that is deployed it is ignored.
- **Tests:** `api.auth`, `App` and `e2e/login` tests extended.
- **Docs updated:** AUTH.md (rotation rules, session lengths, storage trade-off), TESTING_GUIDE rows.
- **Follow-ups / known issues:** the backend change (remember-me lifetimes and absolute cap, revoke on deactivation, env examples) must be deployed too. The 30/90 day window is the issue's suggestion, to be confirmed. Still one session per account.

## 2026-11-28 — Enrollments: no scrollbars on the tab row
- **Branch:** issue/144-tab-row-scrollbars
- **Modules touched:** [ENROLLMENT_REQUESTS](modules/ENROLLMENT_REQUESTS.md)
- **What changed:** the Pending / Enrolled / Declined row no longer scrolls. It drops `overflow-x-auto`, sizes to its tabs (`h-auto`) and wraps if they do not fit.
- **Why:** GitHub issue #144.
- **Contract impact:** none.
- **Tests:** new `e2e/enrollment-tabs.spec.ts`; one case added to `ManagerRequestsPage.test.jsx`.
- **Docs updated:** ENROLLMENT_REQUESTS.md, TESTING_GUIDE row.
- **Follow-ups / known issues:** none.

## 2026-11-28 — Open issues: tracking selection, favicon, login placeholder, maps key warning
- **Branch:** issue/136-141-open-fixes
- **Modules touched:** [TRACKING](modules/TRACKING.md), [AUTH](modules/AUTH.md)
- **What changed:**
  - Live tracking: clicking another van no longer snaps back to the first one (#140).
  - Favicon is the Pingo pin-and-van mark, redrawn as SVG from the driver app icon (#137).
  - Login email placeholder is `manager@pingo.lk` (#139).
  - A production build without `VITE_GOOGLE_MAPS_KEY` logs one console warning; deploy note added to README and TRACKING (#141, code and docs part only).
- **Why:** GitHub issues #137, #139, #140, #141.
- **Contract impact:** none.
- **Tests:** `use-tracking`, `LoginPage`, `App` tests extended; new `lib/__tests__/googleMaps.test.js`.
- **Docs updated:** README, TRACKING.md, TESTING_GUIDE rows.
- **Follow-ups / known issues:** #141 still needs the key set in Vercel Production and a redeploy. #138 waits on a destination for driver requests (no backend endpoint). #136 was already fixed by `f44af46`.

## 2026-10-26 — Landing: real app screens in the phone and the laptop
- **Branch:** feature/landing-journey
- **Modules touched:** [LANDING](modules/LANDING.md)
- **What changed:**
  - **The laptop shows the current PinGo portal.** Retook the four captures (overview, vehicles, drivers, enrollments) from the current portal (they showed the old TrackMe design).
  - **The phone shows the real driver app.** Ran the driver app on the web against a mocked API and captured its home, profile (enrollment key) and riders screens (`public/landing/app-*.webp`, sample data only). They replace the code-drawn map, join and riders screens. The three phone chapters are now the driver's side: "Go live.", "Share your key.", "Know your riders." The phone in the rider/driver section shows the app's home. A slow 2% push-in keeps each picture alive.
  - Removed the code-drawn screens (`MapScreen`, `EnrollScreen`, `ProfilesScreen`, `map.js`, `enroll.js`, `profiles.js`) and the maths only they used (`STOP_FRACTIONS`, `etaMinutes`, `stopsAway`, `keyReveal`, `enrollStatus`, `profileEtaMinutes`).
  - E2E: fixed three tests broken by teammates' recent landing changes (nav width, the Manager portal link in the phone menu, the iPhone badges).
- **Why:** the screens in "How it works" should be the actual app, not illustrations.
- **Contract impact:** none. **Tests:** unit suite and landing e2e updated and green; new tests for the app screens and `playShot`. **Docs updated:** `modules/LANDING.md`, `TESTING_GUIDE.md`.
- **Follow-ups:** the rider app is not in these repos, so there is no rider-side phone screen (live map, join with a key); add captures if it becomes available.

## 2026-10-25: Manager notification bell
- **Branch:** feature/account-deletion-password
- **Modules touched:** notifications (new) — [`docs/modules/NOTIFICATIONS.md`](modules/NOTIFICATIONS.md); layout (Topbar)
- **What changed:** Managers get a bell in the Topbar with an unread badge and a panel of their notices (a rider left or came back because of an account deletion), live over Socket.IO with a 60 s poll fallback; open marks read, "Mark all read". Super-admins get no bell.
- **Why:** passenger issues #58/#59: the manager must be told when a rider deletes their account or keeps it.
- **Tests:** notification-bell (7), use-manager-notifications (5), Topbar (+1).
- **Docs updated:** NOTIFICATIONS.md (new), README.md, TESTING_GUIDE.md.
- **Follow-ups / known issues:** none.

## 2026-10-19 — Manager portal link on the landing nav; driver password in the Drivers directory
- **Branch:** feat/manager-portal-nav-main (rebased onto origin/main)
- **Modules touched:** [LANDING](modules/LANDING.md), [ACCOUNTS](modules/ACCOUNTS.md)
- **What changed:**
  - Landing nav: "Manager portal" pill beside "Get the app" (desktop) and "Visit manager portal" in the phone menu, both to `/manager/dashboard` (dashboard if signed in, else login).
  - Drivers page: a Password column / card block with per-row Show, Copy, Hide. One audited read per reveal, kept in page state only.
- **Why:** managers could see a driver's email but not the password to hand over; the portal had no way in from the public page's nav.
- **Contract impact:** none (uses the existing password-reveal endpoint).
- **Tests:** `LandingNav` and `ManagerAccountsPage` unit tests added.
- **Docs updated:** LANDING, ACCOUNTS, TESTING_GUIDE row.
- **Follow-ups / known issues:** the landing footer sentence/test about "sign in only in the footer" now means the *link named sign in*.

## 2026-10-18 — Tracking map: vehicle icon turned to its heading
- **Branch:** feature/live-map-markers
- **Modules touched:** [TRACKING](modules/TRACKING.md)
- **What changed:** the manager fleet map draws each vehicle as a white passenger van seen
  from above (`lib/vehicle-icon.js`) turned to the driver's GPS heading instead of a circle. It
  keeps the last direction while parked; the van's outline keeps the live / stale / offline colour; the
  selected vehicle is drawn larger. Click-to-select is unchanged.
- **Why:** vehicles read as dots; the passenger app got the same vehicle image at the same time.
- **Contract impact:** none. `location.heading` was already in the tracking payload; the driver
  app now fills it (driver-app `feature/live-map-markers`).
- **Tests:** `ManagerTrackingPage.test.jsx` (icon url/size/anchor, rotation, last heading kept,
  north by default; core mock gains Size and Point), new `lib/__tests__/vehicle-icon.test.js`.
- **Docs updated:** TRACKING.md gotchas, TESTING_GUIDE rows.
- **Follow-ups / known issues:** rotation can only be seen with a moving driver.

## 2026-10-16 — shadcn charts with load animation; super admin pages trimmed
- **Branch:** claude/overview-charts-superadmin
- **Modules touched:** [DASHBOARD](modules/DASHBOARD.md), [ACCOUNTS](modules/ACCOUNTS.md), [OPERATIONS](modules/OPERATIONS.md), [ROUTES](modules/ROUTES.md), [APP_RELEASES](modules/APP_RELEASES.md)
- **What changed:**
  - Added the shadcn `chart` primitive (`ui/chart.jsx`, recharts). The manager Payments preview now uses it: a grouped monthly bar chart and a horizontal expense breakdown. Charts sit behind a skeleton and then mount, so the bars grow in; reduced motion skips both (`hooks/use-chart-ready.js`).
  - Super admin Dashboard: one Fleet card (managers, active, inactive and pending only when above zero), an animated "Vehicles by manager" chart from the operations endpoint, and a "Waiting for approval" list. The old "Active Routes" table (it listed managers and printed "Unnamed" and "0 vehicles"), bookings, rating, snapshot and analytics placeholder are removed. Shared `SummaryCard` also drives the manager overview.
  - Managers: no stat cards or subtitle; Edit, Activate/Deactivate and Delete are in a row menu next to View.
  - Operations: vehicle requests come first; no stat cards, bookings, revenue or rating; request types and activity use plain words (`lib/labels.js`); the developer note under the audit log is gone.
  - Routes: titled "Routes"; Create route is a dialog opened from the header; province rows hide "No manager assigned"; "1 route" singular.
  - App releases: history first, new release in a dialog, one line per build (version, build, mandatory), no repo-workflow hint in the UI.
  - Enrollment form: one line under the title replaces the banner; no raw field keys or form version.
- **Why:** super admin portal cleanup from the page audit.
- **Contract impact:** none.
- **Tests:** unit tests rewritten for DashboardPage, ManagersPage, OperationsPage, RoutesPage, AppReleasesPage, EnrollmentFormPage, ManagerDashboardPage; new `lib/labels` tests.
- **Docs updated:** this entry.
- **Follow-ups / known issues:** the "Columns" button on every table and the shell (breadcrumb, ⌘K search, duplicate sign out) are unchanged. Route IDs are still typed by hand. The Payments charts use sample data.

## 2026-10-16 — Manager pages cleanup: tracking, drivers, enrollments, settings
- **Branch:** claude/manager-pages-cleanup
- **Modules touched:** [TRACKING](modules/TRACKING.md), [BUSES](modules/BUSES.md), [ENROLLMENT_REQUESTS](modules/ENROLLMENT_REQUESTS.md), [SETTINGS](modules/SETTINGS.md)
- **What changed:**
  - Live tracking: removed the duplicate vehicle dropdown and the floating socket badge, shortened the list heading, moved coordinates into a tooltip on "Last position", and replaced the "set VITE_GOOGLE_MAPS_KEY" message with a neutral "Map unavailable".
  - Drivers: removed the stat cards and the card heading/subtitle, folded Driver ID and phone under the driver name, dropped the Email and Phone columns (still in Edit driver). Status and the actions menu fit at 1440px again.
  - Enrollments: no per-tab subtitle, one Driver column (name with ID), contact details under the rider's name, the "queue as of" chip and offline note only show when offline.
  - Settings (both roles): one Account card with a Password row; the "Coming soon" roadmap card and subtitle are gone.
  - Vehicles empty cells go back to words ("Unassigned", "None", "Not set"); the UI avoids em dashes.
- **Why:** manager portal cleanup from the page audit.
- **Contract impact:** none.
- **Tests:** `ManagerTrackingPage`, `ManagerAccountsPage`, `ManagerRequestsPage`, `ManagerSettingsPage`, `SettingsPage` unit tests updated.
- **Docs updated:** this entry.
- **Follow-ups / known issues:** the socket-disconnected banner on Live tracking is unchanged. Add and Edit driver are still two different forms, and "View password" is unchanged.

## 2026-10-16 — Manager overview rebuilt; Vehicles page trimmed
- **Branch:** claude/magical-goldberg-47veeb
- **Modules touched:** [DASHBOARD](modules/DASHBOARD.md), [BUSES](modules/BUSES.md)
- **What changed:**
  - Manager Overview: the three stat cards are one Vehicles card (total, active, pending hidden at zero); the page description is gone. Two thirds is a Payments "Coming soon" preview (sample monthly received/expenses chart and expense breakdown, amounts masked until the eye button is pressed); one third lists vehicles on a journey, each linking to Live tracking with that vehicle selected.
  - Vehicles page: title is "Vehicles" with no subtitle, the repeated stat cards are removed, each row shows the vehicle name with its plate beneath (Vehicle ID moved to a read-only field in the edit dialog), Edit and "Delete Req" are icon buttons with tooltips, service is sentence case.
  - Add Vehicle is one step and collects vehicle details only; it points to the Drivers page for drivers.
- **Why:** cleanup of the manager portal from the page audit.
- **Contract impact:** none. The overview now also reads `GET /api/manager/vehicles/live`.
- **Tests:** `ManagerDashboardPage` and `ManagerVehiclesPage` unit tests rewritten; `e2e/custom-routes.spec.ts` and `e2e/cross-role-onboarding.spec.ts` updated for the single-step dialog.
- **Docs updated:** DASHBOARD.md, BUSES.md, this entry.
- **Follow-ups / known issues:** picking an existing driver while creating a vehicle needs a backend change (`POST /api/manager/vehicle-accounts` and the approval handler have no `driverId`, and no endpoint assigns an existing driver to a vehicle). Payments is sample data until a payments API exists. `e2e/responsive-manager.spec.ts` tracking cases fail without a backend (websocket console error), same as before this change.

## 2026-10-16 — Renamed TrackMe to Pingo; landing offers both apps as direct downloads
- **Branch:** feat/pingo-rename
- **Modules touched:** [LANDING](modules/LANDING.md), [APP_RELEASES](modules/APP_RELEASES.md)
- **What changed:**
  - User-facing "TrackMe" is now "Pingo": page title/meta, sidebar wordmarks (PINGO ADMIN / PINGO MGR), login, activation and password-reset text, access-denied message. Test emails (`@trackme.com`), storage keys, repo names and the privacy URL are unchanged.
  - Landing "Rider or driver?": the "Coming soon" badges are gone. The rider half shows a Rider app download, the driver half a Driver app download above the email form; each half also has an iPhone badge that links to a registered iOS release (e.g. TestFlight URL via the Releases page) and says "Coming soon" until one exists. `APP_LINKS` defaults Android to the bundled APKs and a registered release overrides them.
- **Why:** the brand is Pingo (pingo.lk) and both apps are ready to download.
- **Contract impact:** none.
- **Tests:** `JoinSection`, `LandingPage`, `useAppDownloadLinks` unit tests and `e2e/landing.spec.ts` updated; wordmark and message tests renamed.
- **Docs updated:** this entry.
- **Follow-ups / known issues:** no iOS build exists in the repos yet; register the TestFlight URLs for rider and driver on the Releases page (platform iOS) and the badges go live.

## 2026-10-14 — Landing page: new nav, phone-first motion, copy cuts, download area; tests brought up to date
- **Branch:** feature/landing-journey
- **Modules touched:** [LANDING](modules/LANDING.md)
- **What changed:**
  - **New nav.** A slimmer floating pill with a glint of mint running round its edge, a live dot on the "P" mark, four section ticks, a scroll-progress line along its bottom edge, and one button, "Get the app". It slides away on the way down and back on the way up. The spinning badge ring, the "Manager sign in" button (it stays in the footer) and the "Why Pingo" link are gone. On a phone a round button opens a full-screen menu out of its corner.
  - **Phones get motion.** "How it works" is now pinned and played by scrolling on phones too (device above its copy, swaying between chapters; 4.8 screens instead of 6.5; the phone drawn at a fixed width and scaled). The three points' drawings play as their cards scroll through (road, key, bars) and the titles slide in. In "Rider or driver?" the question's words rise from behind masks, the halves come up one after the other and a phone climbs inside a sky-blue arch under the rider's badges.
  - **Bug fix: the story started too early on phones.** The hero is rebuilt on a phone after it measures its headline, which put it after the story in ScrollTrigger's measuring order; the story was measured before the hero's pin existed. Both triggers now carry a `refreshPriority` (hero 2, story 1).
  - **Less to read.** Removed the hero line, the "Scroll" word, the point descriptions, the story step descriptions, "Get started" and "Pick the one that is you.", and the two panel descriptions. The shuttle countdown (`LiveEta`, `eta.js`) is removed.
  - **No hover colour changes** (points no longer turn dark, no pointer glow, no button colour swaps, no widening panel). 01 and 02 are now big solid sky-blue numerals. The rider half is a download area: two badges and a phone showing the live map.
  - **Footer:** the wordmark's line is taller and has room beneath it so the tail of the "g" is not cut off.
  - **Bug fix (production only): every pinned scroll animation was dead on the deployed site.** `setupGsap()` ran from `MotionProvider`'s effect, which runs after its children's, so the hero and story created their ScrollTriggers before the plugin was registered; React's dev-only double effect hid it. GSAP now registers when `gsapSetup.js` is imported (regression test `gsapSetup.test.js`).
  - **New hero: the word PINGO with the film showing through its letters.** After the opening the page is only the nav, the frame and the word, which drops in slowly from the top (about 3.6s, no bounce, with depth). Scrolling grows the word and opens a circle of film from the middle, then the words arrive (question, buttons, drifting words, "Right here."). The buttons are hidden until the film brings them in (the nav keeps "Get the app"). One line on a phone too. The film is longer (4.6 screens, 3.6 on a phone) and the scrub lag doubled so it all moves more slowly. The nav's "P" tile is now a rounded square.

  - Removed dead code: `Badge`, `LiveEta`, `eta`, `buildStackedPlay`, `STACK_TILT`, the `l-spot` / `l-outline-ink` / `l-badge-idle` CSS.
- **Why:** feedback that the nav did not look right live, the sections were too wordy and plain, 01/02 were hard to see, and the phone version felt stale when scrolling.
- **Contract impact:** none.
- **Tests:** unit suite brought up to date and green (94 files, 1188 tests): `LandingNav` (rewritten, adds the phone menu), `JoinSection` (rewritten), `ScrollStory` (phone film, reduced-motion stack), `storyFilm` (curtain length, compact sides, refresh priority), `Hero`, `Footer`, `LandingPage`, `TabEdge`, `Loader`, `chapterMath`; new `WhatSection.test.jsx`; deleted `Badge`, `LiveEta`, `eta` tests and the stacked-phone tests. `e2e/landing.spec.ts` updated and run. `npm run lint` 0 errors (28 baseline warnings); `npm run build` and `check:landing-budget` 74.3 KB of 120 KB.
- **Docs updated:** `modules/LANDING.md`, `TESTING_GUIDE.md`.
- **Follow-ups / known issues:**
  - Pinned scrolling, the curtain and the address-bar resize still need a look on a real iPhone and a mid-range Android.
  - The hero footage shows a real operator's livery ("OMNIRIDE"): confirm the rights before launch.
  - Portal screenshots in the laptop still say "TRACKME MGR": retake once the portal is renamed.
  - Download buttons say "Coming soon" until a release is registered; the driver email form has no backend endpoint yet.

## 2026-10-03 — App release registration + live download links on the landing page
- **Branch:** feature/app-release-version-control
- **Modules touched:** [APP_RELEASES](modules/APP_RELEASES.md) (new), [LANDING](modules/LANDING.md)
  (one-line cross-reference only — the redesigned landing page itself is untouched)
- **What changed:**
  - New super-admin page at `/releases` (flat route, matching this branch's `/dashboard`-style
    routing): register a driver/rider app build (platform, version, versionCode, downloadUrl,
    release notes, mandatory flag) and Retract/Reactivate a registered build. New
    `src/hooks/use-app-releases.js`, `qk.appReleases` in `src/lib/queryKeys.js`, and four new
    `adminApi` functions in `src/api.js`.
  - "Releases" added to `SUPER_ADMIN_NAV` (`AppShell.jsx`) and `ROUTE_LABELS` (`Topbar.jsx`); not
    offered to managers.
  - The public landing page's rider store buttons (`JoinSection.jsx`) now resolve real download
    links from `GET /api/app-releases/latest` via a new `useAppDownloadLinks.js` hook, falling
    back to the existing static `APP_LINKS`/"Coming soon" state on any failure. A new one-line
    direct-download link appears in the driver panel (below the unchanged `LeadForm` CTA) once a
    driver android build exists. This hook deliberately calls `fetch` directly instead of going
    through `adminApi`, since it runs on the signed-out public page against a public endpoint —
    see `APP_RELEASES.md` §4.
  - **The landing page's visual design, layout and all other content are untouched** — this work
    was additive only, on top of the `feature/landing-page` redesign already on `main`.
  - `public/downloads/driver-app-1.0.0.apk` and `public/downloads/rider-app-1.0.0.apk` committed
    as the first real binaries (not yet registered via the new page).
- **Why:** the backend's app-release-registry endpoints (see `APP_RELEASES.md` §4) needed a
  super-admin UI to register builds, and the landing page needed to show real download links
  instead of a permanent "Coming soon" placeholder.
- **Contract impact:** `GET /api/app-releases`, `GET /api/app-releases/latest`,
  `GET /api/app-releases/history`, `POST /api/app-releases`, `PATCH /api/app-releases/:id` — all
  assumed to exist per the brief; being built in the backend repo.
- **Tests:** `src/pages/releases/__tests__/AppReleasesPage.test.jsx` (new),
  `src/pages/landing/__tests__/useAppDownloadLinks.test.js` (new),
  `src/pages/landing/__tests__/JoinSection.test.jsx` (new), `src/__tests__/App.test.jsx` (+2
  `/releases` role-gating cases), `src/layout/__tests__/AppShell.test.jsx` (+1 nav case),
  `src/layout/__tests__/Topbar.test.jsx` (+1 breadcrumb case).
- **Docs updated:** this entry, `modules/APP_RELEASES.md` (new), `modules/LANDING.md`
  (cross-reference only), `docs/README.md`, `TESTING_GUIDE.md`.
- **Follow-ups / known issues:**
  - Neither the driver-1.0.0 nor rider-1.0.0 APK is registered yet via `/releases` — the backend
    contract is assumed, not yet verified against a live server.
  - No iOS driver flow exists on the landing page, so only the android driver/rider lookups are
    wired; `riderIos` stays on the static `APP_LINKS.ios` placeholder.
  - A visitor already on `/` when a release is retracted keeps the old link until they reload —
    no client-side invalidation on the public page.

## 2026-10-13 — Landing page: renamed Pingo, curtain scroll, slower story, premium join section
- **Branch:** feature/landing-journey
- **Modules touched:** [LANDING](modules/LANDING.md)
- **What changed:**
  - **The site is renamed Pingo** (nav, badge ring, loader, footer wordmark, page title, nav link "Why Pingo"). The brand tile is a "P".
  - **Curtain scroll.** The hero stays pinned while the paper section slides up over it, and the story stays pinned while the
    "Rider or driver?" section slides up over it. The covered scene recedes (smaller, rounded corners, dimmer).
  - **The tab edge now flattens** as the next section arrives, ending as a straight line (and it is taller: 32px, 20px on a phone).
  - **The story's chapter swaps are slower and smoother:** 6.5 screens of scrolling instead of 5, a longer glide, a longer scrub lag,
    softer easing.
  - **The three points are a measured grid** with crosshairs, a small drawing in each cell, and a cell that turns dark on hover.
  - **"Rider or driver?" is one drawn spread** on paper: crosshair grid, ghost numbers, a pointer-following glow; ink buttons; the
    email form restyled for paper. (It was two coloured boxes.)
  - **Footer:** "Pingo" wordmark, paper tab on top, the "g" no longer clipped.
  - **Mobile:** the hairline frame no longer cuts through the headline; the curtain and the points grid were checked at 390px.
- **Why:** feedback that the seam did not flatten, the scroll should layer sections like a curtain, the chapter swaps felt too quick, the
  three points and the rider/driver choice looked like stacked boxes, and the product is now called Pingo.
- **Contract impact:** none.
- **Tests:** **not run and not updated**, on request (front-end only). Several suites and e2e specs are now stale; see the status note
  in `modules/LANDING.md` section 6. Lint was clean; the dev server renders without errors.
- **Docs updated:** this entry, `modules/LANDING.md`.
- **Follow-ups / known issues:**
  - **Update and run the tests** (list in LANDING.md section 6) before this is committed.
  - The manager portal and the captures of it inside the laptop still say TrackMe; rename the portal, then re-take
    `public/landing/portal-*.jpg`.
  - The curtain is built on pin lengths and a CSS variable; check it on a real iPhone and Android (address-bar resizing re-measures
    pinned scenes).

## 2026-10-13 — Landing page: HD video and no side bar
- **Branch:** feature/landing-journey
- **Modules touched:** [LANDING](modules/LANDING.md)
- **What changed:**
  - **The hero video is now real HD.** The first version was a real-time screen recording of the playing clip
    at 720p, which dropped frames and looked soft. It is now re-encoded frame by frame from the 4K original
    (WebCodecs, H.264 High) at **1920x1080, 5 Mbps (9 MB)**, checked 1:1 against the original (lettering, window
    frames and grass all hold up; 4.2 Mbps visibly softened the grass).
  - **Phones get their own cut.** An upright phone now plays a **810x1440 portrait cut, 3.4 Mbps (6 MB)**, taken from the
    4K frame by a virtual camera that follows the bus, instead of a thin slice of the wide clip stretched to
    fit. A phone on its side, a tablet in landscape and every desktop get the wide cut. The clip is chosen by the
    screen's shape (`pickClip`).
  - Posters (shown while the video loads) and stills (for reduced motion) are WebP, from the same footage.
  - **The track bar down the left side is gone** (the route line with the little shuttle). Its stop counter
    ("02 / 04 ...") went with it, as it hung off the line. `RouteRail`, `journey.js` and their tests are removed.
- **Why:** the video looked bad at the size people actually see it, and the side line was clutter.
- **Contract impact:** none.
- **Tests:** `heroVideo`, `HeroFilm`, `Hero` updated for the two clips; the route rail and journey suites removed; browser tests now
  check the clips are really served at HD sizes, that a phone gets the portrait cut and a phone on its side the
  wide one, and that nothing is fixed to the left edge of the screen. Vitest 1185 passed, Playwright 133 passed (one full run right after a production build had 9 failures in
  unrelated specs that all passed alone and in two further full runs: dev-server contention), lint 0 errors (28
  warnings, unchanged), landing chunk 71.6 KB gzipped of 120 KB.
- **Docs updated:** this entry, `modules/LANDING.md`, `TESTING_GUIDE.md`.
- **Follow-ups / known issues:**
  - The video files total ~15 MB (9 + 6): a visitor downloads only the one for their screen. Still worth a look at a
    slow connection; the poster covers the load.
  - Same footage caveat as before: it shows a real operator's livery, so confirm the rights.

## 2026-10-13 — Landing page: the film in the hero, a new palette, tabbed seams, finale and phones (stages 5 to 7)
- **Branch:** feature/landing-journey
- **Modules touched:** [LANDING](modules/LANDING.md)
- **What changed:**
  - **The supplied clip is now the hero's picture.** A daylight shot of a bus coming through a junction plays
    inside the opening window (muted, looping, paused when off screen). The scene starts *slid* so the bus is
    under the little window, then slides home as the window opens and pushes in a touch. Two files are
    served (1280x720, 3.4 MB; 854x480, 1.5 MB for phones) plus a poster; reduced motion gets the poster only.
    The coded night road stays as the fallback (`HERO_VIDEO = null`).
  - **New palette, drawn from the film:** deep blue-green ink (`#08161f`), sunlit paper (`#f3f0e5`), sky blue
    (`#1d56b0`, replaces the teal-green "petrol"), and the same mint for live things. Device screens, the
    loader, the rail and every gradient follow.
  - **Tabbed seams** between sections, like the reference site: the section above steps down a little in the
    middle on soft S-shaped shoulders (`TabEdge`). Three of them: over the paper section, over the story, over
    the join section. "Rider or driver?" now sits on a paper band.
  - **A floating glass nav pill** replaces the full-width bar (brand, three links, one filled sign-in button).
  - **Stage 5 detail:** the join panels open through a circle that grows from the question; the footer is a
    finale where a circle of sky opens from the bottom edge and the giant wordmark fills in left to right,
    both finishing at the very bottom of the page; a stop counter ("02 / 04  How it works") rides under the
    route rail; a ring cursor trails the mouse and swells over anything pressable (mouse only).
  - **Stage 6, phones:** each chapter now plays as it scrolls in (title words rise from masks, the device slides
    in from its side and settles at its lean, the phone's own scene scrubs); the hero film is 1.7 screens on a
    phone instead of 2.2; the opening window on a phone is placed in the *measured* gap between the nav and the
    headline; the hero has short-screen variants for 320x640; touch targets and contrast checked.
  - **Found and fixed by the audit:** on a 320x640 phone the headline's first line slid under the nav and the
    window covered the countdown; a strip beside the sliding scene went untinted; low-contrast text on the sky
    panel (4.1:1, now 5.3:1).
  - New: `HeroFilm`, `heroVideo.js`, `TabEdge`, `Footer`, `Cursor`. Changed: `Hero`, `LandingNav`, `RouteRail`,
    `JoinSection`, `WhatSection`, `ScrollStory`, `storyFilm.js`, `roadScene.js`, the palette in `landing.css`
    and `tailwind.config.cjs` (`l-petrol` is now `l-sky`).
- **Why:** stages 5 to 7 of rebuilding the landing page to an award-site standard, with the team's own footage
  and a palette that suits it, and a phone experience that is designed rather than shrunk.
- **Contract impact:** none.
- **Tests:** new `heroVideo`, `HeroFilm`, `TabEdge`, `LandingNav`, `Footer`, `Cursor` suites; `Hero`, `roadScene`,
  `RouteRail`, `JoinSection`, `LandingPage`, `ScrollStory`, `storyFilm` extended; jsdom media stubs added to
  `src/test/setup.js`; `e2e/landing.spec.ts` loses the night-road canvas tests (replaced by clip tests) and gains
  the look, cursor, wipes/finale, phone and six-width layout audits. Vitest 1191 passed, Playwright 135 passed,
  lint 0 errors (28 warnings, unchanged), landing chunk 72.4 KB gzipped of 120 KB.
- **Docs updated:** this entry, `modules/LANDING.md` (key files, data flow, sections 5, 6, 7), `TESTING_GUIDE.md`.
- **Follow-ups / known issues:**
  - **Confirm the footage may be used.** The bus is clearly marked "OMNIRIDE" with a phone number (a real US
    transit service). Free stock licences usually allow commercial use but not implying endorsement. Swapping
    the clip is a one-object change in `config.js`.
  - **Test on a real iPhone and a mid-range Android.** Everything here was verified in desktop Chrome and its
    phone emulation; pinned scenes, autoplay (Low Power Mode blocks it, the poster then shows) and the address
    bar behave differently on real devices.
  - The clip and poster add ~5 MB of static files. Fine on desktop; phones get the 1.5 MB one.
  - The pull request for `feature/landing-journey` has not been opened, so none of this is on `main`.
  - Still open from before: the driver email endpoint, the live download links, Vercel Git LFS.

## 2026-10-13 — Landing page: "How it works" becomes a scroll-played film (stage 4)
- **Branch:** feature/landing-journey
- **Modules touched:** [LANDING](modules/LANDING.md)
- **What changed:**
  - **"How it works" is now one pinned film, played by scrolling** (ScrollTrigger, `scrub: 0.7`, five screens
    of scroll for four chapters). It replaces the old sticky section that swapped each step on a CSS
    transition. A phone rests on one side with its chapter's copy on the other; at each boundary the phone
    glides across (leaning into the move), the old title lifts away, the screen changes and the new title
    rises from behind its word masks. At the last boundary the phone dissolves and a laptop takes its place.
  - **The screens now play as you scroll** instead of looping on their own: the shuttle drives its route
    with the driven part lit, stops light as it passes and the arrival time falls from 4 min to "Here"; the
    driver key is typed one character at a time, the button is pressed, and the screen settles on "Waiting for
    approval"; riders arrive one by one and the second rider's shuttle closes in; the manager's portal pages
    change and the chapter ends on a "Join request approved" toast (the manager side of the chapter before).
  - Each chapter has a giant outlined number behind its copy, a "01 / 04" counter and a progress bar that
    fills while the chapter plays. A soft teal glow follows the device.
  - **Below `lg` (phones, tablets) nothing is pinned.** Each phone plays its own scene as it scrolls through
    view, so mobile keeps its life (the map marker used to loop by itself) without a pin. Stage 6 is still the
    place for a purpose-built phone choreography.
  - **Reduced motion** gets plain chapters, no pin: stacked on a phone, alternating two-column rows on a wide
    screen. Every screen rests on its finished state, so a static render is already complete.
  - **Small windows fixed on the way:** the phone's width is now capped by the stage height (it ran off the
    bottom at 1280x720) and the laptop by half the window (it was cropped at 1024px wide).
  - New: `chapterMath.js` (the film's numbers), `storyFilm.js` (the timeline), a pure scene module per screen
    (`screens/map.js`, `enroll.js`, `profiles.js`, `portal.js`, `play.js`). Removed: `sectionProgress`, the two
    CSS transition helpers (`.l-device-move`, `.l-step-text`) and the screens' looping animations.
- **Why:** stage 4 of rebuilding the landing page to an award-site standard. The reference sites tell their
  story in pinned, scroll-tied scenes; this is ours, built from the product's own screens and flow
  (see the track, join, manage journey) rather than copied.
- **Contract impact:** none.
- **Tests:** new `chapterMath`, `screens`, `storyFilm` (the **real GSAP timeline** driven by hand in jsdom,
  including playing backwards) and `ScrollStory` suites; `story` loses `sectionProgress`; `e2e/landing.spec.ts`
  gains a story-film describe (pin, one chapter at a time, glide, countdown, typing, laptop swap, backwards,
  two small window sizes) and a without-the-film describe, and its old step helper now scrolls along the
  film's timeline. Vitest 1081 passed, Playwright 90 passed, lint 0 errors (28 warnings, unchanged), landing
  chunk 70.8 KB gzipped of 120 KB.
- **Docs updated:** this entry, `modules/LANDING.md` (key files, data flow, sections 5, 6, 7),
  `TESTING_GUIDE.md`.
- **Follow-ups / known issues:**
  - Not built yet (stages 5 to 7): circle wipes between sections, the stop counter and glass pill nav, cursor
    details and the finale; a dedicated phone choreography; the final quality pass.
  - The two pinned scenes (hero 2.2 screens, story 5 screens) add up to a lot of scrolling on a desktop.
    Worth a look once all stages are in: the story's `STORY_SCREENS` is a single constant in `chapterMath.js`.
  - Still open from before: the driver email endpoint, the live download links, Vercel Git LFS.

## 2026-10-13 — Landing page: the hero becomes a scroll-played film (stage 3)
- **Branch:** feature/landing-journey
- **Modules touched:** [LANDING](modules/LANDING.md)
- **What changed:**
  - **The hero is now a short film played by scrolling.** The stage is pinned for ~2.2 screens
    (ScrollTrigger, `scrub: 0.6`). It opens as a dark frame with the question "Where's the shuttle?" and a
    small circular window around the shuttle; scrolling grows the window until it fills the screen, the
    question lifts away, and the answer "Right here." rises in from behind masks, with the question left as a
    small label. The camera pushes in as it opens, the frame fades, then the pin releases and the paper
    section slides over. The countdown and both buttons are visible from the first frame.
  - **The road reacts to scroll:** it rushes faster the faster you scroll, then eases back.
  - **Rotating badge** in the nav (the brand mark with a ring of text that turns with scroll and slowly on its
    own). **Frame** inset below the nav. The countdown pill now reads "Shuttle A" (the headline owns "Right
    here.").
  - Lane dashes fade near the camera so one passing never flashes a harsh bar.
  - Reduced motion gets the finished frame (window open, answer shown, nothing pinned).
  - New: `heroWindow()` (geometry), `useViewportSize` (steady through a phone's address bar), `Badge`.
- **Why:** stage 3 of rebuilding the landing page to an award-site standard. The reference's signature is a
  scroll-driven opening where a shape opens onto the scene; this is our version, built around the shuttle and
  the product's own question and answer rather than copied.
- **Bug found and fixed on the way:** Lenis measured the page before the hero's pin added its scroll distance,
  so it believed the page ~2000px shorter than it is: nav glides stopped short and the bottom could not be
  reached by wheel. Fixed by making Lenis re-measure on every ScrollTrigger refresh. A browser test now wheels
  to the very end of the page.
- **Contract impact:** none.
- **Tests:** new `Hero`, `Badge`, `useViewportSize` suites; `roadScene` gains `heroWindow` cases; `MotionProvider`
  gains the re-measure cases; `LiveEta` wording; `e2e/landing.spec.ts` gains the hero film specs and the
  reach-the-bottom spec. Vitest 1004 passed, Playwright 77 passed, lint 0 errors (28 warnings, unchanged),
  landing chunk 68.1 KB gzipped of 120 KB.
- **Docs updated:** this entry, `modules/LANDING.md` (key files, sections 5, 6, 7), `TESTING_GUIDE.md`.
- **Follow-ups / known issues:**
  - Not built yet (stages 4 to 6): the pinned journey scenes for "How it works", circle wipes between
    sections, the stop counter and glass pill nav, and the dedicated phone choreography.
  - The film is pinned for ~2 screens on phones too. It works there (tested at 390x844), but stage 6 should
    review how much scroll that costs a visitor on a small screen.
  - Still open from before: the driver email endpoint, the live download links, Vercel Git LFS.

## 2026-10-13 — Landing page: motion foundation (smooth scroll, opening, tooling)
- **Branch:** feature/landing-journey
- **Modules touched:** [LANDING](modules/LANDING.md)
- **What changed:**
  - **Added `gsap` and `lenis`** (landing chunk only). Lenis is MIT. GSAP's standard no-charge licence covers
    commercial websites and was read from gsap.com/standard-license before adopting it. The portal's main
    bundle contains neither.
  - **Smooth, inertial scrolling** (`MotionProvider`): Lenis driven from the GSAP ticker so ScrollTrigger stays
    in step, with in-page `#anchor` links gliding to their sections. Off for `prefers-reduced-motion` and where
    animation is unavailable; touch devices keep native scrolling.
  - **The opening** (`Loader`): a route draws itself under the wordmark while a 000-100 counter runs, then the
    page opens through a circle that grows from where the shuttle sits. Plays once per session, skipped for
    reduced motion, locks scrolling while it plays, capped at 3.6s. The hero's own entrance waits for it.
  - **Tooling for the next stages:** `gsapSetup` (one registration point, named eases), `useGsapContext` (animation
    code that reverts itself on unmount), a motion context (`useMotion`).
  - **Size budget:** `scripts/check-landing-budget.mjs` + `npm run check:landing-budget`. The landing chunk went
    from ~14 KB to ~66 KB gzipped; the limit is 120 KB.
- **Why:** step one of rebuilding the landing page to an award-site standard, modelled on the techniques of two
  reference sites (scroll-driven sequences, inertia scrolling, shapes as transitions). This stage adds the
  engine only; the hero, scenes and transitions come next.
- **Contract impact:** none. No API calls added.
- **Tests:** new `intro`, `MotionProvider`, `Loader`, `LandingIntro` suites; `e2e/landing.spec.ts` gains the
  opening and smooth-scrolling specs and now starts every other spec as a returning visitor. Vitest 961 passed,
  Playwright 69 passed, lint 0 errors (28 warnings, unchanged), build passes, landing chunk 65.8 KB gzipped.
- **Docs updated:** this entry, `modules/LANDING.md` (key files, sections 5, 6 and 7), `TESTING_GUIDE.md`.
- **Follow-ups / known issues:**
  - `check:landing-budget` is not wired into `.github/workflows/ci.yml`; adding it is a team decision.
  - The pinned, scroll-scrubbed scenes, circle wipes between sections, the rotating badge and the mobile
    choreography are not built yet (stages 3 to 6 of the plan).
  - Everything from the earlier redesign still stands and is unchanged: the driver email endpoint, the live
    download links (backend, `VITE_API_URL`, release registered) and Vercel Git LFS are still open.

## 2026-10-09 — Landing page redesigned: editorial look, coded hero, less copy
- **Branch:** feature/landing-redesign
- **Modules touched:** [LANDING](modules/LANDING.md)
- **What changed:**
  - **New visual direction.** The first version was called out for looking AI-made (glow blobs,
    frosted-glass cards, gradient text, icon-in-a-box grid, paragraphs of copy). It is now editorial:
    huge type, a warm paper section between dark ones, flat petrol and ink panels, one bright teal kept
    for live things. Most of the copy is gone.
  - **Hero:** headline "Where's the shuttle?" answered by a live countdown pill ("Right here. 3:57 to
    your stop"). The backdrop is a **night road drawn live on a canvas in code** (`NightRoad.jsx`,
    `roadScene.js`): perspective road, skyline, streaming lane lines and lamps, oncoming headlights, and a
    shuttle with a tracking reticle. Original artwork, no video file. `HERO_VIDEO` still works if real
    footage is wanted later.
  - **Statement** (`ScrubText`): one big sentence that lights up word by word as you scroll, then three
    short points, replacing the four-card bento grid. Overlaps the hero with rounded corners.
  - **How it works:** same sticky phone swap and laptop, with much shorter copy and slow-turning rings
    instead of a glow.
  - **Rider or driver:** two full-width panels (petrol and ink) that widen under the pointer on desktop.
  - **Footer:** a giant outlined wordmark. **Nav:** underlines the section you are in; the route rail no
    longer names stops (it overlapped content).
  - Removed `RouteCanvas.jsx` and `MiniRoute.jsx`.
  - `tailwind.config.cjs` gains `l-ink`, `l-bone`, `l-petrol`, `l-teal`; `src/test/setup.js` stubs canvas.
- **Why:** team lead feedback: "it looks AI", add a hero video / motion graphics, less text, keep the app
  transition showing features and the rider-or-driver section, and the domain is arriving soon.
- **Contract impact:** none. Still no API calls beyond the existing download-link lookup.
- **Tests:** new `roadScene`, `NightRoad`, `scrub`, `ScrubText`, `eta`, `LiveEta` suites; `LandingPage`,
  `JoinSection` and `App` tests updated for the new copy; `e2e/landing.spec.ts` extended (canvas painted
  and moving, reduced-motion still frame, countdown, scrubbed statement, nav current section).
  Vitest 923 passed, Playwright 63 passed, lint 0 errors, build passes.
- **Docs updated:** this entry, `modules/LANDING.md` (rewritten sections 2, 5, 6, 7), `TESTING_GUIDE.md`.
- **Follow-ups / known issues:**
  - **Two bugs worth remembering.** (1) Tailwind silently drops an opacity modifier on a colour written as
    `text-[color:var(--x)]/60`, so dimmed colours rendered at full strength and the nav went transparent;
    the palette is now registered properly. (2) `nightRoad.js` beside `NightRoad.jsx` collides on
    case-insensitive file systems (Windows/macOS) and crashed the page while Linux CI would have passed;
    the logic file is `roadScene.js`.
  - Still open from before: the driver email endpoint, the live download links (backend deploy,
    `VITE_API_URL` and the release registered), and Vercel Git LFS for the `/downloads/*.apk` pointers.
  - The download-link lookup (`useAppDownloadLinks`) calls `localhost:5000` when `VITE_API_URL` is unset,
    which logs connection errors in the visitor's console on the live site.

## 2026-10-05 — Landing page: honest store labels, driver-form groundwork, real mobile design
- **Branch:** feature/landing-polish
- **Modules touched:** [LANDING](modules/LANDING.md)
- **What changed:**
  - **Relabel:** the rider buttons said "App Store" / "Google Play", but the Android one is a direct
    APK download and iOS has no build. They now read **"iPhone (iOS)"** and **"Android (APK)"**
    ("Direct download" once live, "Coming soon" until then).
  - **Driver form groundwork:** `DRIVER_INTEREST_ENDPOINT` in `config.js` (`null`) +
    `driverInterest.js` (`POST { email, source: 'landing' }`). `LandingPage` wires it in only when an
    endpoint is set, so nothing changes in behaviour yet: the form still says nothing was sent. Added
    an invisible honeypot field against form-filling bots.
  - **Mobile bug fixed:** the email input rendered ~20px tall on phones (`flex-1` inside a column flex
    container). Input and button are now full width and 48px tall below `sm`.
  - **Mobile design pass** (desktop unchanged): bigger hero headline, the ETA card shown inline
    under the hero buttons, phones tilt in alternating directions in the stacked story, the laptop
    is cropped wider than the screen with area pills beneath it, route art on the first two cards,
    the third phone screen gets a shuttle card instead of an empty lower half, tighter section spacing.
  - **The page is a route** (new, both layouts): a rail along the left edge fills as you scroll, a small
    shuttle rides its tip, and each section is a stop that lights up on arrival. It replaces the nav's
    plain progress line. Decorative only: `aria-hidden`, never takes a tap.
  - **Laptop on phones is shown whole** instead of cropped (the crop looked zoomed in); the pills
    under it say what the manager portal covers.
- **Why:** the team lead asked for the page to look professional on mobile as well as desktop, and for
  the store buttons and driver form to be ready for the real links and endpoint.
- **Contract impact:** none yet. The proposed driver-form request shape is documented in
  LANDING §4 and **must be agreed with the backend owner before the endpoint is set**.
- **Tests:** `driverInterest.test.js` (new), `LeadForm.test.jsx` (+2 honeypot), `JoinSection.test.jsx`
  and `LandingPage.test.jsx` (relabel), `journey.test.js` + `RouteRail.test.jsx` (new), `e2e/landing.spec.ts` (+6: 360px overflow,
  input/button size, button labels, three route-rail cases). Vitest 861 passed, Playwright 57 passed, lint 0 errors, build passes.
- **Docs updated:** this entry, `modules/LANDING.md`, `TESTING_GUIDE.md`.
- **Follow-ups / known issues:**
  - The live site's build contains only `http://localhost:5000` as its API address, so
    `useAppDownloadLinks` cannot reach a backend in production. Check `VITE_API_URL` in Vercel.
  - The `/downloads/*.apk` files are served as 134-byte Git LFS pointers until Git LFS is enabled in
    the Vercel project (see APP_RELEASES.md).

## 2026-10-03 — Public landing page at `/`, TrackMe branding
- **Branch:** feature/landing-page
- **Modules touched:** [LANDING](modules/LANDING.md) (new), [AUTH](modules/AUTH.md) (root route)
- **What changed:**
  - New public landing page, lazy-loaded at `/`: animated hero (video slot + route-map fallback),
    "What is TrackMe" bento, a sticky scroll story where the phone swaps sides across three rider
    steps then becomes a laptop showing the manager portal, and a rider-or-driver section (app
    download buttons + driver email form). Dark-only, built on the Atlas tokens.
  - `/` now shows the landing page to a signed-out visitor. A signed-in manager or super-admin is
    still redirected to their dashboard (`LandingGate` in `App.jsx`).
  - Branding: `index.html` title "Vite + React" -> "TrackMe", new `public/favicon.svg` (the sidebar's
    petrol "T" tile), theme colour and meta description; the unused `public/vite.svg` is removed.
  - New `useMediaQuery` hook; `public/landing/portal-*.jpg` captures of the manager portal.
- **Why:** the product had no public front door: `/` redirected straight to `/login`. Brief from the
  team lead: hero with video, what-it-is, a scrolling how-it-works with a phone that alternates sides
  and ends on a laptop, then a rider/driver section.
- **Contract impact:** none. The page makes no API calls. **No backend endpoint exists for the driver
  email form**, so it validates and then says nothing was sent; see
  [LANDING §4](modules/LANDING.md).
- **Tests:** `src/pages/landing/__tests__/{story,LeadForm,LandingPage}` (new), `src/__tests__/App.test.jsx`
  (+2 root-route cases), `e2e/landing.spec.ts` (new, 9 cases).
- **Docs updated:** this entry, `modules/LANDING.md`, `TESTING_GUIDE.md`, `docs/README.md`, `CLAUDE.md`.
- **Follow-ups / known issues:**
  - **Hero video not chosen yet** (`HERO_VIDEO` is `null`). Candidates are royalty-free Mixkit
    night-city/traffic clips; a download needs approval and the licence checked.
  - **Store URLs** (`APP_LINKS`) are `null`, so the buttons read "Coming soon".
  - **Driver email capture needs a backend endpoint** (and a sandbox fixture, per `CLAUDE.md`).
  - The portal's `overflow-x: hidden` on `#root` breaks `position: sticky`; `landing.css` overrides
    it only when `.landing` is present. See LANDING §5.
  - `ProtectedShell`'s own `path="/"` redirects are now unreachable (the public route matches first).
    Left in place to keep this change small.
## 2026-10-08: Tutorial readiness (QR boarding switch, driver card, PinGo name)
- **Branch:** feature/tutorial-readiness
- **Modules touched:** [SETTINGS](modules/SETTINGS.md), [ACCOUNTS](modules/ACCOUNTS.md) (driver
  create card), [AUTH](modules/AUTH.md) (sign-in, activation and reset copy)
- **What changed:**
  - **Manager Settings: QR boarding card.** One switch per route the manager owns, saved
    through `PATCH /api/manager/routes/:routeId/qr`. Managers previously had no way to set it.
  - **New-driver card** no longer shows "Or signs in with &lt;email&gt;"; it hands back the
    Driver ID only.
  - **PinGo name** in visible text: sidebar wordmarks (PINGO ADMIN / PINGO MGR) and logo tile,
    the access-denied message, and the activation, reset and enrollment-form copy. Storage keys,
    example emails, comments and the dev-only style guide footer are unchanged.
- **Why:** fixes before recording the passenger and driver tutorials; the user chose PinGo for all
  three apps' visible text (2026-10-06).
- **Contract impact:** none. Uses existing `GET /api/manager/routes`, `GET /api/routes/:routeId`
  and `PATCH /api/manager/routes/:routeId/qr`.
- **Tests:** `ManagerSettingsPage.test.jsx` (QR card), `ManagerAccountsPage.test.jsx` (no email
  sign-in), `AppShell.test.jsx`, `App.test.jsx`, `e2e/login.spec.ts` (new name),
  `e2e/settings.spec.ts` (QR toggle); `e2e/helpers.ts` mocks `GET /api/routes/:routeId`.
- **Docs updated:** `modules/SETTINGS.md`, TESTING_GUIDE Settings row.
- **Follow-ups / known issues:** the shared `Switch` off state (`bg-surface-muted`) is hard to see
  on a white card. The browser tab title is still "Vite + React".

## 2026-09-23 — Manager portal: dead surfaces removed, roster filterable
- **Branch:** feature/manager-mobile-responsive
- **Modules touched:** [DASHBOARD](modules/DASHBOARD.md),
  [ENROLLMENT_REQUESTS](modules/ENROLLMENT_REQUESTS.md), [AUTH](modules/AUTH.md) (nav/routing)
- **What changed:**
  - **Manager dashboard:** removed Total Revenue, Booking Summary and Booking Trend. Stat
    grid is now 1 → 2 → 3 columns; the page description no longer claims to cover bookings.
    `AsyncSection` now wraps the stat grid (see below).
  - **Manager Enrollment form route removed** (`App.jsx`, `MANAGER_NAV`, breadcrumb label).
    `EnrollmentFormPage` stays mounted for super-admin at `/enrollment-form`.
  - **Enrollments roster filter:** one `Select` listing `driver · plate`, writing the
    existing `?driver=`. Replaces the "Showing one driver" caption and the "Show all
    drivers" button, both now redundant.
  - **Enrollments card:** organization answers render inline (`Grade: 7`) instead of
    `justify-between` rows; rider code + managed-profile note collapsed to one line, as
    were email + phone.
  - `e2e/enrollment-form-guard.spec.ts` retargeted to super-admin;
    `mockSuperAdminEnrollmentSchema` added; `mockManagerPortalData` now carries
    production-shaped `organizationDetails`.
- **Why:**
  - The booking metrics could only ever read zero. Nothing creates a booking: the passenger
    app's booking stack is not wired into its navigation (stated in
    `backend/docs/modules/BOOKINGS.md`), and only `seed-sandbox.js` writes bookings, into
    the sandbox DB. Booking controls were already stripped from the Vehicles page, and seat
    booking contradicts the shuttle model.
  - The Enrollment form reads `req.user.organization`, which **only a super-admin ever
    writes** (`superAdminController.js:118/152/342`). Adding a driver with "Create new" sets
    `driver.organization`, not the manager's. So the page told most managers "No
    organization is assigned to this manager" with no action available to them.
  - The roster filter existed but had no picker; the only way in was the Drivers page.
- **Contract impact:** none. No endpoint, payload or model changed.
  `normalizedEnrollmentConfig` falls back to per-type defaults
  (`utils/enrollmentSchema.js:95-98`), so rider enrollment and the Enrollments labels are
  unaffected, and organizations with a saved config keep it.
- **Tests:** Vitest **782 passed, 0 failed** (66 files). Playwright **42 passed, 0 failed**.
  Lint 0 errors, 27 warnings. New cases: dashboard renders no revenue/booking content;
  manager nav does not offer the Enrollment form while super-admin still does; four roster
  filter cases.
- **Docs updated:** this entry, `modules/DASHBOARD.md`, `modules/ENROLLMENT_REQUESTS.md`,
  [`TESTING_GUIDE.md`](testing/TESTING_GUIDE.md).
- **Follow-ups / known issues:**
  - **Deleting `AsyncSection` from the dashboard was a mistake caught by its tests.** It was
    carrying the loading skeleton's `role="status"`, the error state, the offline-versus-
    failure distinction and the retry. Putting `isError` on each card instead made three
    cards announce "Failed to load" at once. It now wraps the stat grid. Do not remove it
    again on the grounds that a stat card has its own `isLoading`.
  - **The super-admin dashboard still shows the same dead booking metrics.** Out of scope
    here; it is the same argument.
  - **`manager.organization` is now read by nothing but a dashboard label**
    (`managerController.js:96-97`). Either the enrollment form should resolve an
    organization from the manager's drivers, or the field should be retired. Nothing in the
    manager flow sets it, so no manager can self-provision; this removal routes around that
    gap rather than closing it.
  - **The passenger booking stack is unreachable dead code.** Wire it up or delete it.
  - `vehicleByDriver` (`managerDriversController.js:202`) is keyed by `driverId`, and
    `driverId` has a non-unique index (`Vehicle.js:126`). If a driver ever holds two
    vehicles the last one silently wins, and the roster picker would show only that plate.
  - If a manager's driver list grows long the `Select` should become a searchable combobox;
    `components/ui/command.jsx` already exists for ⌘K and is the path.

## 2026-09-22 — Touch targets for checkboxes, radios and switches
- **Branch:** feature/manager-mobile-responsive
- **Modules touched:** shared UI kit (`switch`, `dialog`, `password-input`, `data-table`),
  [BUSES](modules/BUSES.md), [ACCOUNTS](modules/ACCOUNTS.md),
  [ENROLLMENT_REQUESTS](modules/ENROLLMENT_REQUESTS.md)
- **What changed:**
  - Checkbox labels (`EnrollmentFormPage`) get `coarse:min-h-11`; the `<label>` wraps the box
    and its text, so it is the real target.
  - Radio labels (`ManagerVehiclesPage` route mode) become `flex-1` + `coarse:min-h-11`, so
    the whole row is tappable via `htmlFor`.
  - `switch.jsx` grows an `::after` hit-area overlay instead of a taller pill — a 44px switch
    reads as a slab. Hit area only, no layout change.
  - `data-table.jsx` column-visibility rows get `coarse:min-h-11` with the label filling the
    row; expanding each checkbox instead would make stacked neighbours overlap.
  - Four more found by extending the spec: `dialog.jsx` close X (was 16x16),
    `password-input.jsx` reveal (40px against a 44px field), the organization-mode segmented
    control in `ManagerAccountsPage` (36px), and the enrollment form's reorder arrows (4px
    apart).
- **Why:** the 44px pass deliberately deferred these, and the note said the labels were the
  open follow-up.
- **Contract impact:** none — presentation only.
- **Tests:** `e2e/touch-targets.spec.ts` extended (11 cases). Vitest **779 passed, 0 failed**.
  Playwright **45 passed, 0 failed**. Lint 0 errors, 27 warnings.
- **Docs updated:** this entry, [`TESTING_GUIDE.md`](testing/TESTING_GUIDE.md).
- **Follow-ups / known issues:**
  - **Measuring touch targets is not just `getBoundingClientRect`.** The spec had to learn
    four things, each of which had produced a false result: resolve `label[for=...]` as well
    as a wrapping `<label>` (a Radix radio is a 16px glyph beside its label); fold in an
    absolutely-positioned `::after` with negative insets (how the switch carries its hit
    area); wait out the Radix dialog entrance animation (mid-flight its scale transform
    reports a 44px control as 43px); and skip `aria-hidden` proxies (Radix mirrors Select and
    Switch into a 1px native control for form submission). Anyone extending this spec should
    keep those four in mind.
  - Super-admin-only surfaces (`RoutesPage`'s switch, `DeveloperPage`, `StyleGuidePage`,
    the MUI login page) were not audited — out of the manager scope for this branch. They do
    inherit the shared-kit fixes.

## 2026-09-22 — 44px touch targets on a coarse pointer
- **Branch:** feature/manager-mobile-responsive
- **Modules touched:** shared UI kit (`button`, `input`, `select`, `tabs`, `breadcrumb` usage in
  `Topbar`), [AUTH](modules/AUTH.md) (shell chrome)
- **What changed:**
  - New `coarse:` Tailwind variant (`@media (pointer: coarse)`) in `tailwind.config.cjs`.
  - `button.jsx` default/sm -> `h-11`, `icon` -> 44x44, plus `shrink-0`; `input.jsx` and
    `select.jsx` -> `h-11` + `text-base`; `tabs.jsx` gap `4px -> 8px` and trigger `min-h-11`;
    `index.css` adds `touch-action: manipulation` on controls only.
  - `Topbar.jsx`: root breadcrumb CSS-hidden below `sm`, list `flex-nowrap`, current page
    truncates, root link gets its hit area from `py-3` + a matching negative margin.
  - New `e2e/touch-targets.spec.ts`.
- **Why:** a UI review measured every control in the portal under the 44px minimum at
  375x800 — breadcrumb 60x20, topbar icons ~31x36, card buttons 32 tall, row actions 36x36,
  tabs 4px apart, inputs 36 tall at 14px (which makes iOS Safari zoom on focus). The
  `size="sm"` buttons added with the mobile card lists earlier this session were the densest
  cluster.
- **Contract impact:** none — presentation only.
- **Tests:** `e2e/touch-targets.spec.ts` (new, 8 cases). Vitest **779 passed, 0 failed**.
  Playwright **42 passed, 0 failed**. Lint 0 errors, 27 warnings.
- **Docs updated:** this entry, [`TESTING_GUIDE.md`](testing/TESTING_GUIDE.md).
- **Follow-ups / known issues:**
  - **Pointer type, not width.** A `sm:`-based rule would fatten controls for anyone with a
    narrow desktop window and still miss a tablet. Consequence:
    `e2e/responsive-manager.spec.ts` runs on a desktop pointer, so it does **not** exercise
    any `coarse:` rule — only `e2e/touch-targets.spec.ts` does.
  - **Checkbox, radio and switch glyphs stay 16-20px** — deliberately. The target is the
    label, not the glyph. **Done in the entry above**, along with four more offenders that
    extending the spec uncovered (dialog close X, password reveal, organization-mode
    buttons, reorder arrows).
  - **Input borders are still below the non-text contrast floor** (`--border` vs `--surface`
    is 1.23:1 light / 1.19:1 dark; WCAG 1.4.11 wants 3:1 for control boundaries). Not fixed
    here because it means touching the locked ATLAS palette. The contained option is a
    separate `--border-input` token used only by form controls. Card borders are decorative
    and are fine as they are.
  - **Heading hierarchy skips h1 -> h3** (`card.jsx` hardcodes `h3`). Left alone: fixing it
    properly needs an `as` prop and an audit of every card in both roles, for marginal
    screen-reader benefit on an internal tool.

## 2026-09-22 — E2E suite green: fixed 3 long-failing specs
- **Branch:** feature/manager-mobile-responsive
- **Modules touched:** test harness only (`e2e/`), no `src/` change
- **What changed:**
  - `e2e/helpers.ts`: new `mockManagerShellBackend()` for the endpoints `AppShell` fires on
    every manager page (currently the pending-enrollment badge count). `mockManagerBackend`
    calls it, so page-level specs inherit it.
  - `e2e/helpers.ts`: `mockManagerBackend` now records each POST body to
    `/api/manager/vehicle-accounts` as `vehicleRequests`; only `bus-accounts` was captured
    before, so no spec could assert what the vehicle wizard submitted.
  - `e2e/helpers.ts`: new opt-in `failOnUnmockedApi()` — register it last and the test fails
    on the first unmocked `/api/` call, naming the URL.
  - `e2e/settings.spec.ts`: registers the shell mock.
  - `e2e/custom-routes.spec.ts`: retargeted from the removed `/manager/buses` + "Add bus
    request" to `/manager/vehicles` and the current 3-step wizard, and it now asserts the
    submitted payload (`routeMode: 'CUSTOM'`, no `routeId` leaking through) instead of only
    that a request was made.
- **Why:** three specs had been failing. Two shared one cause: `AppShell` gained a
  pending-enrollment badge query that nothing mocked, so it hit a real backend, returned
  401, and `src/api.js:24` ran `window.location.assign('/login?reason=session_expired')`.
  The session died mid-test and the failure surfaced as "element not found" wherever the
  spec happened to be looking — never pointing at the cause. The third was simply stale
  against a renamed page.
- **Contract impact:** none — test harness only.
- **Tests:** full Playwright suite **34 passed, 0 failed** (was 31 passed / 3 failed).
  Vitest **779 passed, 0 failed**. Lint 0 errors, 27 warnings.
- **Docs updated:** this entry, [`TESTING_GUIDE.md`](testing/TESTING_GUIDE.md).
- **Follow-ups / known issues:**
  - `failOnUnmockedApi` is opt-in, so it guards nothing yet. Worth adding to each manager
    spec as they are next touched; it was left opt-in so adding it could not itself break a
    spec that deliberately lets a call through.
  - The lesson worth keeping: a new query in `AppShell` or `Topbar` affects **every**
    authenticated spec, and because a 401 redirects rather than erroring, the resulting
    failure names the wrong line. Add the endpoint to `mockManagerShellBackend` in the same
    change.

## 2026-09-22 — Data router: /manager/enrollment-form no longer crashes
- **Branch:** feature/manager-mobile-responsive
- **Modules touched:** [AUTH](modules/AUTH.md) (routing shell), [ENROLLMENT_REQUESTS](modules/ENROLLMENT_REQUESTS.md)
- **What changed:**
  - `src/main.jsx` mounts `createBrowserRouter([{ path: '*', element: <App /> }])` +
    `RouterProvider` instead of `BrowserRouter`. `App` keeps its own `<Routes>` tree as a
    descendant; the splat route exists only to put the data-router context above it.
  - New `e2e/enrollment-form-guard.spec.ts`: the page loads with no console errors, a dirty
    form blocks in-app navigation, Cancel preserves the edit, Leave navigates away.
  - `e2e/helpers.ts`: the enrollment-schema mock gained `organization` and `schemaVersion`,
    which the real response carries and the page reads.
  - `/manager/enrollment-form` is no longer `test.fixme` in `e2e/responsive-manager.spec.ts`.
- **Why:** `EnrollmentFormPage.jsx:48` guards unsaved edits with `useBlocker`, which only
  works under a data router. Under `BrowserRouter` React Router threw "useBlocker must be
  used within a data router" on every render, so the ErrorBoundary replaced the entire shell
  and the page was unreachable in production. Reported by the user after clicking it.
- **Contract impact:** none.
- **Tests:** `e2e/enrollment-form-guard.spec.ts` (new, 3 cases). Vitest **779 passed, 0
  failed, 66 files**. Playwright responsive + guard specs: **18 passed, 0 skipped**. Lint 0
  errors, 27 warnings.
- **Docs updated:** this entry, `docs/modules/AUTH.md`, and the follow-up list on the
  2026-09-22 responsive entry below.
- **Follow-ups / known issues:**
  - **Why no test caught it:** `src/pages/__tests__/EnrollmentFormPage.test.jsx` mocks
    `useBlocker` away and renders the page with no router, so it cannot catch a
    router-level regression. A note now says so in that file. Treat a page that stubs a
    router hook as untested for routing.
  - `e2e/cross-role-onboarding.spec.ts`, `e2e/custom-routes.spec.ts` and
    `e2e/settings.spec.ts` were failing (pre-existing, verified identical with
    `BrowserRouter` and with the data router). **Fixed in the entry above** — the whole e2e
    suite is now green.
  - The rest of the app still uses descendant `<Routes>`, so loaders, actions and
    `useNavigation` are not available. Converting App's role-conditional routing into route
    objects is the follow-up if those are ever wanted.

## 2026-09-22 — Manager portal responsive at 375px
- **Branch:** feature/manager-mobile-responsive
- **Modules touched:** [DASHBOARD](modules/DASHBOARD.md), [BUSES](modules/BUSES.md),
  [ACCOUNTS](modules/ACCOUNTS.md), [ENROLLMENT_REQUESTS](modules/ENROLLMENT_REQUESTS.md),
  [TRACKING](modules/TRACKING.md) + the shared kit (`data-table`, `stat-card`, `page-header`)
- **What changed:**
  - `AppShell.jsx` canvas padding `p-2 sm:p-[14px]` and main `px-4 py-4 sm:px-6 sm:py-6`,
    which reclaims 28px of a 375px viewport. Padding never reaches 0, so the tinted canvas
    stays visible and the floating-shell idea in `redesign/01-DESIGN-LANGUAGE.md` holds.
  - `stat-card.jsx` `p-4 sm:p-5`, smaller icon chip below `sm`, value
    `text-2xl sm:text-3xl` with `break-words` + `leading-tight`. `page-header.jsx` stacks
    below `sm`. Manager dashboard stat grid goes 1 → 2 → 4 columns, and Active Vehicles
    stops concatenating count and percentage into one value (the percentage moves to the
    existing `hint` slot).
  - `data-table.jsx` now renders the card list **or** the table, never both. The old
    CSS-only `md:hidden` / `hidden md:block` pair left both trees mounted, so every row's
    values and buttons existed twice — a screen reader saw two "Edit" buttons per row, and
    17 `ManagerVehiclesPage` assertions failed with "Found multiple elements" the moment a
    page supplied `renderMobileCard`. Gated on a new `useIsMobile()` hook
    (`matchMedia('(max-width: 767.98px)')`, strictly below Tailwind's `md`, the same
    boundary where the sidebar becomes a Sheet). The Columns control hides in card mode.
  - `renderMobileCard` wired on Vehicles (9 columns), Drivers (11) and Enrollments (8).
    No field is dropped on any of them: none of these tables has a row-detail view or row
    click, and the Drivers edit dialog exposes only the editable subset, so a field hidden
    on a phone would be unreachable rather than deferred. Status keeps its label.
  - Fixed-column form grids become mobile-first across the vehicle wizard, the edit and
    add-driver dialogs, and `EnrollmentFormPage`'s three-track field row.
  - Tracking: the 420px map floor and 560px grid floor now apply from `sm`/`lg`; the map
    keeps a 260px floor at base because `h-full` resolves to `auto` with no definite row
    height. Vehicle picker `w-full sm:w-56` instead of `max-w-[44vw]` (165px at 375px).
  - New `e2e/responsive-manager.spec.ts` + `mockManagerPortalData` in `e2e/helpers.ts`.
- **Why:** [`redesign/04-VERIFICATION-CHECKLIST.md`](history/redesign/04-VERIFICATION-CHECKLIST.md)
  §E's "375px / 768px / 1280px: no horizontal scroll" item was signed off at CP 6.3
  (`redesign/PROGRESS.md`) without being checked. The portal clipped content at 375px:
  stat values overflowed and the tables had ~250px for 8 to 11 columns.
- **Contract impact:** none — presentation only, no endpoint or payload change.
- **Tests:** `e2e/responsive-manager.spec.ts` (new, 13 cases), `e2e/helpers.ts`
  (`mockManagerPortalData`, additive), `src/components/shared/__tests__/data-table.test.jsx`
  (matchMedia stubbing + 2 new cases for the table branch). Vitest **779 passed, 0 failed,
  66 files** (baseline before this work: 772 passed / 5 failed — those 5 were flaky
  `user-event` timeouts in auth and super-admin specs, not fixed here, they simply passed
  this run). Playwright responsive spec: **12 passed, 2 skipped**. Lint 0 errors,
  27 warnings (baseline 28).
- **Docs updated:** this entry, [`TESTING_GUIDE.md`](testing/TESTING_GUIDE.md),
  [`redesign/04-VERIFICATION-CHECKLIST.md`](history/redesign/04-VERIFICATION-CHECKLIST.md),
  [`redesign/PROGRESS.md`](history/redesign/PROGRESS.md), and the five module docs above.
- **Follow-ups / known issues:**
  - **Fixed in this session:** `/manager/enrollment-form` crashed to the ErrorBoundary.
    `EnrollmentFormPage.jsx:48` calls `useBlocker`, which needs a data router, but
    `main.jsx` mounted `BrowserRouter`. `main.jsx` now mounts `createBrowserRouter` with a
    single splat route around `<App />`, so App's existing `<Routes>` tree and every
    `MemoryRouter`-based test are untouched. `EnrollmentFormPage.test.jsx` mocks
    `useBlocker` away and so could never catch this; `e2e/enrollment-form-guard.spec.ts`
    now drives the real router. See the 2026-09-22 router entry above.
  - Super-admin pages were not audited at 375px; only the shared components they inherit
    changed, and every change is `sm:`-paired so their desktop rendering is untouched.
  - `index.css`'s `overflow-x: hidden` on html/body/#root was deliberately left alone. It
    is inert for authenticated pages (AppShell clips one level down) and still guards the
    un-migrated MUI auth pages, so removing it carried risk with no in-scope benefit.
  - `playwright.config.ts` still defines only Desktop Chrome; the responsive spec sets its
    own 375x800 viewport via `test.use`.



Feeds [`CHANGELOG.md`](../CHANGELOG.md) at release time — see [`guides/RELEASING.md`](processes/RELEASING.md).

---

## 2026-12-22 — Deploy steps written down
- **Branch:** claude/project-thread-2yu7g9
- **Modules touched:** docs only ([processes/RELEASING.md](processes/RELEASING.md))
- **What changed:** the "Deploy" section now records the two Vercel projects, which one serves `pingo.lk`, how a merge to `main` goes live, previews, build-time variable names (no values) and how to roll back. Anything not confirmable from the repo or project settings is marked "(unconfirmed)".
- **Why:** the deploy steps were never written down.
- **Tests:** none — docs only.
- **Docs updated:** processes/RELEASING.md.
- **Follow-ups / known issues:** the second Vercel project `track-me-web-admin` has no variables set and may be an old copy.

## 2026-11-04 - Custom routes v2: Custom routes page, review and confirm
- **Branch:** main
- **Modules touched:** [CUSTOM_ROUTES](modules/CUSTOM_ROUTES.md) (new), vehicles page
- **What changed:** the "Custom route (driver records)" option on Add vehicle now works end to end. New **Custom routes** page (nav item with a pending-review count): per-route progress ("Recording - ride 3 of 5" / "Ready to review" / "Live"), a review-and-confirm modal (the road line drawn thick over a darker outline, stops, optional line per ride, "rides differ" warning, name / from / to / fare, editable stops, Record more rides) and Re-record for a live route. The Vehicles table shows a custom route's state instead of a placeholder name.
- **Why:** `CUSTOM_ROUTES_V2_PLAN.md` - the driver records the first 5 rides, the manager confirms the result.
- **Contract impact:** uses the new `/api/manager/custom-routes*` endpoints and the extra fields on `GET /api/manager/vehicles` (backend `CUSTOM_ROUTES.md`).
- **Tests:** `CustomRoutePreviewModal.test.jsx` (rewritten), `ManagerCustomRoutesPage.test.jsx`, `use-custom-routes.test.jsx`, `ManagerVehiclesPage.test.jsx`, `AppShell.test.jsx`, `e2e/custom-routes.spec.ts`.
- **Docs updated:** CUSTOM_ROUTES.md, TESTING_GUIDE.md, CLAUDE.md map, `scripts/check-docs.mjs`.
- **Follow-ups / known issues:** none.

## 2026-09-14 — Root path (`/`) redirects to the dashboard instead of 404

- **Branch:** main
- **Modules touched:** none dedicated — routing lives in `src/App.jsx`
- **What changed:**
  - `ProtectedShell`'s super-admin route tree now has a `/` route that redirects to
    `/dashboard`.
  - `ProtectedShell`'s manager route tree now has a `/` route that redirects to
    `/manager/dashboard`.
  - Previously `/` fell through to the `*` wildcard and rendered `NotFoundPage`.
- **Why:** visiting the portal's root URL showed a 404 instead of the dashboard.
- **Contract impact:** none
- **Tests:** `src/__tests__/App.test.jsx` — added root-redirect cases for both super-admin and
  manager roles (covered by the existing "App role gating" TESTING_GUIDE row)
- **Docs updated:** n/a
- **Follow-ups / known issues:** none

## 2026-08-28 — Gate the Vehicles page's assignable-routes fetch behind dialog-open (issue #18)

- **Branch:** claude/peaceful-archimedes-8fmga3
- **Modules touched:** buses ([`docs/modules/BUSES.md`](modules/BUSES.md))
- **What changed:**
  - `ManagerVehiclesPage`'s Route table column now reads `routeName` directly off each vehicle
    row instead of looking it up in the assignable-routes list.
  - `useManagerAssignableRoutes()` takes an `enabled` option; the page now passes
    `enabled: createOpen || !!editVehicle`, so the full routes list is fetched only while the
    create/edit dialog (its actual consumer now) is open — not on every page visit.
- **Why:** issue #18 — visiting the page always fetched the whole assignable-routes list. Three
  prior passes at this issue found gating it as originally written would regress the table's
  route-name column (issue #67 made the table depend on the same query) and escalated for a
  scope decision. The real fix needed a small backend contract change first (`routeName` resolved
  server-side on each vehicle) so the table and the dialog picker could have independent data
  sources — see `backend/docs/CHANGES.md`, 2026-08-28.
- **Contract impact:** consumes `TrackMe-backend`'s `GET /api/manager/vehicles` `routeName`
  addition (backend doc updated in that repo's own change).
- **Tests:** `src/pages/__tests__/ManagerVehiclesPage.test.jsx` — updated the route-column
  fixture/assertions to use the vehicle's own `routeName` instead of a routes-list lookup, and
  added two cases asserting `useManagerAssignableRoutes` is called with `enabled: false` on a
  plain page visit and `enabled: true` once the add-vehicle dialog opens. Full suite green (66
  files / 777 tests), lint clean (0 errors).
- **Docs updated:** `docs/modules/BUSES.md` §4/§5, `docs/TESTING_GUIDE.md`.
- **Follow-ups / known issues:** none — closes #18.

---

## 2026-08-27 — Enrollment keys readable offline for the session (Offline & Caching Audit, chunk 2)

- **Branch:** feature/audit-remediation-enrollment-key-offline
- **Modules touched:** [`ACCOUNTS.md`](modules/ACCOUNTS.md)
- **What changed:**
  - `useDriverEnrollmentKey` goes from `useMutation` to `useQuery(qk.drivers.enrollmentKey(id),
    { enabled })` — `staleTime: Infinity`, `gcTime: 15min`, fired only on a row's "Show key" click.
    A key opened while online now survives a disconnect (served from the in-memory cache) and
    re-opens instantly after Hide. This GET is **not** audit-logged (only the password read is),
    which is what makes caching it safe — the old "must be a mutation because it's audit-logged"
    rationale in the code/docs was inaccurate for this key and is corrected.
  - New `isCredentialQueryKey` in `src/lib/queryClient.js` — `shouldDehydrateQuery` excludes any
    key segment `'enrollment-key'`, so the plaintext key is **never written to localStorage**. The
    `queryClient.test.js` safety-rail walk asserts it alongside the live-key exclusion.
  - The enrollment-key table column is now its own `<EnrollmentKeyCell>` with a private `shown`
    toggle over its own query instance — the shared reveal mutation and the `revealingIds` /
    `revealedKeys` page maps are gone (per-row independence, issue #68, is now structural). Rotate
    / revert stay mutations but `setQueryData` their result into the reveal cache.
  - Offline gate is now `!isOnline && !hasCachedKey` — an already-cached key opens offline; the
    tooltip for an uncached one reads "Reconnect to open a key you haven't viewed yet".
- **Why:** Offline & Caching Audit §7.10 / chunk 2 — a manager reading a key to a driver at the
  kerb shouldn't be blocked by a wifi blip. Persisting to disk (the audit's literal suggestion)
  was rejected: it would leave every driver's plaintext key in `localStorage` for 24h on a
  possibly-shared admin machine.
- **Contract impact:** none — no endpoint or payload change. `GET /api/manager/drivers/:id/
  enrollment-key` is consumed the same way, just cached client-side now.
- **Tests:** `src/hooks/__tests__/use-drivers.test.jsx` (new — query-not-mutation, cache reuse,
  per-driver isolation, rotate/revert cache write), `src/pages/__tests__/ManagerAccountsPage.test.jsx`
  (reveal tests reworked for the cell + query; new offline describe: disabled-when-uncached +
  tooltip, cached key opens offline, re-open after Hide), `src/lib/__tests__/queryClient.test.js`
  (`isCredentialQueryKey` + walk).
- **Docs updated:** `ACCOUNTS.md` §4/§5/§6/§7/§7a (corrected the "audit-logged" claim, documented
  the in-memory-not-disk cache), `TESTING_GUIDE.md` rows.
- **Follow-ups / known issues:** a key never opened this session still can't be revealed on a cold
  offline start — deliberate, a credential shouldn't be pre-fetched to disk. `getDriverEnrollmentKey`
  lazily creates a key on first read for a keyless driver (idempotent after); unchanged from before.

---

## 2026-08-27 — Offline & Caching Audit §7: the twenty pages, one at a time

- **Branch:** feature/audit-remediation-webadmin-pages
- **Modules touched:** [`DASHBOARD.md`](modules/DASHBOARD.md), [`ACCOUNTS.md`](modules/ACCOUNTS.md),
  [`BUSES.md`](modules/BUSES.md), [`ROUTES.md`](modules/ROUTES.md), [`OPERATIONS.md`](modules/OPERATIONS.md),
  [`ENROLLMENT_REQUESTS.md`](modules/ENROLLMENT_REQUESTS.md), [`AUTH.md`](modules/AUTH.md),
  [`TRACKING.md`](modules/TRACKING.md), [`SETTINGS.md`](modules/SETTINGS.md)
- **What changed:** the page-by-page offline walk the audit's §7 asks for, on top of the already-merged
  Phase 1/2/4 infra. Six shared treatments:
  - **`DataTable`** gained `AsyncSection`'s offline split — no cached rows + offline → calm `OfflineCard`
    instead of the red `ErrorState`; a refetch failure with rows present keeps the table under an amber
    "Offline — showing saved information" strip. One change, six pages (Managers, ManagerAccounts,
    ManagerVehicles, ManagerRequests, Operations ×3).
  - **New `StaleChip`** (`src/components/shared/stale-chip.jsx`), built on `RelativeTime`. Hidden when
    fresh + online, so normal pages look unchanged; appears amber when offline, past a threshold, or
    `loud`. Placed on the manager tables, both dashboards, RoutesPage, and — `loud` — the enrollment
    request queue.
  - **`StatCard`** gained a `stale` + `asOf` state: offline dashboards show the last-known number greyed
    with an "as of HH:MM" line instead of a red dash. DashboardPage also suppresses its page-level
    `ErrorState` when offline (the global `OfflineBanner` already says why, once).
  - **Auth pages** (Login, ForgotPassword ×3, Activate) disable submit while `navigator.onLine` is false
    with a caption; expiring-code pages add a "don't wait" note. Never queued.
  - **Every consequential row action / create button / dialog submit** across the manager pages gates on
    `!isOnline` with an "Unavailable offline" tooltip; `FormDialog`/`ConfirmDialog` gained optional
    `submitDisabled`/`confirmDisabled` props for this (default false — existing callers unaffected).
  - **ManagerTrackingPage**: an offline cold-load now shows the idle "Live tracking unavailable —
    you're offline" panel instead of the red `ErrorState`; the map, markers, and 90s `STALE_AFTER_MS`
    rule are untouched (they're the reference implementation).
  - **EnrollmentFormPage**: calm offline state for a failed schema fetch; Save disabled offline; a
    `useBlocker` + `beforeunload` unsaved-changes guard so a wifi blip can't drop form-builder work.
  - Reference-data `staleTime` overrides: system routes 15 min; organizations / assignable routes /
    enrollment schema 1 h.
- **Why:** TrackMe Offline & Caching Audit (17 Aug 2026) §7 — the web-admin equivalent of the mobile
  apps' completed §5/§6 screen walks. Mockup-first, approved before implementation.
- **Contract impact:** none. No endpoint or socket payload changed; `dataUpdatedAt` is read off the
  existing TanStack query results.
- **Tests:** new `src/components/shared/__tests__/stale-chip.test.jsx`,
  `src/pages/__tests__/EnrollmentFormPage.test.jsx`; offline cases added to `data-table.test.jsx`,
  `stat-card.test.jsx`, `form-dialog.test.jsx`, `confirm-dialog.test.jsx`,
  `DashboardPage.test.jsx`, `ManagerRequestsPage.test.jsx`. Full suite: 65 files / 758 tests pass
  (baseline was 56 / 619, all green). Lint: 0 errors, 28 warnings (unchanged, all pre-existing).
- **Docs updated:** this entry; `docs/TESTING_GUIDE.md` (new "Offline — page-by-page" section);
  the module docs above.
- **Follow-ups / known issues:**
  - ManagerAccounts enrollment keys are **not** readable offline — the audit assumed they were persisted
    with the directory, but `useDriverEnrollmentKey` is an on-demand, audit-logged mutation with no
    cache. "Show key" is disabled offline like the other actions; making keys readable offline needs
    that fetch converted to a persisted query (out of scope here).
  - The `staleTime` overrides are ad-hoc constants, not the audit's `APP_DATA/REFERENCE/LIVE` tier
    system (§9.4) — that remains a separate chunk.

## 2026-08-26 — Merge feature/enrollment-queue-contract-doc: labelled organization details, badge stays live

- **Branch:** feature/merge-enrollment-queue-contract-doc
- **Modules touched:** [`docs/modules/ENROLLMENT_REQUESTS.md`](modules/ENROLLMENT_REQUESTS.md)
- **What changed:**
  - `feature/enrollment-queue-contract-doc` (2026-08-20) predated the 2026-08-21 tabs/driver-filter/Remove
    rewrite below and was never merged. Brought forward the two pieces of it main still lacked instead of
    the whole branch, since most of it had already been superseded:
    - The "Organization details" column now renders the backend's labelled `organizationDetails`
      (`Grade: 4`), falling back to raw `organizationValues` — closing the gap the 2026-08-21 entry
      flagged as "left alone as out of scope".
    - `useEnrollmentRequests` again writes the loaded PENDING queue's length into the badge's count
      cache (guarded to skip while a `?driver=` filter is active, so a partial list can't undercount the
      badge), and `useEnrollmentRequestCount` polls every 30s and refetches on window focus. Main had
      lost this when the 2026-08-21 rewrite reimplemented the hook from an older base; without it the nav
      badge only updated after an approve/reject/remove action, not when a request arrived mid-session.
  - Not adopted: the branch's Contact-only column (drops the email) and its separate `organization.name`
    field — those are UX calls main never made, and are out of scope for a conflict resolution.
- **Why:** picking up genuine, still-unaddressed fixes from an otherwise-superseded branch before
  discarding the rest of it.
- **Contract impact:** none new — `passenger.organizationDetails` was already returned by the backend
  (`managerEnrollmentsController.js`), just unused on this page until now.
- **Tests:** `src/hooks/__tests__/use-enrollment-requests.test.jsx` (brought forward from the branch,
  covers the poll and the badge sync). `npm test` and `npm run lint` re-run clean.
- **Docs updated:** this entry; `docs/TESTING_GUIDE.md` (DataTable per-column cell class row restored).
- **Follow-ups / known issues:** none.

---

## 2026-08-23 — Add missing Playwright e2e specs: login, password-reset, cross-role onboarding (#28)

- **Branch:** issue/28-playwright-e2e-specs
- **Modules touched:** [`docs/modules/AUTH.md`](modules/AUTH.md), [`docs/modules/ACCOUNTS.md`](modules/ACCOUNTS.md), [`docs/modules/BUSES.md`](modules/BUSES.md)
- **What changed:**
  - Issue #28 was filed against an `e2e/` that had only `custom-routes.spec.ts`, but by the time
    this session picked it up `e2e/auth.spec.ts` already existed (added incidentally by later
    session work) and already covered acceptance criteria 1 and 2 almost verbatim — real
    click-through login for both roles, and the full 3-screen forgot-password journey — just under
    the wrong filenames and completely undocumented in `TESTING_GUIDE.md`/`docs/modules/AUTH.md`.
    Rather than duplicate that coverage, split `auth.spec.ts` into the two files the issue actually
    asks for: `e2e/login.spec.ts` (the "Login" and "Session expiry" cases) and
    `e2e/password-reset.spec.ts` (the "Forgot password — full journey" cases), content otherwise
    unchanged, and deleted `auth.spec.ts`.
  - Fixed one trivial pre-existing bug in the moved "Session expiry" test while touching it: it
    asserted `toHaveURL(/\/login$/)`, but `api.js`'s `handleUnauthorized` redirects to
    `/login?reason=session_expired` — a query string the regex's `$` anchor never allowed. This
    was the test's own wrong expectation (confirmed by re-running it against unmodified `main`:
    same failure), not app behavior; widened to `/\/login(\?|$)/`.
  - Added `e2e/cross-role-onboarding.spec.ts` (new): a super-admin fills the real Add Manager
    dialog, signs out, and the manager just created does a real click-through sign-in with those
    exact credentials (not `loginAsManager`) and creates their first vehicle via the create
    wizard's `routeMode: CUSTOM` path — the "set up a new customer" journey spanning both roles in
    one flow, against a mocked backend throughout.
  - `e2e/helpers.ts`: added `mockSuperAdminManagersBackend` (GET/POST `/api/super-admin/managers`
    with in-memory state, following the same pattern as `mockSuperAdminRoutesBackend`) and
    extended `mockManagerBackend` to also mock `GET /api/manager/vehicles` and
    `POST /api/manager/vehicle-accounts` (first vehicle created outright; every one after that
    would return a pending request, mirroring the backend's real branching) — endpoints it didn't
    cover before since no existing spec exercised vehicle creation through the current
    `ManagerVehiclesPage`/`/api/manager/vehicle-accounts` naming.
- **Why:** issue #28 — login and the password-reset journey had no e2e coverage of the real UI
  flow, and there was no test spanning both manager and super-admin roles in one journey.
- **Contract impact:** none — test-only, no source-code behavior changes.
- **Tests:** `npm run test:e2e` — 15/16 green (all 9 new/moved cases across the 3 target specs,
  plus the unaffected `routes.spec.ts` and `settings.spec.ts` suites). The one failure,
  `custom-routes.spec.ts`, is a **pre-existing, already-documented** failure unrelated to this
  change: it navigates to a dead `/manager/buses` route and looks for an "Add bus request" button
  that no longer exists (the page is `ManagerVehiclesPage` at `/manager/vehicles`, button "Add
  Vehicle") — confirmed reproducing identically on `main` before this branch, and already flagged
  in the 2026-08-19 and 2026-08-20 entries above as "not investigated further" by prior sessions.
  Left as-is per that same precedent; genuinely out of scope for #28. `npm test` — 707/707 green.
  `npm run lint` — 0 errors (pre-existing warnings only, none in touched files).
- **Docs updated:** `docs/TESTING_GUIDE.md` (Auth and Session: 2 new rows; Managers: 1 new row for
  the cross-role spec); `docs/modules/AUTH.md`, `docs/modules/ACCOUNTS.md`, `docs/modules/BUSES.md`
  (Tests-covering-this-module rows).
- **Follow-ups / known issues:** `custom-routes.spec.ts`'s dead-route/stale-selector failure (see
  above) still needs a maintainer decision — is `/manager/buses` supposed to redirect, or is the
  spec just stale? — same open question three prior sessions have punted on; still out of scope
  here. `mockManagerBackend`'s `/api/manager/buses` and `/api/manager/bus-accounts` mocks are
  similarly stale (the page and its create endpoint are `/manager/vehicles` /
  `/api/manager/vehicle-accounts` now) — left in place untouched since removing them isn't needed
  to close #28 and isn't this session's call to make.

---

## 2026-08-23 — Close issue backlog: realistic error-response coverage + a real double-redirect fix (#26)

- **Branch:** claude/tender-fermi-fqpwga
- **Modules touched:** [`docs/modules/AUTH.md`](modules/AUTH.md), [`docs/modules/DASHBOARD.md`](modules/DASHBOARD.md)
- **What changed:**
  - **Fixed a real bug found while writing this coverage:** `api.js`'s `handleUnauthorized` was
    called twice for a single request whose token refresh failed — once inside the retry's
    `catch`, then again via the unconditional `isAuthFailure` check right after it, since the
    `catch` had no `return`/`throw` to stop the fall-through. That queued two competing
    `window.location.assign('/login?...')` calls per session expiry. Fixed by letting the `catch`
    fall through to the single unified handler instead of calling it itself. Verified with a
    concurrent-requests test (several queries hitting a dead session at once, sharing one refresh
    call per issue #53, all now redirecting exactly once each to the same place).
  - Added the 409/429/5xx coverage issue #26 asked for: duplicate-conflict messages on
    ManagersPage, RoutesPage, and ManagerVehiclesPage's create forms; a 429 lockout and a 5xx
    server error each showing a distinct login message (App.test.jsx already covered
    wrong-password/deactivated from issue #70); a dedicated test confirming a 5xx never clears the
    session or redirects, as the counterpart to the existing 401/403 coverage.
  - Added partial-failure isolation tests to DashboardPage and OperationsPage: one of several
    parallel queries failing (`useOperationsOverview` / `usePendingVehicleRequests`) now has a
    regression test confirming the other data still renders normally and exactly one scoped
    `ErrorState` appears, not a page-wide banner duplicated onto sections that didn't fail.
  - No other source changes — everything else here was pure test-coverage debt.
- **Why:** working the GitHub issue backlog per `docs/guides/WORKING_AN_ISSUE.md`.
- **Contract impact:** none.
- **Tests:** updated `src/__tests__/App.test.jsx`, `src/__tests__/api.auth.test.js`,
  `src/pages/__tests__/ManagersPage.test.jsx`, `src/pages/__tests__/RoutesPage.test.jsx`,
  `src/pages/__tests__/ManagerVehiclesPage.test.jsx`, `src/pages/__tests__/DashboardPage.test.jsx`,
  `src/pages/__tests__/OperationsPage.test.jsx`. `npm test` (707 passed) and `npm run lint`
  (0 errors) both green.
- **Docs updated:** `docs/TESTING_GUIDE.md` (Auth and Session, Managers, Routes, Buses and
  Requests, Dashboard sections — 9 new rows); `docs/modules/DASHBOARD.md`,
  `docs/modules/ACCOUNTS.md`, `docs/modules/OPERATIONS.md` (Tests-covering-this-module rows).
- **Follow-ups / known issues:** `docs/modules/ROUTES.md` is still the pre-existing
  `PLANNED (doc)` stub — RoutesPage's new 409 test is recorded in `TESTING_GUIDE.md` instead.
  Writing that module doc from scratch is out of scope for this test-coverage issue.

---

## 2026-08-23 — Close issue backlog: ManagerVehiclesPage/DataTable/ErrorBoundary edge-case tests (#27)

- **Branch:** claude/tender-fermi-fqpwga
- **Modules touched:** [`docs/modules/BUSES.md`](modules/BUSES.md)
- **What changed:**
  - Added the regression tests issue #27 asked for: reopening the add-vehicle dialog no longer
    risks stale field data leaking into a fresh attempt; switching Existing → Custom → Existing
    route mode within one open dialog session doesn't silently carry over the earlier pick; a
    rapid double-click on Create/Submit Request only fires one mutation (needed a stateful
    `useCreateManagerVehicle` mock — the existing static mock can't flip `isPending`, so it could
    never have caught a real regression here); an edit against a vehicle deleted in the background
    now has a regression test confirming the server's specific "Vehicle not found" message
    surfaces, not a generic fallback.
  - `DataTable`: added tests confirming page navigation is always driven by the real `data` array,
    not a caller-reported `totalCount` that undercounts it, and that a `totalCount` in the
    thousands still renders correctly.
  - `ErrorBoundary`: added a test crashing with a realistic malformed-API-payload shape
    (`undefined.map()`) instead of only the synthetic `Bomb` thrower, and confirming real content
    actually comes back after Reload (simulated via unmount/remount) rather than only checking the
    mocked `reload()` was called.
  - No source/behavior changes — this issue was pure test-coverage debt.
  - Issue #18 (gate the assignable-routes fetch behind dialog-open) was investigated again and
    left open, same conclusion as three prior passes: implementing it as written would regress the
    vehicles table's route-name column, which now depends on the same query (issue #67, filed
    after #18). Needs a maintainer scope decision, not another routine pass — see the issue's
    comment thread.
- **Why:** working the GitHub issue backlog per `docs/guides/WORKING_AN_ISSUE.md`.
- **Contract impact:** none.
- **Tests:** updated `src/pages/__tests__/ManagerVehiclesPage.test.jsx`,
  `src/components/shared/__tests__/data-table.test.jsx`,
  `src/layout/__tests__/ErrorBoundary.test.jsx`. `npm test` (697 passed) and `npm run lint`
  (0 errors) both green.
- **Docs updated:** `docs/TESTING_GUIDE.md` (Buses and Requests section, 5 new rows).
- **Follow-ups / known issues:** issue #18 still open, needs a maintainer decision (see above).

---

## 2026-08-23 — Audit remediation: tracking count, responsive tables, cache lifetime, bundle split

- **Branch:** feature/audit-remediation
- **Modules touched:** [`docs/modules/TRACKING.md`](modules/TRACKING.md)
- **What changed:**
  - Live tracking no longer contradicts itself. The header count is now `plotted.length`, the
    same set the map draws, so "2 of 5 broadcasting" can never sit above an empty map. The idle
    panel distinguishes "Waiting for coordinates…" (vehicles live, no GPS fix yet) from
    "No vehicle is broadcasting". `selectedPoint` moved into a `useMemo` that keeps the original
    invariant: a vehicle with no marker is never centred on.
  - `DataTable`'s desktop container is `overflow-x-auto` instead of `overflow-hidden`, so a wide
    table scrolls sideways rather than being clipped.
  - Query cache `gcTime` raised to 24h with `networkMode: 'offlineFirst'`, killing the cold-start
    spinner when moving between tabs. Documented in `src/lib/queryClient.js`: nothing is
    persisted to disk, so this only governs in-memory retention.
  - Vite splits `react`, `query` and `maps` vendor chunks.
- **Why:** findings from the 2026-08-17 production-readiness and offline/caching audits, and the
  2026-08-22 security assessment. Tracked in `AUDITDONE.md`.
- **Contract impact:** none. No endpoint or socket payload changed.
- **Tests:** none added; full suite re-run unchanged at 59 files / 631 passing.
- **Docs updated:** this entry.
- **Follow-ups / known issues:** `hasLiveUnplotted` recomputes per render rather than in a
  `useMemo`; harmless at fleet sizes but inconsistent with its neighbours. Separately, the suite
  is timing-flaky under CPU contention: four consecutive runs of identical source gave 0, 9, 5
  and 0 failures, the failing ones while another repo's tests shared the machine. Worth pinning
  down before it is trusted in CI.

---

## 2026-08-21 — A manager can see, and remove, who is enrolled with each driver

- **Branch:** feature/manager-enrolled-riders
- **Modules touched:** [`docs/modules/ENROLLMENT_REQUESTS.md`](modules/ENROLLMENT_REQUESTS.md),
  [`docs/modules/BUSES.md`](modules/BUSES.md) (the Drivers directory)
- **What changed:**
  - `ManagerRequestsPage` is now tabbed **Pending / Enrolled / Declined**, with the tab and an
    optional driver filter both held in the URL (`?status=`, `?driver=`). Enrolled rows carry a
    destructive **Remove**; the date column becomes Enrolled/Declined from `decidedAt`.
  - The Drivers directory gains a **Riders** column: the active count links straight to that
    driver's roster, a pending count sits beside it, and zero renders as "None" with no link.
  - Nav and breadcrumb relabelled "Requests" to "Enrollments"; the path is unchanged. The badge
    still counts PENDING only.
  - `useRemoveEnrollment` invalidates `qk.drivers` as well as the enrollment queries, so the
    Riders count drops without a manual refresh.
- **Why:** approving a request made the rider vanish from the portal, and a rider who redeems a
  public driver's key is written straight to ACTIVE and was never visible at all, so a manager
  could not see who rides with their drivers.
- **Contract impact:** consumes the backend's new `driverId` query, `riders: { active, pending }`
  on `GET /api/manager/drivers`, and `DELETE /api/manager/enrollment-requests/:id`. Backend docs
  updated in its repo (`docs/modules/ADMIN.md`, CHANGES entry the same day).
- **Tests:** `ManagerRequestsPage.test.jsx` extended to 16 cases (tabs, URL contract, filter,
  removal, per-tab empty states); 5 cases added to `ManagerAccountsPage.test.jsx` for the Riders
  column; `AppShell.test.jsx` nav-label expectations updated. Suite is 631 passing, 0 failing,
  which also clears the one pre-existing failure (the "Managed profile · relation" tag the page
  had stopped rendering, restored while rewriting that column).
- **Docs updated:** ENROLLMENT_REQUESTS module doc (purpose, key files, hooks/api/query keys),
  two new TESTING_GUIDE rows.
- **Follow-ups / known issues:** the Organization details column still prints raw field keys
  (`grade:`) even though the backend also returns labelled `organizationDetails`. Left alone as
  out of scope.

---

## 2026-08-20 — Requests table drops the email and names the organization

- **Branch:** feature/enrollment-queue-contract-doc
- **Modules touched:** enrollment requests, [`docs/modules/ENROLLMENT_REQUESTS.md`](modules/ENROLLMENT_REQUESTS.md)
- **What changed:**
  - The Account column is now Contact: the passenger's phone (falling back to the owning
    account's), with the email dropped.
  - "Organization details" is now Organization: the organization's name, then its form answers
    labelled the way that organization asked for them (`Grade: 4`, not `grade: 4`), read from the
    new `organizationDetails` payload with the raw `organizationValues` map as a fallback.
- **Why:** the column showed `grade: 4` and never said which organization asked, and the email
  took a column's width for something a manager does not act on.
- **Contract impact:** consumes the new `organization` and `passenger.organizationDetails` fields
  on `GET /api/manager/enrollment-requests` (backend change in the same session).
- **Tests:** `src/pages/__tests__/ManagerRequestsPage.test.jsx` (contact, organization, and
  fallback cases; the stale "Managed profile · relation" expectation, which the page has not
  rendered for some time, was replaced with the rider-code identity it does render).
  - Both multi-line columns (and the rest of the data columns) now pass
    `meta: { cellClassName: 'align-top' }`, supported by a small addition to `DataTable`, so the
    row reads as one line instead of staggering where a cell has a second line.
- **Docs updated:** [`docs/modules/ENROLLMENT_REQUESTS.md`](modules/ENROLLMENT_REQUESTS.md),
  two TESTING_GUIDE rows.
- **Follow-ups / known issues:** none

---

## 2026-08-20 — Requests nav badge keeps up with requests that arrive mid-session

- **Branch:** feature/enrollment-queue-contract-doc
- **Modules touched:** enrollment requests, [`docs/modules/ENROLLMENT_REQUESTS.md`](modules/ENROLLMENT_REQUESTS.md)
- **What changed:**
  - `useEnrollmentRequestCount` polls every 30s (`ENROLLMENT_COUNT_POLL_MS`) and refetches on
    window focus, instead of holding the value it fetched when the shell first mounted.
  - `useEnrollmentRequests('PENDING')` writes the length of the queue it loaded into the count
    cache, so the Requests page and the nav badge always agree.
- **Why:** a pending request was listed on the Requests page while the "Requests" nav link showed
  no badge. The shell that renders the badge never unmounts, so the count only refreshed on a
  reload or after a decision invalidated it.
- **Contract impact:** none. Same `GET /api/manager/enrollment-requests/count` endpoint.
- **Tests:** `src/hooks/__tests__/use-enrollment-requests.test.jsx` (new).
- **Docs updated:** [`docs/modules/ENROLLMENT_REQUESTS.md`](modules/ENROLLMENT_REQUESTS.md),
  TESTING_GUIDE row.
- **Follow-ups / known issues:** `src/pages/__tests__/ManagerRequestsPage.test.jsx` has one
  pre-existing failure (it expects a "Managed profile · <relation>" tag the page no longer
  renders); untouched by this change.

---

## 2026-08-19 — Record that the enrollment queue's passenger payload is now populated

- **Branch:** main
- **Modules touched:** enrollment requests — [`docs/modules/ENROLLMENT_REQUESTS.md`](modules/ENROLLMENT_REQUESTS.md)
- **What changed:** Docs only. The backend was resolving a queued request's passenger from the
  enrollment's deprecated `userId`, which the rider-profile enrollment path writes as null, so
  every request the current passenger app makes arrived as `passenger: null` and the Passenger and
  Organization details columns sat empty. Fixed backend-side; this page already read `riderCode`
  and `organizationValues` and needed no change. The contract table now lists the real passenger
  shape, including that `passenger._id` is a rider profile id.
- **Why:** Keep the contract table honest about what this page actually receives.
- **Contract impact:** `GET /api/manager/enrollment-requests` — same shape, correctly populated,
  plus `riderCode`, `contactPhone` and `organizationValues`. Backend doc:
  `TrackMe-backend/docs/modules/ADMIN.md`.
- **Tests:** none — docs only.
- **Docs updated:** `docs/modules/ENROLLMENT_REQUESTS.md` (§4 contract, §5 note).
- **Follow-ups / known issues:** `ManagerRequestsPage.test.jsx` fixtures still omit `riderCode`
  and `organizationValues`, so neither column is locked by a test.

---

## 2026-08-14 — Show location state in the drivers directory, and link it to the map
- **Branch:** main
- **Modules touched:** tracking — [`docs/modules/TRACKING.md`](modules/TRACKING.md) (new §5a, key
  files and tests rows)
- **What changed:**
  - New **Location** column on `/manager/accounts`: live / stale / offline per driver, from the
    fleet snapshot keyed back to the driver each record names. Live and stale rows are a button
    into `/manager/tracking?vehicle=<vehicleId>`; offline rows and drivers with no vehicle state
    that and link nowhere.
  - Added `useManagerFleetLive()` — the fleet query with no socket, sharing
    `qk.vehicles.managerLive()` with the tracking page so either page warms the other.
  - `ManagerTrackingPage` now reads `?vehicle=`, keeps a deep-linked vehicle through the first
    render (where the fleet snapshot has not arrived), and keeps the URL in step with the vehicle
    actually being followed.
  - **Fixed a crash on the tracking page** (found by following the new link in the browser):
    `FleetMarkers` read `Marker` and `SymbolPath`, and `MapViewport` read `LatLngBounds`, off
    `useMapsLibrary('maps')`. `Marker` is in the marker library and `SymbolPath`/`LatLngBounds` are
    in core, so every plotted vehicle threw `Cannot read properties of undefined (reading
    'CIRCLE')` and the app-level ErrorBoundary replaced the whole page. The unit test could not
    catch it: its `useMapsLibrary` mock returned one object for every library name. The mock is
    now split by library, and a marker's `icon.path` is asserted.
- **Why:** a manager reading the drivers directory could see that an account was Active but not
  whether that driver was broadcasting, and had to go to the tracking page and re-find the vehicle
  by hand.
- **Contract impact:** none — consumes the existing `GET /api/manager/vehicles/live`.
- **Tests:** updated `src/pages/__tests__/ManagerAccountsPage.test.jsx` (five location-column
  cases) and `src/pages/__tests__/ManagerTrackingPage.test.jsx` (router wrapper, deep link,
  per-library maps mock, marker icon path). Verified in the browser against the running dev
  server, not only in RTL.
- **Docs updated:** `docs/modules/TRACKING.md`, two `docs/TESTING_GUIDE.md` rows.
- **Follow-ups / known issues:** the column ages on the 30-second poll, so a driver going offline
  can read live for up to that long. `ManagerRequestsPage.test.jsx` has one failure predating this
  session ("Managed profile · Daughter").
## 2026-08-22 — Audit log "Load older activity" beyond the initial 60 (issue #12)
- **Branch:** claude/tender-fermi-yvly35
- **Modules touched:** [`docs/modules/OPERATIONS.md`](modules/OPERATIONS.md)
- **What changed:**
  - `OperationsPage.jsx`'s audit log used to hard-cap at `limit: 60` with no way to reach older
    entries — the `DataTable`'s own pager only paginates within whatever was already fetched.
  - Added a "Load older activity" button below the table: each click raises the fetch `limit` by
    60 (a real re-query via `useAuditLogs`, not a client-side re-slice) up to the backend's
    existing hard cap of 200 (`superAdminController.js`'s `getAuditLogs` already clamps `limit` to
    `Math.min(200, ...)` — no backend change needed for this). Once a full 200-row page comes
    back, the button is replaced with a note that older history isn't reachable from this view.
    Switching the manager filter resets the limit back to 60.
  - Added `aria-label="Filter audit log by manager"` to the audit manager-filter `SelectTrigger` (it
    had no accessible name before — needed to test the filter-resets-the-limit behavior, and a
    real a11y gap regardless).
- **Why:** issue #12. This is a documented stopgap, not true pagination — the backend has no
  skip/cursor param, and its `startDate`/`endDate` filters are day-granularity
  (`endOfDay.setHours(23,59,59,999)`), too coarse to use as a same-day cursor without risking
  dropped/duplicate rows. A real fix needs a backend cursor param; out of scope for this repo
  alone, flagged in `docs/modules/OPERATIONS.md` §5 rather than attempted here.
- **Contract impact:** none — uses the `limit` param the backend already accepts and clamps.
- **Tests:** extended `src/pages/__tests__/OperationsPage.test.jsx` (button appears on a full
  page, doesn't on a short page, click re-queries with a higher limit, caps at 200 with a note,
  resets to 60 on manager-filter change). `npm test` (669/669) and `npm run lint` (0 errors, only
  pre-existing warnings) both green; `npm run test:e2e` run locally (13/15 — the 2 failures are
  pre-existing, unrelated to Operations/audit log).
- **Docs updated:** `docs/modules/OPERATIONS.md` §5, `docs/TESTING_GUIDE.md` new row.
- **Follow-ups / known issues:** backend cursor/skip param for the audit log is still needed for
  true unbounded pagination (tracked in `docs/modules/OPERATIONS.md` §5, not filed as a new issue
  here — the same issue #12 covers it).

---

## 2026-08-22 — Verified the Manager/Super-Admin role boundary holds (issue #25)
- **Branch:** claude/tender-fermi-yvly35
- **Modules touched:** none in this repo (verification only, no code change here)
- **What changed:** nothing in `web-admin` — this issue asked whether the Manager/Super-Admin
  role boundary actually holds, and a prior session (2026-08-20) already did the real verification
  and landed the regression test in the backend, since only the backend can prove server-side
  enforcement (web-admin's own e2e suite mocks every response, so it can't). See
  `shazaanashraff/trackme-backend#116` (merged): both `superAdminRoutes.js` and `managerRoutes.js`
  gate with `requireRoles(...)` via `router.use()` — a Manager gets 403 on every super-admin-only
  route tried and vice versa. **Boundary holds — no gap found.**
- **Why:** closing out issue #25 with that finding, since it was left open pending a maintainer's
  confirmation.
- **Contract impact:** none.
- **Tests:** none added here; see `trackme-backend#116`'s `authz-ownership.test.js`.
- **Docs updated:** none needed — no behavior changed.
- **Follow-ups / known issues:** none.

---

## 2026-08-21 — Shrink the dashboard analytics placeholders (issue #15)
- **Branch:** claude/tender-fermi-paswzw
- **Modules touched:** [`docs/modules/DASHBOARD.md`](modules/DASHBOARD.md) (new)
- **What changed:**
  - `DashboardPage.jsx`'s "Analytics" card and `ManagerDashboardPage.jsx`'s "Booking Trend" card
    both used to be a full-height (`py-10`/`py-12`) centered empty-state block with a large icon
    and 1-2 paragraphs of copy — a lot of visible dashboard space for a feature (time-series
    charts) that doesn't exist yet. Both are now a single compact row: a label plus "Not enough
    data yet", no icon-heavy empty state.
  - Kept the exact "Not enough data yet" text (existing tests already asserted it) — only the
    surrounding markup shrank.
- **Why:** issue #15. Its acceptance criteria explicitly allowed either building a real chart or
  shrinking/removing the placeholder; shrinking was chosen since a real chart needs time-series
  data the backend doesn't return yet (documented in `DASHBOARD.md` §5).
- **Contract impact:** none — pure frontend layout change.
- **Tests:** extended `src/pages/__tests__/DashboardPage.test.jsx` and
  `src/pages/__tests__/ManagerDashboardPage.test.jsx` with a case asserting the placeholder has no
  `py-10`/`py-12` full-height-card ancestor. `npm test` (664/664), `npm run lint` (0 errors).
- **Docs updated:** `docs/modules/DASHBOARD.md` filled in from the template (was a stub);
  `docs/TESTING_GUIDE.md` Dashboard section.
- **Follow-ups / known issues:** if either dashboard endpoint ever returns real time-series data,
  replace the placeholder with a real chart in the same change (see `DASHBOARD.md` §8).

---

## 2026-08-21 — Document the vehicles-table full-fleet-load tradeoff (issue #10)
- **Branch:** claude/tender-fermi-paswzw
- **Modules touched:** [`docs/modules/BUSES.md`](modules/BUSES.md)
- **What changed:** Added a §6 gotcha to `BUSES.md` and a short code comment in
  `ManagerVehiclesPage.jsx` documenting that the vehicles table loads a manager's full fleet
  client-side (`GET /api/manager/vehicles` has no `page`/`limit` support) as a deliberate,
  currently-fine tradeoff, not an oversight — `DataTable`'s own row rendering is already paginated,
  so this is a memory/initial-fetch cost scoped to one manager's fleet, not a DOM-bloat issue.
- **Why:** issue #10. Its own acceptance criteria explicitly allows "document the tradeoff and
  revisit when fleet sizes grow" as a valid resolution when current scale doesn't warrant real
  server-side pagination yet — true today. Real pagination would be a backend contract change
  (new query params + a `pagination` response field) that no manager's fleet size currently needs.
- **Contract impact:** none — docs/comment only, no behavior change.
- **Tests:** none added — no behavior changed. `npm test` (662/662) and `npm run lint` (0 errors)
  re-run as a baseline to confirm the comment-only edit introduced no regression.
- **Docs updated:** `docs/modules/BUSES.md` §6.
- **Follow-ups / known issues:** revisit with real server-side pagination if/when a manager's fleet
  size makes the full-fetch cost actually felt.

---

## 2026-08-21 — Real self-service settings for both roles (issue #6)
- **Branch:** issue/6-settings-placeholder
- **Modules touched:** [`docs/modules/SETTINGS.md`](modules/SETTINGS.md) (new)
- **What changed:**
  - `SettingsPage.jsx` (super-admin) and `ManagerSettingsPage.jsx` (manager) no longer render a
    static "under development" placeholder card grid. Both now render a shared
    `AccountSettingsPanel` (`src/components/shared/account-settings-panel.jsx`): edit + save your
    own name, a read-only email field, and a "Change password" button that reuses the existing
    forgot-password flow (there is no dedicated authenticated change-password endpoint).
  - New `adminApi.updateOwnProfile(name)` → `PUT /api/auth/profile` (pre-existing backend route,
    generic across every role — no backend change needed) and `src/hooks/use-profile.js`'s
    `useUpdateOwnProfile()`.
  - `AppShell.jsx` now passes `onUserUpdate` into `<Outlet context={{ user, onUserUpdate }} />`;
    `App.jsx` gained `updateStoredUser()` so a saved name change is reflected in the stored session
    (and thus the topbar) immediately, without a re-login.
  - Remaining not-yet-built items (notification thresholds, operations alerts, org preferences,
    email change) are now labeled "Coming soon" instead of the old `PLANNED_SECTIONS` cards, which
    read like real settings.
- **Why:** issue #6 — both Settings pages were dead ends with zero real functionality.
- **Contract impact:** none. `PUT /api/auth/profile` already existed and was already generic
  across roles; this is a new frontend consumer of an existing endpoint, not a backend change.
- **Tests:** added `src/components/shared/__tests__/account-settings-panel.test.jsx`,
  `e2e/settings.spec.ts`; rewrote `src/pages/__tests__/SettingsPage.test.jsx` and
  `src/pages/__tests__/ManagerSettingsPage.test.jsx` for the real UI. `npm test` (662/662),
  `npm run lint` (0 errors, pre-existing warnings only), `npm run test:e2e` (new spec green; the
  two unrelated pre-existing failures — `auth.spec.ts`'s session-expiry URL match and
  `custom-routes.spec.ts`'s timeout — reproduce identically on `main` before this change).
- **Docs updated:** `docs/modules/SETTINGS.md` filled in from the template (was a stub);
  `docs/TESTING_GUIDE.md` new "Settings" section.
- **Follow-ups / known issues:** email self-service and the role-specific preference sections are
  still not implemented — see `docs/modules/SETTINGS.md` §1/§5. Issue #75 (manager account-details
  nav) depends on this landing first.

---

## 2026-08-20 — Remove docs/code orphaned by the Route Approvals / Private Routes removal (issue #23)
- **Branch:** issue/23-remove-orphaned-tracking-docs
- **Modules touched:** docs/README.md
- **What changed:**
  - `CLAUDE.md`: dropped "private-route keys, route approvals" from the app description and
    removed the `PRIVATE_ROUTES.md`/`ROUTE_APPROVALS.md` rows from the "Where to look" table —
    both pages (and their hooks) were deleted by `fee5555` and never reinstated. Live Tracking
    *was* also removed by that commit but was rebuilt afterward (`7d28648`, `6c03ed4`), so its
    doc/nav references are accurate and were left as-is.
  - `docs/README.md`: dropped `PRIVATE_ROUTES`/`ROUTE_APPROVALS` from the module-doc stub list.
  - Deleted `docs/modules/PRIVATE_ROUTES.md` and `docs/modules/ROUTE_APPROVALS.md` (stubs for
    pages that no longer exist) and `scripts/check-docs.mjs`'s matching MODULES entries.
  - Deleted `src/components/RouteComparisonPanel.jsx` + its test — confirmed orphaned (only
    referenced by its own test file, no live page imports it).
  - `e2e/custom-routes.spec.ts`: removed the two `describe` blocks that navigated to
    `/manager/route-approvals`, a route that no longer exists in `App.jsx` — they were failing
    on a dead route, not skipped/pending. Kept the still-valid "creates a custom-route driver"
    case. Removed the now-unused `MockChangeRequest` import.
  - `docs/TESTING_GUIDE.md`: removed the two traceability rows pointing at the deleted
    `ManagerRouteApprovalsPage.test.jsx`.
- **Why:** issue #23 — docs and orphaned code still referenced the removed Route Approvals /
  Private Routes manager pages.
- **Contract impact:** none — docs/dead-code cleanup only, no runtime behavior change.
- **Tests:** `e2e/custom-routes.spec.ts` trimmed (see above); no new test files.
- **Docs updated:** `CLAUDE.md`, `docs/README.md`, `docs/TESTING_GUIDE.md`, deleted
  `docs/modules/PRIVATE_ROUTES.md` + `docs/modules/ROUTE_APPROVALS.md`.
- **Follow-ups / known issues:** the remaining "creates a custom-route driver" case in
  `custom-routes.spec.ts` times out waiting for the "Add bus request" button in this sandbox —
  confirmed pre-existing on `main` (unrelated to this change, not investigated further here).

## 2026-08-19 — Sri Lanka route map as a translucent mobile background on sign-in (issue #79)
- **Branch:** claude/tender-fermi-vfb7kh
- **Modules touched:** docs/modules/AUTH.md
- **What changed:**
  - `LoginPage.jsx`'s desktop layout shows `SriLankaRouteMap` as a full side panel
    (`display: { xs: 'none', md: 'block' }`); mobile got nothing, just the plain solid
    background, losing the page's visual identity at small widths.
  - Added a second `SriLankaRouteMap` instance, `xs`-only, absolutely positioned behind the
    form at `opacity: 0.12`, wrapped in an `aria-hidden="true"` + `pointerEvents: 'none'`
    container so it's excluded from the accessibility tree and never intercepts clicks meant
    for the form — matching the acceptance criteria's "decorative background, not a competing
    UI element" requirement. The form's own container got `position: relative` (`zIndex` via
    stacking order — the form box is a later sibling) so it sits above the map layer.
    No change to the existing desktop split-panel layout.
- **Why:** issue #79 (low priority, purely visual).
- **Contract impact:** none.
- **Tests:** `src/pages/__tests__/LoginPage.test.jsx` — 1 new case: two map SVGs are present in
  the DOM (jsdom doesn't evaluate the `xs`/`md` CSS breakpoints, so both responsive copies
  always render — same reason the pre-existing map assertion has always had to rely on
  `getByRole`, not counting elements), exactly one is reachable via `getByRole('img', ...)`,
  and the second sits inside an `aria-hidden`, `pointer-events: none` wrapper. Full suite green
  (`npm test`, 666 tests). `npm run lint` clean (0 errors). `npm run build` succeeds. No manual
  mobile-viewport check — no browser/display environment in this session (the issue explicitly
  marks that as "nice-to-have, not required").
- **Docs updated:** `docs/TESTING_GUIDE.md` (Auth and Session row), `docs/modules/AUTH.md`
  (Tests table).
- **Migration:** none.
- **Follow-ups / known issues:** none.

---

## 2026-08-19 — AsyncSection keeps stale data on a background-refetch failure (issue #21)
- **Branch:** claude/tender-fermi-vfb7kh
- **Modules touched:** none of `docs/modules/` — a shared component (`AsyncSection`), not any one page, no contract change
- **What changed:**
  - `AsyncSection` (`src/components/shared/async-section.jsx`) previously replaced its `children`
    with the full `ErrorState` on *any* error — including a background refetch failing after a
    successful initial load, which silently discarded data the page had already shown (e.g. the
    Dashboard's Active Routes table, or Operations' manager detail panel), forcing the user to
    lose visibility into data they already had for no reason.
  - Now: if `data` is already present (non-empty array, or a non-null object) when `error` is
    set, `AsyncSection` keeps rendering `children` behind a warning `Alert` — "Couldn't refresh —
    showing last known data." with a Retry link — instead of replacing them. An error with no
    prior data at all (first load fails) still shows the full `ErrorState`, unchanged.
  - `AsyncSection` is shared by `DashboardPage`, `RoutesPage`, `OperationsPage`, and
    `ManagerDashboardPage` — this one component fix applies the same pattern to all four
    consistently, which is what issue #21 actually asked for ("settle on one consistent
    pattern... applied consistently").
- **Why:** issue #21. Note: the issue's other example — `DashboardPage`'s KPI `StatCard`s showing
  "stale data and an error at the same time" — turned out to already be fixed by issue #51 (a
  StatCard already replaces its value with a "—" + "Failed to load" line on any error, never a
  stale number); left that half of DashboardPage untouched since there was nothing left to fix
  there, and scoped this change to the genuinely-still-present `AsyncSection` regression.
- **Contract impact:** none.
- **Tests:** `src/components/shared/__tests__/async-section.test.jsx` — 4 new cases (banner shown
  + children kept for array data, same for object data, full `ErrorState` still shown with no
  prior data, Retry link wired through). Full suite green (`npm test`, 665 tests, including the
  existing `DashboardPage`/`RoutesPage`/`OperationsPage`/`ManagerDashboardPage` suites with no
  regressions). `npm run lint` clean (0 errors). `npm run build` succeeds.
- **Docs updated:** `docs/TESTING_GUIDE.md` — new row under Dashboard.
- **Migration:** none.
- **Follow-ups / known issues:** none.

---

## 2026-08-19 — Required-field indicators on the Manager and Vehicle forms (issue #11)
- **Branch:** claude/tender-fermi-vfb7kh
- **Modules touched:** docs/modules/ACCOUNTS.md, docs/modules/BUSES.md (no behavior/contract change — UI-only)
- **What changed:**
  - `Label` (`src/components/ui/label.jsx`) gained an optional `required` prop that renders a
    visual `*` marker. The marker renders as a sibling of the `<label>` element rather than nested
    inside it, so `label.textContent` — what `getByLabelText` matches against — stays exactly the
    original field name; this kept every pre-existing anchored query (e.g. `/^password$/i`,
    `/^email$/i`) passing unchanged.
  - Added `aria-required="true"` directly on each actually-mandatory input, which is the real
    signal assistive tech uses — the `*` is `aria-hidden` and purely decorative.
  - Marked fields: `ManagersPage` — Name, Email always; Password/Confirm Password only in create
    mode (the edit dialog's reset fields are genuinely optional, so left unmarked).
    `ManagerVehiclesPage` — Vehicle ID and Number Plate in the create wizard's step 0, Number
    Plate in the edit dialog (the only fields `validateStep`/`handleSaveEdit` actually block
    submission on). Driver Name/Password are conditionally required (only together) and Vehicle
    Name is explicitly optional, so neither got a marker.
- **Why:** issue #11 — these forms only revealed a required field was missing after a failed
  submit attempt.
- **Contract impact:** none.
- **Tests:** `src/components/ui/__tests__/primitives.test.jsx` (2 new `Label` cases: no marker by
  default, marker renders as a sibling without changing the `<label>`'s own text);
  `src/pages/__tests__/ManagersPage.test.jsx` (2 new cases: required fields marked when creating,
  edit-dialog password-reset fields correctly left unmarked); `src/pages/__tests__/
  ManagerVehiclesPage.test.jsx` (2 new cases: create-dialog and edit-dialog marking). Full suite
  green (`npm test`, 661 tests), `npm run lint` clean (0 errors, pre-existing warnings only,
  none in the changed files' logic), `npm run build` succeeds.
- **Docs updated:** `docs/TESTING_GUIDE.md` — two new rows (Managers, Buses and Requests).
- **Migration:** none.
- **Follow-ups / known issues:** issue #75 (manager account self-service settings page) will need
  the same `required` prop once that placeholder is built — noted there.

---

## 2026-08-18 — Operations manager-detail stat cards adapt to tablet widths (issue #22)
- **Branch:** issue/22-operations-tablet-grid
- **Modules touched:** [`docs/modules/OPERATIONS.md`](modules/OPERATIONS.md)
- **What changed:** the manager-detail panel's 4-stat grid (`OperationsPage.jsx`, Total
  Vehicles/Active Vehicles/Bookings/Revenue) was a fixed `grid-cols-2` with no responsive
  breakpoints. Changed to `grid-cols-1 sm:grid-cols-2` so each stat gets its own row on narrow
  widths instead of two cramped columns.
- **Why:** the fixed 2-column layout stayed cramped at all viewport widths, including
  tablet/small-laptop windows, per the 2026-08-07 quality-flaw audit.
- **Contract impact:** none — purely a Tailwind class change, no data/logic touched.
- **Tests:** none added — this is a CSS-only breakpoint change with no new behavior to assert,
  consistent with how prior CSS-only issues in this repo were handled (e.g. issue #79's PR).
  Full suite re-run green: 648/648 (no existing test asserted the old fixed-2-column class).
  `npm run lint`: 0 errors.
- **Docs updated:** docs/TESTING_GUIDE.md.
- **Follow-ups / known issues:** none.

---

## 2026-08-18 — Operations status badges stop conflating deactivation with connectivity (issue #14)
- **Branch:** issue/14-operations-status-badge
- **Modules touched:** [`docs/modules/OPERATIONS.md`](modules/OPERATIONS.md)
- **What changed:**
  - `OperationsPage.jsx`'s manager-overview and vehicle-detail tables mapped `isActive` to a
    `StatusBadge status="online"/"offline"` — but the backend exposes no live-connection signal
    for either resource, only the deactivation flag. Changed both to `active`/`suspended`
    (managers, matching `ManagersPage`'s existing label for the same field) and
    `active`/`deactivated` (vehicles).
  - Added a `deactivated` entry to `status-badge.jsx`'s `STATUS_MAP` (secondary/neutral variant,
    distinct from the danger-red `offline`/`suspended` styling — deliberate deactivation isn't an
    alarm state).
- **Why:** a super-admin scanning either table couldn't tell "this vehicle needs troubleshooting"
  from "someone deliberately deactivated it" — both rendered as the same red "Offline" badge.
- **Contract impact:** none — no backend endpoint changed; this only relabels how the existing
  `isActive` field already returned by `getOperationsOverview`/`getManagerBusDetails` is displayed.
- **Tests:** `src/pages/__tests__/OperationsPage.test.jsx` (rewrote the manager-status assertion,
  added a vehicle-detail case with an active + a deactivated vehicle),
  `src/components/shared/__tests__/status-badge.test.jsx` (new `deactivated` case). Full suite
  green: 648/648. `npm run lint`: 0 errors (pre-existing warnings only, none in touched files).
- **Docs updated:** docs/TESTING_GUIDE.md.
- **Follow-ups / known issues:** if the backend ever adds a real live-connection signal (e.g. from
  the tracking socket), this would be worth revisiting — `online`/`offline` would become accurate
  again and could stack alongside `active`/`deactivated` rather than replace it.

---

## 2026-08-18 — RoutesPage gains Edit, Deactivate/Activate, and Delete (issue #39)
- **Branch:** issue/39-routes-page-edit-delete
- **Modules touched:** [`docs/modules/ROUTES.md`](modules/ROUTES.md) (still `PLANNED` — added a
  correction to its endpoint-path note, full write-up remains a separate task)
- **What changed:**
  - `RoutesPage.jsx` (super-admin only) had create + read-only browsing but no way to fix or
    remove a route once created, despite the backend fully supporting
    `PUT /:routeId`, `PATCH /:routeId/toggle`, and `DELETE /:routeId`. Added an actions column
    (Edit / Deactivate-Activate / Delete) to the province drill-down table, reusing the exact
    `FormDialog` / `ConfirmDialog` / row-scoped-toggle-error pattern already established by
    `ManagersPage.jsx` (including issue #43's persistent, dismissible per-row error on a failed
    toggle).
  - `src/api.js`: added `updateSystemRoute`, `toggleSystemRouteStatus`, `deleteSystemRoute`.
  - `src/hooks/use-system-routes.js`: added `useUpdateSystemRoute`, `useToggleSystemRouteStatus`,
    `useDeleteSystemRoute` (all invalidate `qk.systemRoutes.all()`; delete also invalidates
    `qk.vehicles.all()` since a deleted route unassigns any vehicle still pointed at it).
  - Edit is scoped to the scalar fields (name, source, destination, distance, fare, service type)
    — stops are left as originally created, matching the issue's acceptance criteria; stop-editing
    would be a separate, larger UI (reordering, add/remove) and wasn't asked for here.
- **Why:** a super-admin had no way to fix a typo'd fare or remove a bad route from this page —
  the only path was hitting the API directly.
- **Contract impact:** none — no backend change, this page now calls three endpoints it already
  had `requireManagerOrAbove` access to (super-admin always passes `isRouteOwner`).
- **Tests:** extended `src/pages/__tests__/RoutesPage.test.jsx` (7 new cases: edit dialog
  pre-fill, save payload, toggle call, Activate-label-when-inactive, persistent toggle-error,
  delete-confirm flow, cancel-doesn't-delete) and added `e2e/routes.spec.ts` (4 Playwright cases
  against a mocked backend — edit, toggle round-trip, toggle-failure error, delete) plus
  `loginAsSuperAdmin` / `mockSuperAdminRoutesBackend` helpers in `e2e/helpers.ts`. `npm test`
  (653/653) and the new/changed e2e specs green; `custom-routes.spec.ts` (3 tests) and one
  `auth.spec.ts` session-expiry test fail pre-existing on `main` — unrelated to this change,
  see PR description.
- **Docs updated:** docs/TESTING_GUIDE.md — new row; docs/modules/ROUTES.md — corrected a stale
  note claiming the catalogue lived under `/api/bus/` (it's `/api/routes/`, confirmed against
  `backend/src/routes/routeRoutes.js`).
- **Follow-ups / known issues:** docs/modules/ROUTES.md is still an unwritten `PLANNED` doc —
  out of scope for this issue, flagging for a dedicated pass.

---

## 2026-08-17 — Confirm before discarding the add-vehicle dialog (issue #8)
- **Branch:** claude/tender-fermi-sjt7qr
- **Modules touched:** [`docs/modules/BUSES.md`](modules/BUSES.md)
- **What changed:** The 3-step add-vehicle dialog in `ManagerVehiclesPage.jsx` reset the entire
  form (including several drivers' full details) to empty on any outside-click/Escape dismissal,
  with no confirmation — one misclick could lose several minutes of real work. Added a dirty-check
  (`isCreateFormDirty`) and a "Discard changes?" confirmation (reusing the existing
  `ConfirmDialog`) that intercepts the dialog's own dismiss path (`onOpenChange`) when the form
  has unsaved data; the underlying dialog and its data stay intact until confirmed or cancelled.
  The explicit Cancel button is left as an immediate discard (a deliberate action, not an
  accidental one). Also investigated whether the orphaned `components/shared/step-rail.jsx` was
  meant to solve this per the issue's second bullet — it isn't: it's a labelled overview for an
  ungated, always-visible-sections form layout, a different navigation pattern from this dialog's
  gated wizard, and wiring it in would mean redesigning the dialog rather than a drop-in fix. Left
  an explanatory comment in the source instead of wiring it in.
- **Why:** issue #8 — quality-flaw audit finding, confirmed present.
- **Contract impact:** none — client-only UI change.
- **Tests:** `src/pages/__tests__/ManagerVehiclesPage.test.jsx` — 4 new tests: untouched form
  closes immediately on Escape with no prompt; a dirty form prompts on Escape, keeping the dialog
  and typed data intact, Cancel dismisses just the prompt; confirming Discard closes the dialog
  and resets the form; the explicit Cancel button still discards immediately without a prompt.
  Full suite green (60 files / 646 tests), lint clean.
- **Docs updated:** `docs/TESTING_GUIDE.md` (new row).
- **Follow-ups / known issues:** the edit-vehicle dialog (`FormDialog`, same page) has the same
  no-confirmation-on-dismiss pattern via `setEditVehicle(null)`, but this issue's title/acceptance
  criteria scope to the *add*-vehicle dialog specifically — left as-is, worth a follow-up issue if
  wanted.

---

## 2026-08-17 — Clear production dependency vulnerabilities
- **Branch:** main
- **Modules touched:** none — dependency maintenance, not a feature
- **What changed:** `npm audit fix` (no `--force`) bumped `react-router-dom` 7.13.1 → 7.18.2
  (same major, patch-level) and its transitive chain, closing the deserialization/XSS/open-redirect
  advisories flagged against the pre-7.18 line.
- **Why:** pre-launch security audit.
- **Contract impact:** none.
- **Tests:** none new — full suite re-run (59/59 files, 619/619 tests) on the upgraded
  react-router-dom, no regressions.
- **Docs updated:** this entry only.
- **Follow-ups / known issues:** `npm audit --production` is clean (0 vulnerabilities). Dev-only
  vite/esbuild/vitest advisories remain (never ship in the built app) — the available fix is a
  major Vite bump, deliberately not forced to avoid risking the already-verified Vercel build.

---

## 2026-08-17 — Show the managed-profile tag on the requests table
- **Branch:** main
- **Modules touched:** `docs/modules/ENROLLMENT_REQUESTS.md` (not yet updated — see follow-ups)
- **What changed:** `ManagerRequestsPage`'s "Student / employee" column now renders "Managed
  profile" (plus " · <relation>" when `passenger.relation` is set, e.g. "Managed profile ·
  Daughter") under the name when `passenger.isManagedProfile` is true. The Account column and the
  confirm-dialog label already handled the managed-profile case correctly (falling back to
  `passenger.account.email`/`phoneNumber`); only the name cell was missing this.
- **Why:** `ManagerRequestsPage.test.jsx`'s managed-profile suite already asserted this text
  existed — the test was written ahead of the implementation and caught a real gap, spotted while
  verifying the suite after a large upstream sync.
- **Contract impact:** none — `passenger.isManagedProfile`/`passenger.relation` already existed on
  the enrollment request payload; this only changed how the existing fields are displayed.
- **Tests:** no new tests — the existing `ManagerRequestsPage.test.jsx` assertion (line 133) now
  passes; full file verified green (8/8).
- **Docs updated:** none yet — `docs/modules/ENROLLMENT_REQUESTS.md` should get a line noting the
  managed-profile tag if that doc describes the requests table's columns.
- **Follow-ups / known issues:** none.

## 2026-08-17 — Operations review dialog warns a decision is final before confirming

- **Branch:** issue/77-operations-review-finality-warning
- **Modules touched:** Operations (docs/modules/OPERATIONS.md)
- **What changed:** Once a super-admin confirmed an approve/reject decision on a vehicle request,
  there was no undo, no edit-after-submit, and no visible warning beforehand that the decision
  couldn't be reversed. Checked the backend first: neither `superAdminController.js` nor
  `superAdminRoutes.js` expose any endpoint to revert or re-review a `ManagerVehicleRequest` once
  its status leaves `PENDING` — so a real undo/reopen feature isn't something this frontend-only
  session can build (it would need a new backend endpoint first, a decision beyond a single-repo
  routine to make unilaterally). Took the issue's own "at minimum" fallback instead: the approve
  and reject `ConfirmDialog` descriptions now both state plainly that the decision is final and
  cannot be reversed from this portal, so a super-admin knows before confirming, not after a
  misclick.
- **Also:** restored 5 rows in `docs/TESTING_GUIDE.md` (issues #43, #69, #61, #68, #66) that an
  earlier PR in this session (#114) accidentally reverted — see that entry's note in this file and
  the dedicated commit on this branch for the full explanation.
- **Why:** Closes #77.
- **Contract impact:** none — copy-only change, no request/response shape touched.
- **Tests:** `src/pages/__tests__/OperationsPage.test.jsx` — 2 new cases: the finality warning
  text appears in both the approve and the reject `ConfirmDialog`.
- **Docs updated:** docs/modules/OPERATIONS.md §5, docs/TESTING_GUIDE.md (Operations section).
- **Follow-ups / known issues:** if a real reopen/undo path is ever built, it needs a backend
  endpoint first (`ManagerVehicleRequest` has no state transition out of APPROVED/REJECTED today)
  — update this warning's copy to match at that point, don't just delete it.

## 2026-08-17 — ErrorState distinguishes network failures from server rejections by status

- **Branch:** issue/76-network-vs-server-rejection-errors
- **Modules touched:** Auth (docs/modules/AUTH.md)
- **What changed:** Every failure through `api.js` collapsed into the same generic `Error`, and
  `error-state.jsx`'s `humanizeError` classified it purely by sniffing the message text for words
  like "network" — which a real fetch-level failure's message doesn't reliably contain (varies by
  browser/cause: "Failed to fetch", Safari's "Load failed", a timeout `AbortError`). Rewrote
  `humanizeError` to check `error.status` first (`api.js`'s `request()` only ever sets it for a
  response that DID come back): a status-bearing error gets the existing 401/403/404/5xx-specific
  copy (or its own message verbatim if the status doesn't match one of those, unchanged behavior
  for e.g. a 400 validation rejection); an error with **no** `status` at all — regardless of
  message wording — now renders a distinct, retry-oriented "Network error. Check your connection
  and try again." Every `AsyncSection`/`ErrorState` consumer (`DashboardPage`,
  `ManagerDashboardPage`, `ManagerTrackingPage`, `OperationsPage`, `RoutesPage`) gets this for
  free from the one shared component.
- **Why:** Closes #76.
- **Contract impact:** none — client-only error-classification change, no request/response shape
  touched.
- **Tests:** `src/components/shared/__tests__/error-state.test.jsx` — 4 new cases: a simulated
  network failure (no `.status`, an unrecognized message) gets the network message; `.status`
  wins over message wording when both are present; a status-bearing but otherwise-unmatched
  rejection still shows its own message verbatim (unchanged); an `ErrorState`-level render test
  for the network case with a retry button. Verified the new tests aren't vacuous by temporarily
  reverting `error-state.jsx` and confirming they fail. One existing fixture
  (`ManagerTrackingPage.test.jsx`) used a status-less `Error('Fleet failed')` to stand in for a
  generic fetch failure — gave it `.status = 400` so it represents what it always meant to (a real
  rejection with a custom message), since under the stricter new logic a truly status-less error
  is genuinely a network failure now.
- **Docs updated:** docs/modules/AUTH.md §5, docs/modules/TRACKING.md §5 (its REST-error fixture
  touched, cross-referenced to AUTH.md rather than duplicating the logic), docs/TESTING_GUIDE.md
  (Auth and Session section).
- **Follow-ups / known issues:** this fixes the shared `ErrorState` component (query-level load
  failures on the 5 pages that use it) but does not touch the ~38 individual
  `toast(\`Failed: ${err.message}\`)` call sites across mutation handlers app-wide — those still
  show the raw backend/network message with no network-vs-rejection distinction. Auditing and
  updating every one of those is a much larger, separate piece of work outside this issue's
  acceptance criteria (which named `error.status`'s existing role, already exercised by
  `ErrorState`, as the mechanism to use — it didn't ask for an app-wide toast-copy rewrite).

## 2026-08-17 — Regression test proving login shows a distinct deactivated-account message

- **Branch:** issue/70-distinct-login-failure-messages
- **Modules touched:** Auth (docs/modules/AUTH.md — filled in from the template as part of this
  change, since the doc was still a stub)
- **What changed:** Issue #70 flagged the login error as "a single generic string for both wrong
  password and account deactivated." Verified against current `main` before changing anything:
  the backend's `authController.login` already returns a distinct 401 `"Invalid email or
  password"` vs. 403 `"Account has been deactivated. Contact super admin."`, and
  `LoginShell.handleLogin`'s catch (`setError(err.message || 'Login failed')`) already renders
  whatever the backend sent with no normalization — `LoginPage` displays it as-is. No source
  change was needed. A test already existed for the wrong-password case but none for the
  deactivated case, which is exactly what the issue's own acceptance criteria calls for
  ("a test for each distinct login-failure message") — added the missing one.
- **Why:** Closes #70.
- **Contract impact:** none — test-only change, no source modified.
- **Tests:** `src/__tests__/App.test.jsx` — new case: a 403 deactivated-account rejection shows
  its own message and explicitly asserts the wrong-password message is absent, proving the two
  don't collapse into one string.
- **Docs updated:** docs/modules/AUTH.md (written from the template — was previously an unfilled
  stub), docs/TESTING_GUIDE.md (Auth and Session section).
- **Follow-ups / known issues:** none.

## 2026-08-17 — Regression test proving Dashboard/Operations pending counts stay in sync

- **Branch:** issue/61-shared-pending-requests-invalidation
- **Modules touched:** Operations (docs/modules/OPERATIONS.md)
- **What changed:** Issue #61 flagged `DashboardPage.jsx`'s `pendingCount` and `OperationsPage.jsx`'s
  pending-request count as "two independently-fetched queries with no shared cache key or
  invalidation trigger." Verified against current `main`: both already call
  `usePendingVehicleRequests({ status: 'PENDING' })` with identical params — the same hook, same
  key — so TanStack Query already treats them as one cache entry, and
  `useReviewVehicleRequest`'s `onSuccess` already invalidates `qk.vehicleRequests.all()`, a prefix
  of that key. No source change was needed; the premise no longer holds (or never did within a
  single browser tab/QueryClient — the issue's "different tab" scenario is genuinely a separate
  QueryClient instance and out of scope for client-side cache sharing). What was missing was a
  test actually proving it, which the issue's own acceptance criteria calls for regardless. Added
  one, and confirmed it's not vacuous by temporarily removing the invalidation call and watching
  it fail (single call site, `getPendingVehicleRequests` called once more than expected) before
  reverting.
- **Why:** Closes #61.
- **Contract impact:** none — test-only change, no source modified.
- **Tests:** `src/hooks/__tests__/use-operations.test.jsx` — new case: two independent
  `usePendingVehicleRequests({status:'PENDING'})` consumers share one network call; a
  `useReviewVehicleRequest` mutation refreshes both from a single invalidation (exactly 2 total
  fetch calls: initial + one shared refetch).
- **Docs updated:** docs/modules/OPERATIONS.md §5 (documents the deliberate shared cache key —
  don't let the two call sites' params drift apart), docs/TESTING_GUIDE.md (Operations section).
- **Follow-ups / known issues:** `docs/modules/DASHBOARD.md` is still an unwritten stub (per its
  own header); not filled in here since this change touches no `DashboardPage.jsx` code and the
  issue's named owning module is `OPERATIONS.md` — same reasoning as the #63/#67 entries above for
  deferring an unrelated stub.

## 2026-08-17 — Manager status-toggle and delete failures show a persistent, specific error

- **Branch:** issue/43-manager-row-error-state
- **Modules touched:** Accounts (docs/modules/ACCOUNTS.md)
- **What changed:** `ManagersPage.jsx`'s `handleToggleStatus`/`handleConfirmDelete` showed only a
  generic `toast(\`Failed: ${err?.message}\`)` on failure — no inline, row-level, or field-level
  error, and the row just silently reverted. Added a `toggleErrors` map (`managerId -> message`)
  so a failed Activate/Deactivate now leaves a persistent, dismissible error next to that row's
  action buttons (cleared automatically on a successful retry of the same row). The delete
  `ConfirmDialog` now follows the same `deleteError`-state pattern `ManagerVehiclesPage` already
  uses (issue #48): it stays open on failure with the error shown inline via the dialog's `error`
  prop instead of only a toast.
- **Why:** Closes #43.
- **Contract impact:** none — client-only error-surfacing change.
- **Tests:** `src/pages/__tests__/ManagersPage.test.jsx` — 4 new cases: persistent row error on a
  failed toggle; dismissing that error; the error clearing on a successful retry of the same row;
  the delete `ConfirmDialog` staying open with the error shown inline on a failed delete.
- **Docs updated:** docs/modules/ACCOUNTS.md §5/§7, docs/TESTING_GUIDE.md (Managers section).
- **Follow-ups / known issues:** none.

## 2026-08-17 — Vehicle table shows a pending-deletion indicator

- **Branch:** issue/66-vehicle-delete-request-pending-indicator
- **Modules touched:** Buses (docs/modules/BUSES.md — filled in from the template as part of this
  change, since the doc was still a stub)
- **What changed:** `ManagerVehiclesPage.jsx`'s delete action is actually a request needing
  super-admin approval ("Delete Req" / "Request Vehicle Deletion"), but the Status column only
  ever showed Active/Inactive — nothing in the table indicated a deletion request was in flight
  once the confirm dialog closed. The page now also reads `useManagerRequests()` (already fetched
  elsewhere on this page's mutations, no new endpoint call), derives the set of vehicle ids with a
  PENDING `DELETE_VEHICLE` request, and shows a second "Deletion pending" badge next to the
  Active/Inactive one for matching rows. The badge clears itself via the existing query
  invalidation once the request leaves PENDING — no new polling.
- **Why:** Closes #66.
- **Contract impact:** none — reads a field (`GET /api/manager/requests`) this page's own
  mutations were already invalidating; no new request added.
- **Tests:** `src/pages/__tests__/ManagerVehiclesPage.test.jsx` — 3 new cases: badge shows for a
  PENDING `DELETE_VEHICLE` request on the matching vehicle; no badge once the request is no longer
  PENDING; no badge for a request against a different vehicle or a different request type.
- **Docs updated:** docs/modules/BUSES.md (written from the template — was previously an unfilled
  stub), docs/TESTING_GUIDE.md (Routes/Vehicles section).
- **Follow-ups / known issues:** none.

## 2026-08-17 — Enrollment-key reveal pending state is now tracked per row

- **Branch:** issue/68-per-row-reveal-key-pending-state
- **Modules touched:** Accounts (docs/modules/ACCOUNTS.md — filled in from the template as part
  of this change, since the doc was still a stub)
- **What changed:** `ManagerAccountsPage.jsx` used a single shared `useDriverEnrollmentKey()`
  mutation for the "Show key" action across every driver row, deriving each row's pending state
  from `revealKeyM.isPending && revealKeyM.variables?.driverId === driver._id`. TanStack Query's
  mutation `variables` reflects only the most recent call, so clicking "Show key" on one row then
  a different row before the first resolved could make the first row's spinner disappear while
  its request was still in flight. Added a local `revealingIds` state (`driverId -> boolean`), set
  before `mutateAsync` and cleared in a `finally`, so each row's pending state is now derived
  independently instead of off the shared mutation object.
- **Why:** Closes #68.
- **Contract impact:** none — client-only state-tracking fix, no request/response shape change.
- **Tests:** `src/pages/__tests__/ManagerAccountsPage.test.jsx` — new case simulating rapid
  clicks on two different rows' "Show key" buttons with independently-controlled deferred
  promises, asserting each row's loading/result state stays correct regardless of resolution
  order.
- **Docs updated:** docs/modules/ACCOUNTS.md (written from the template — was previously an
  unfilled stub), docs/TESTING_GUIDE.md (Accounts section).
- **Follow-ups / known issues:** `.githooks/pre-push` was not executable in this clone (so the
  docs-staleness check silently never ran on push despite `core.hooksPath` being configured) —
  fixed the file mode as part of this push since it's a one-line, zero-risk permission fix that
  the repo's own doc-check safety net depends on.

## 2026-08-17 — Rejection-reason textarea gets a length cap and inline character feedback

- **Branch:** issue/69-reject-reason-length-cap
- **Modules touched:** Operations (docs/modules/OPERATIONS.md)
- **What changed:** `ConfirmDialog`'s reason textarea had no character limit and no inline
  length feedback, so an excessively long rejection reason risked only a generic backend 400
  with no field-level indication of what was wrong. Added an optional `reasonMaxLength` prop to
  the shared `ConfirmDialog`: renders a live `n/max` character count, caps typing via the native
  `maxLength` attribute, and (for the non-typed-input edge case) disables Confirm with an inline
  "too long" message if the reason somehow exceeds the cap. `OperationsPage`'s reject-request
  dialog now passes `reasonMaxLength={500}`. `ManagerVehiclesPage`'s other `ConfirmDialog`
  consumer is unaffected — the prop is opt-in and defaults to uncapped.
- **Why:** Closes #69.
- **Contract impact:** none — client-only validation; the backend's `decisionNote` field has no
  matching schema-level cap, so this is a UI-side choice, not a mirrored contract.
- **Tests:** `src/components/shared/__tests__/confirm-dialog.test.jsx` — new cases for the
  character count, native cap, and over-limit block. `src/pages/__tests__/OperationsPage.test.jsx`
  — new case confirming the reject dialog wires `reasonMaxLength={500}` through.
- **Docs updated:** docs/modules/OPERATIONS.md §5, docs/TESTING_GUIDE.md (Operations section).
- **Follow-ups / known issues:** none.

## 2026-08-17 — Operations re-syncs the selected manager on repeated "View" clicks

- **Branch:** issue/65-operations-managerid-resync
- **Modules touched:** Operations (docs/modules/OPERATIONS.md)
- **What changed:** `OperationsPage` read `?managerId=` from the URL only as the initial
  `useState` value, so navigating "View" for a different manager from the Managers page while
  Operations stayed mounted never switched the detail panel. Added a `useEffect` watching
  `searchParams` that re-syncs `selectedManagerId` on every change, not just on first mount.
- **Why:** Closes #65.
- **Contract impact:** none — client-only navigation/state fix.
- **Tests:** `src/pages/__tests__/OperationsPage.test.jsx` — new case: renders Operations at
  `?managerId=m1`, clicks a link that navigates to `?managerId=m2` without remounting, asserts
  `useOperationManagerDetail` is called with `m2`.
- **Docs updated:** docs/modules/OPERATIONS.md §5, docs/TESTING_GUIDE.md (Operations section).
- **Follow-ups / known issues:** none.

---

## 2026-08-17 — Vercel deploy readiness: SPA rewrite
- **Branch:** main
- **Modules touched:** none of `docs/modules/` — deploy/infra config, not a feature
- **What changed:** added `vercel.json` with a catch-all rewrite to `/index.html`. The app uses
  `BrowserRouter` (`src/main.jsx`), so a static host with no rewrite rule 404s on any direct/deep
  link (e.g. refreshing on `/manager/tracking`) — Vercel doesn't fall back to `index.html` by
  default the way `vite preview`'s dev server does.
- **Why:** pre-deploy audit before putting web-admin on Vercel.
- **Contract impact:** none.
- **Tests:** none — static hosting config, not app behavior. Verified with a local
  `npm run build && npm run preview`: build succeeds, the app renders and redirects to `/login`
  correctly, and a direct request to an arbitrary deep path returns the SPA shell (200,
  `text/html`) rather than a 404 — matching what the Vercel rewrite will produce.
- **Docs updated:** this entry only.
- **Follow-ups / known issues:** `npm install` was needed to sync `node_modules` with
  `@vis.gl/react-google-maps` (already in `package.json`/lock from an earlier merged change,
  ManagerTrackingPage's map) — the build failed before that with an unresolved-import error,
  unrelated to this change itself.

## 2026-08-17 — Vehicle Requests filter keeps previous rows visible while it reloads

- **Branch:** issue/52-keep-previous-vehicle-requests
- **Modules touched:** Operations (docs/modules/OPERATIONS.md)
- **What changed:** `usePendingVehicleRequests` now sets `placeholderData: keepPreviousData`, so
  toggling the Vehicle Requests status filter (PENDING/APPROVED/REJECTED) keeps the previous
  filter's rows on screen while the next page loads instead of flashing back to a full loading
  skeleton on every toggle.
- **Why:** Closes #52.
- **Contract impact:** none — client-only query behavior change.
- **Tests:** added `src/hooks/__tests__/use-operations.test.jsx` (new file); asserts the query
  keeps showing prior data with `isPlaceholderData: true` mid-refetch, then swaps to the new data.
- **Docs updated:** docs/modules/OPERATIONS.md §5, docs/TESTING_GUIDE.md (Operations section).
- **Follow-ups / known issues:** none.

---

## 2026-08-16 — Resolve the Vehicle Requests table's Vehicle column to a friendly name
- **Branch:** issue/63-vehicle-requests-table-names
- **Modules touched:** docs/modules/OPERATIONS.md (still a stub, not filled in as part of this
  change — see Follow-ups)
- **What changed:**
  - `OperationsPage.jsx`'s `requestColumns` Vehicle column showed the bare `vehicleId` code with
    no lookup. The request's own `payload` already carries a human name — `payload.vehicle.vehicleName`
    for a `CREATE_VEHICLE_ACCOUNT` request, `payload.vehicleSnapshot.vehicleName` for a
    `DELETE_VEHICLE` one (see TrackMe-backend `managerController.createManagerVehicle` /
    `requestVehicleDelete`) — so the column now shows `"name (code)"` when either is present,
    falling back to the raw code otherwise.
  - The issue also flagged the Manager column as "only resolves a name if `managerId` happens to
    already be a populated object." Checked against the current backend
    (`superAdminController.getPendingVehicleRequests`): it always calls
    `.populate('managerId', 'name email')`, so that column's existing `i.getValue()?.name || 'None'`
    is already correct for every response this endpoint can return. No change made there — verifying
    and leaving it alone beats fixing a case that no longer occurs.
- **Why:** Closes #63 — a super-admin reviewing a request had to cross-reference the vehicle code
  against another page to know which vehicle a request was about.
- **Contract impact:** none — reads a field (`payload.vehicle.vehicleName` /
  `payload.vehicleSnapshot.vehicleName`) the backend already sends, no new request.
- **Tests:** `src/pages/__tests__/OperationsPage.test.jsx` — 1 new case (resolves to
  `"name (code)"` given a payload with a vehicle name); the existing raw-code assertion
  (`REQ_A`, no `payload`) still passes unchanged, covering the fallback. Full suite: `npm test` —
  618/619 green; the one pre-existing failure (`ManagerRequestsPage.test.jsx`) is unrelated (see
  the 2026-08-15 and 2026-08-16 #67 entries above). `npm run lint` — clean on both touched files
  (only the four pre-existing `OperationsPage.jsx` exhaustive-deps warnings, confirmed identical
  on `main` before this change).
- **Docs updated:** TESTING_GUIDE.md — new row.
- **Follow-ups / known issues:** `docs/modules/OPERATIONS.md` is still an unwritten stub (same
  pre-existing gap noted for BUSES.md in the #67 entry above) — out of scope for this one-column
  fix.

---

## 2026-08-16 — Resolve route id to a friendly name in the Vehicles table
- **Branch:** issue/67-vehicles-table-route-label
- **Modules touched:** docs/modules/BUSES.md (still a stub — source of truth is
  `ManagerVehiclesPage.jsx`; not filled in as part of this change, see Follow-ups)
- **What changed:**
  - `ManagerVehiclesPage.jsx`'s table Route column showed the raw `routeId` with no lookup,
    while the create wizard's route picker already showed `"name (code)"`. The column now looks
    the id up against the same `useManagerAssignableRoutes` list the picker uses and shows the
    same `"name (code)"` label, falling back to the raw id when the vehicle's route isn't in that
    list (an orphaned/unassignable route — same fallback the edit dropdown already uses).
- **Why:** Closes #67 — the raw code made the table harder to scan than necessary and was
  inconsistent with the rest of the page.
- **Contract impact:** none — display-only, no new API calls (reuses already-fetched route data).
- **Tests:** `src/pages/__tests__/ManagerVehiclesPage.test.jsx` — 2 new cases (resolves to
  `"name (code)"`; falls back to the raw id for an unlisted route). Full suite:
  `npm test` — 617/618 green; the one pre-existing failure
  (`ManagerRequestsPage.test.jsx` — "Managed profile · Daughter") reproduces identically on
  `main` before this change (see the 2026-08-15 entry above) and is unrelated. `npm run lint` —
  clean on both touched files (only the pre-existing `vehicles` exhaustive-deps warning on a line
  this change didn't touch).
- **Docs updated:** TESTING_GUIDE.md — new "Vehicles table route column (issue #67)" row.
- **Follow-ups / known issues:** `docs/modules/BUSES.md` is still an unwritten stub (per its own
  header) and its "source of truth" pointer names `ManagerBusesPage.jsx`/`use-buses.js`, which no
  longer exist under those names (now `ManagerVehiclesPage.jsx`/`use-vehicles.js`) — pre-existing
  drift, not introduced by this change, but flagging it since it makes the stub misleading rather
  than just incomplete. Writing the full module doc is out of scope for this one-column fix.

---

## 2026-08-15 — Fix pre-existing lint errors blocking CI on main
- **Branch:** claude/peaceful-archimedes-6ofp3h
- **Modules touched:** none (build/lint config + test files only)
- **What changed:**
  - `eslint.config.js` only declared `globals.browser`, so any `*.test.{js,jsx}` file using Node
    globals (`Buffer`, `global`) failed `no-undef`. Added a `**/*.test.{js,jsx}` /
    `**/__tests__/**` override that merges in `globals.node`.
  - `src/lib/__tests__/authSession.test.js`: dropped an unused `vi` import and two
    `eslint-disable-next-line no-global-assign` comments that were never actually suppressing
    anything (the rule only fires on reassigning `global` itself, not `global.window`).
  - `src/pages/DeveloperPage.jsx`: escaped two literal `"` characters in JSX text
    (`react/no-unescaped-entities`).
- **Why:** `main`'s "Lint & Build" CI check has been red for unrelated reasons since before this
  session, blocking three already-reviewed, ready-to-merge PRs (#101, #102, #103) from merging —
  `npm run lint` failed with 33 errors none of those PRs touched. Fixing the config here unblocks
  them without touching any product code.
- **Contract impact:** none.
- **Tests:** `npm run lint` — 0 errors (27 pre-existing warnings, all `react-hooks/exhaustive-deps`
  / `react-refresh/only-export-components`, unchanged). `npm run build` — green. `npm test` — 609/610
  green; the one pre-existing failure (`ManagerRequestsPage.test.jsx` — "Managed profile · Daughter"
  text not found) reproduces identically on `main` before this change and is unrelated (CI's
  "Lint & Build" job does not run `npm test` at all, so it wasn't blocking anything, but it's a
  real gap worth a follow-up issue).
- **Docs updated:** this entry only — no module behavior changed.
- **Migration:** none.
- **Follow-ups / known issues:** `ManagerRequestsPage.test.jsx`'s "Managed profile · Daughter"
  assertion fails on current `main` — pre-existing, not introduced here, worth filing as its own
  issue.

## 2026-08-14 — Create-vehicle wizard catches a duplicate Vehicle ID at step 0
- **Branch:** issue/49-duplicate-vehicleid-check
- **Modules touched:** vehicles/fleet (`ManagerVehiclesPage.jsx`) — no dedicated module doc yet
  (see `docs/modules/BUSES.md` stub)
- **What changed:**
  - `validateStep` now takes the already-loaded vehicles list and, at step 0,
    checks the entered `vehicleId` (case-insensitive, trimmed) against it,
    returning an error naming the field instead of letting the manager reach
    Review and get a generic server error three steps later.
- **Why:** issue #49 — duplicate Vehicle ID only surfaced after all 3 wizard steps.
- **Contract impact:** none — client-side only, using data already fetched by
  `useManagerVehicles`. The backend still rejects duplicates server-side too.
- **Tests:** `src/pages/__tests__/ManagerVehiclesPage.test.jsx` — added a case
  asserting a case-insensitive duplicate Vehicle ID is caught at step 0 and the
  wizard does not advance.
- **Docs updated:** n/a (BUSES.md remains the pre-existing stub; unrelated to
  this fix)
- **Follow-ups / known issues:** none

## 2026-08-14 — Disabling a driver now requires confirmation, like other destructive actions
- **Branch:** issue/50-confirm-disable-driver
- **Modules touched:** accounts (`ManagerAccountsPage.jsx`) — no dedicated module doc yet
  (see `docs/modules/ACCOUNTS.md` stub)
- **What changed:**
  - The "Disable driver" row-menu item now opens a `ConfirmDialog` (same
    pattern as "Replace enrollment key" / "Delete driver") stating that it
    immediately revokes the driver's ability to sign in and drive, before
    calling the existing `handleToggleActive`.
  - "Enable driver" (the reverse, low-stakes direction) still fires immediately
    with no dialog — unchanged.
- **Why:** issue #50 — disabling a driver fired immediately from the dropdown
  with no confirmation, unlike the lower-impact "Replace enrollment key" action.
- **Contract impact:** none — same `PUT` driver-update call as before, only the
  UI's confirmation step changed.
- **Tests:** `src/pages/__tests__/ManagerAccountsPage.test.jsx` — new "disable
  driver confirmation" describe block: warns before disabling, backs out on
  Cancel, disables once confirmed, and confirms enabling still has no dialog.
- **Docs updated:** n/a (ACCOUNTS.md remains the pre-existing stub; unrelated
  to this fix)
- **Follow-ups / known issues:** none
- **Follow-ups / known issues:** none

## 2026-08-14 — Vehicle edit enforces the same plate format as create
- **Branch:** issue/41-plate-validation-on-edit
- **Modules touched:** vehicles/fleet (`ManagerVehiclesPage.jsx`) — no dedicated module doc yet
  (see `docs/modules/BUSES.md` stub)
- **What changed:**
  - `handleSaveEdit` now calls `isValidPlate` before submitting and shows the same
    `PLATE_FORMAT_MESSAGE` inline error used on the create wizard, instead of
    sending an invalid plate straight to the server.
- **Why:** issue #41 — plate-format validation ran on create but not on edit.
- **Contract impact:** none — client-side only, the backend already rejects
  invalid plates.
- **Tests:** `src/pages/__tests__/ManagerVehiclesPage.test.jsx` — added a case
  asserting an invalid edit plate shows the inline error and does not call the
  update mutation.
- **Docs updated:** n/a (BUSES.md remains the pre-existing stub; unrelated to
  this fix)
- **Follow-ups / known issues:** none

## 2026-08-14 — Rebuild manager live tracking on the vehicle-scoped contract
- **Branch:** main
- **Modules touched:** tracking — [`docs/modules/TRACKING.md`](modules/TRACKING.md) (rewritten)
- **What changed:**
  - Restored `/manager/tracking` and its manager-nav entry with an Atlas Google Maps fleet map,
    current-state markers, selected-vehicle telemetry, stale/first-fix/offline states, and honest
    loading/empty/error surfaces.
  - Added `adminApi.getManagerFleetLive()` + `qk.vehicles.managerLive()`. The fleet snapshot polls
    every 30 seconds as a fallback; no breadcrumb history is fabricated because the backend stores
    one current-location document per vehicle.
  - Added `tracking-socket.js` and `useManagerFleetTracking`: one selected vehicle at a time joins
    `vehicle:subscribe`, consumes `vehicle:update` / `vehicle:status`, unsubscribes on selection or
    cleanup, and resolves the socket-vs-REST result by timestamp. The socket uses `getApiBaseUrl()`
    so Developer Mode's sandbox toggle applies to realtime too.
- **Why:** backend live location and the rider consumer were shipped on 2026-08-14, but the manager
  page named as a consumer in backend `REALTIME.md` had been deleted in `fee5555` and was never
  rebuilt. Its archived implementation depended on deleted bus rooms and history endpoints.
- **Contract impact:** consumes the additive backend `GET /api/manager/vehicles/live` and
  `vehicle:subscribe` / `vehicle:unsubscribe` / `vehicle:update` / `vehicle:status` contract from
  `TrackMe-backend/docs/modules/REALTIME.md`; no backend shape changed in this session.
- **Tests:** added `src/lib/__tests__/tracking-socket.test.js`,
  `src/hooks/__tests__/use-tracking.test.jsx`, and
  `src/pages/__tests__/ManagerTrackingPage.test.jsx`; extended API, route, and nav suites.
- **Docs updated:** `docs/modules/TRACKING.md`, `docs/TESTING_GUIDE.md`, unit/integration/E2E
  plans, tracking strategy/refactor docs, redesign page/checklist/progress docs, `docs/README.md`,
  `CLAUDE.md`, this log.
- **Follow-ups / known issues:** Google Maps requires `VITE_GOOGLE_MAPS_KEY`, a browser-restricted
  Maps JavaScript API key, and network access. Repository-wide
  `npm test` had one unrelated pre-existing failure before this work in
  `ManagerRequestsPage.test.jsx` (missing “Managed profile · Daughter”); repository-wide lint also
  remains red on pre-existing auth/developer test errors.

## 2026-08-13 — Create-vehicle flow reflects the new bootstrap-then-approval rule
- **Branch:** main
- **Modules touched:** vehicles/fleet (`ManagerVehiclesPage.jsx`) — no dedicated module doc yet
- **What changed:**
  - `handleSubmit` in `ManagerVehiclesPage.jsx` now branches on the create-vehicle
    response: `data.vehicle` present → today's "Vehicle created" toast; otherwise
    (a pending request came back) → "Vehicle creation request submitted for
    super admin approval".
  - The create wizard's review step and final submit button now read the
    manager's current vehicle count (`useManagerVehicles`, already loaded on
    this page) to say which will happen — "Create Vehicle" / "This is your
    first vehicle, so it will be created right away" for an empty fleet, or
    "Submit Request" / "…submitted for super admin approval" once they have one.
- **Why:** the backend (`POST /api/manager/vehicle-accounts`) now creates a
  manager's first vehicle outright but queues every one after that for
  super-admin approval, mirroring how vehicle deletion already works. The UI
  previously assumed every submission created a vehicle immediately.
- **Contract impact:** backend contract change — see backend `docs/CHANGES.md`,
  2026-08-13 entry. No new backend doc yet (`ADMIN.md` is still a stub).
- **Tests:** extended `src/pages/__tests__/ManagerVehiclesPage.test.jsx` — two
  new cases (immediate creation with an empty fleet vs. a submitted request
  once the manager already has a vehicle) plus three existing wizard-submit
  assertions loosened to accept either button label, since the shared test
  fixture manager already has one vehicle.
- **Docs updated:** n/a (no dedicated module doc for this page yet).
- **Follow-ups / known issues:** none.

## 2026-08-12 — Show the owning account for a managed-profile passenger; document the requests page
- **Branch:** feat/multi-rider-profiles
- **Modules touched:** [docs/modules/ENROLLMENT_REQUESTS.md](modules/ENROLLMENT_REQUESTS.md) (new)
- **What changed:**
  - `ManagerRequestsPage.jsx`: the Passenger column shows a "Managed profile · relation" tag under
    the name when `passenger.isManagedProfile`; the Email column is renamed **Account** and falls
    back to `passenger.account.email`/`phoneNumber` (two lines) when the profile itself has none;
    the Approve/Decline confirm-dialog title includes the owning account's email for a managed
    profile via a new `passengerLabel()` helper.
  - Wrote `docs/modules/ENROLLMENT_REQUESTS.md` from scratch — this page (the manager's private-
    driver enrollment approval queue) had no module doc at all before this session, a pre-existing
    gap against the "no undocumented module" rule. Linked from `docs/README.md` and `CLAUDE.md`'s
    routing table.
- **Why:** a managed rider profile (a child, an employee — see
  [backend PROFILES.md](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/PROFILES.md)) has no email/phone of its own, so
  the manager needs the account holder's contact info to identify who they're approving, not a
  blank "None".
- **Contract impact:** `backend/src/controllers/managerEnrollmentsController.js#requestSummary` now
  sends `passenger.isManagedProfile`, `passenger.relation`, `passenger.account`
  `{name, email, phoneNumber}` — additive, no existing field removed. See
  [backend PROFILES.md](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/PROFILES.md) §6 and backend
  `tests/integration/manager-enrollments-managed-profile.test.js`.
- **Tests:** `src/pages/__tests__/ManagerRequestsPage.test.jsx` — 3 new cases (managed-profile tag,
  Account column fallback, dialog title), 8/8 passing.
- **Docs updated:** this entry, new `modules/ENROLLMENT_REQUESTS.md`, `docs/README.md`, `CLAUDE.md`,
  `TESTING_GUIDE.md` new "Enrollment Requests" section.
- **Follow-ups / known issues:** `ACCOUNTS.md` remains a stub (manager/super-admin account
  management, a different surface from this page) — unrelated to this change, not addressed here.

## 2026-08-11 — Developer Mode Phase 1: sandbox toggle, test catalog, local runner
- **Branch:** feat/developer-mode-sandbox
- **Modules touched:** developer-mode (new) — [docs/modules/DEVELOPER_MODE.md](modules/DEVELOPER_MODE.md)
- **What changed:**
  - `src/lib/apiMode.js` (new): `getApiMode`/`setApiMode`/`getApiBaseUrl`/`subscribeApiMode`.
    `getApiBaseUrl()` returns the primary URL unconditionally outside `import.meta.env.DEV`.
  - `src/api.js`: `request()` and `refreshStoredAuth()` now call `getApiBaseUrl()` per-call
    instead of a module-level `API_BASE_URL` constant — the only change to existing API code.
  - `src/lib/devkit.js` (new): client for `tools/devkit/runner` (127.0.0.1:5099) — catalog fetch
    + SSE run/reset streaming. Deliberately bypasses `api.js`'s auth-aware `request()`.
  - `src/pages/DeveloperPage.jsx` (new): sandbox toggle, live `/health` readout, Reset-sandbox
    button, catalog tree grouped by repo → module → file → test with run buttons, SSE output
    panel, gap report tab.
  - `src/layout/SandboxBanner.jsx` (new) + `AppShell.jsx`: persistent banner while sandbox is
    active, rendered inside the authenticated shell.
  - `AppShell.jsx`'s `SUPER_ADMIN_NAV` and `App.jsx`'s `/developer` route both gated behind
    `import.meta.env.DEV`, same pattern as the existing `/styleguide` route.
- **Why:** ~1,200 tests across four repos with no single view of coverage, and no safe database
  to exercise CRUD against outside real dev data. See `DEVELOPER_MODE_PLAN.md` at the repo root.
- **Contract impact:** none — no backend contract changed; `backend`'s `/health` gained two
  additive fields (see backend `CHANGES.md`).
- **Tests:** `src/lib/__tests__/apiMode.test.js` (new), `src/__tests__/api.auth.test.js` (2 cases
  added), `src/pages/__tests__/DeveloperPage.test.jsx` (new). Full suite green: 571 passed.
- **Docs updated:** docs/modules/DEVELOPER_MODE.md (new), docs/README.md,
  docs/QA_UPDATE_TRIGGERS.md, docs/TESTING_GUIDE.md (Developer Mode section), CLAUDE.md
  ("Running" + non-negotiables).
- **Follow-ups / known issues:** the live browser round-trip (login → toggle → sandbox record
  absent after flipping back) was not run interactively this session; the underlying pieces
  (both `/health` endpoints, the seed script, the catalog, and the runner) were each verified
  individually against the real sandbox database and a running sandbox backend.

---

## 2026-07-22 — Documentation system rolled out
- **Branch:** main
- **Modules touched:** docs only (no `src/` change)
- **What changed:** `CLAUDE.md` rewritten as a router; added `docs/modules/` (stubs naming their
  source files), `docs/guides/` (`_MODULE_TEMPLATE`, `ADDING_A_FEATURE`, `ADDING_A_TEST`,
  `RELEASING`), this `CHANGES.md`, `CHANGELOG.md`, a rewritten `docs/README.md` index, and
  `scripts/check-docs.mjs` + `.githooks/pre-push`.
- **Why:** match the user-app/backend docs system so a session lands on the right file fast.
- **Contract impact:** none — docs only.
- **Tests:** none — docs only.
- **Docs updated:** this is the docs work.
- **Follow-ups / known issues:** run `git config core.hooksPath .githooks` once per clone;
  module docs are stubs and must be filled in by the next change touching each area.
