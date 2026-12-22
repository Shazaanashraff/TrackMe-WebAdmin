# CUSTOM ROUTES - Web Admin

Managers choose "Custom route" when adding a vehicle, watch the driver's first rides come in, and
review and confirm the route built from them. Backend: [`backend CUSTOM_ROUTES.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/CUSTOM_ROUTES.md).

**Status:** `SHIPPED` (manager only; super-admins do not see it). Replaces the v1 Route Approvals page removed in #23.

**Role:** manager only (the manager `<Routes>` tree); the backend returns only the caller's own routes.

**Consumed by:** `/manager/custom-routes`, the Vehicles page, the nav badge.

---

## 1. Purpose

Let a manager set up a school/work shuttle route without drawing it: the driver records it by driving,
the backend fits it to the roads, and the manager checks the line on a map and confirms it. Nothing goes
live to riders until the manager confirms.

## 2. Key files (one job each)

| File | Responsibility |
|---|---|
| `src/pages/ManagerCustomRoutesPage.jsx` | The list: route, vehicle/driver, status ("Recording - ride 3 of 5" / "Ready to review" / "Live"), rides, distance. Review and Re-record actions. |
| `src/components/CustomRoutePreviewModal.jsx` | Review and confirm: map (thick line over a darker outline, numbered stop pins, optional thin line per ride), stats, "rides differ" warning, name/from/to/fare, editable stops, Record more rides, Confirm. |
| `src/lib/journey.js` | `journeyLabel(route)`: "Pickup" / "Drop" for a shuttle that runs both journeys; null for a single-route vehicle (the backend tags every route PICKUP, so a lone one is not labelled). |
| `src/hooks/use-custom-routes.js` | `useCustomRoutes(status)` (polled every 30 s), `useCustomRoute(routeId)`, `useCustomRoutePendingCount` (nav badge), `useConfirmCustomRoute` / `useRecordMoreRides` / `useReRecordCustomRoute`. |
| `src/pages/ManagerVehiclesPage.jsx` | The "Custom route (driver records)" option at creation; the route column shows "Custom route - recording n of N" / "ready to review" until the route is live. |
| `src/layout/AppShell.jsx` | "Custom routes" nav item with a pending-review count (managers only). |
| `src/api.js`, `src/lib/queryKeys.js`, `src/lib/map-tokens.js` | `adminApi` calls, `qk.customRoutes.*`, line/outline/ride colours. |

## 3. Data flow

1. Add vehicle -> **Custom route** -> `POST /api/manager/vehicle-accounts` with `routeMode: 'CUSTOM'` and no `routeId`
   (a manager's later vehicles are a request a super-admin approves; the route is created on approval).
2. The Vehicles table shows "Custom route - recording 2 of 5"; the Custom routes page lists it.
3. After ride 5 the route becomes **Ready to review**, the nav shows a count, **Review** opens the modal
   (`GET /api/manager/custom-routes/:routeId`).
4. **Confirm route** -> `PATCH .../confirm` `{ routeName, source, destination, fare?, stops[] }`. Or **Record more
   rides** (+1/+2/+3) -> `POST .../record-more` when the rides differ or the line looks wrong.
5. A live route can be **Re-recorded**: the current route stays live for riders until the new line is confirmed.

## 4. Contracts

| Call | Notes |
|---|---|
| `GET /api/manager/custom-routes` | list; no geometry |
| `GET /api/manager/custom-routes/count` | `{ pendingReview }` - nav badge |
| `GET /api/manager/custom-routes/:routeId` | line (`pathPolyline`), `stops`, `runs[].pathPolyline`, `confidence`, `warning`, `isReRecording` |
| `PATCH .../confirm`, `POST .../record-more`, `POST .../rerecord` | 409 when the route is not in the right state |
| `GET /api/manager/vehicles` | rows carry `routeOrigin`, `routeStatus`, `routeProgress`, and `dropRouteId` when the shuttle also runs a Drop |

**Pickup and Drop.** A shuttle can have two custom routes: the morning Pickup (homes to school) and the afternoon Drop (school to homes). The list items carry `direction` and `pairedRouteId`; each route is reviewed and confirmed on its own. The list shows a Pickup / Drop badge under the route, the review dialog title says which journey it is (taken from the list row, since the detail call has no `direction`), and the vehicles table shows "Pickup: ... / Drop: ..." when `dropRouteId` is set.

## 5. Not visible in the UI

- The placeholder name `Recording…` is never shown as a real name (the list says "Not named yet"; the modal starts empty).
- The map uses Leaflet + OpenStreetMap tiles and `lib/polyline.js` to decode the server's encoded polylines.
- The map waits for the route ("Loading the route…"), then fits it about 0.2 s after the dialog opens
  (`FitRoute` re-measures the map once the dialog's zoom-in animation has settled; it used to open on
  central Sri Lanka). Stop pins are numbered `divIcon`s drawn in the page to match the stop list, so
  no marker image is loaded from a CDN.
- A live route being re-recorded keeps its name in the list and reads "Live · re-recording".
- A manager only ever receives their own routes; another manager's id is a 404 from the backend.

## 6. Gotchas

- The list polls every 30 s so ride progress and "ready to review" appear without a reload; the badge is fetched on every manager screen.
- Confirming twice (two tabs) gives a 409; the modal shows the message and stays open.
- With no stops agreed on by enough rides the modal says so; confirming without stops is allowed.

## 7. Tests

See [`TESTING_GUIDE.md`](../testing/TESTING_GUIDE.md) "Custom routes": `CustomRoutePreviewModal.test.jsx`,
`ManagerCustomRoutesPage.test.jsx`, `use-custom-routes.test.jsx`, `ManagerVehiclesPage.test.jsx`,
`AppShell.test.jsx`, and `e2e/custom-routes.spec.ts`.

## 8. Change protocol

1. Run the tests above green. 2. Keep HTTP in `src/api.js`. 3. Add tests for every changed state or action
(including the failure and offline cases). 4. Update this doc + the TESTING_GUIDE rows + `CHANGES.md`.
5. A contract change updates the backend's [`CUSTOM_ROUTES.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/CUSTOM_ROUTES.md).
