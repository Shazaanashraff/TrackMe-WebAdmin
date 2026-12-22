# ROUTES — Web Admin

The super-admin's route catalogue at `/routes`: the fixed (non-custom) routes, grouped by
province, with create, edit, activate/deactivate and delete.

**Status:** `SHIPPED`

**Role:** super-admin only — the page sits in the super-admin `<Routes>` tree in `src/App.jsx`. The
backend's `/api/routes` write endpoints check the role again; the UI gate is convenience.

---

## 1. Purpose

Let a super-admin keep the catalogue of fixed routes: a route ID, name, from/to, distance, fare,
service type, QR attendance and an ordered list of stops. Routes are grouped into Sri Lanka's nine
provinces (plus "Unassigned") so the list stays readable, and each province card names the PUBLIC
manager who covers it. Driver-recorded shuttle routes are a different module:
[`CUSTOM_ROUTES.md`](CUSTOM_ROUTES.md).

## 2. Key files (one job each)

| File | Responsibility |
|---|---|
| `src/pages/RoutesPage.jsx` | The page: province list with route counts and the province's PUBLIC manager email, the drilled-in route `DataTable`, the Create dialog (with stops), the Edit `FormDialog`, the Delete `ConfirmDialog`, row Activate/Deactivate. Validation (`validateForm`, `validateEditForm`, `getInvalidStopIds`) and `normalizeProvince` live here. |
| `src/hooks/use-system-routes.js` | `useSystemRoutes(params)` (15-minute `staleTime`, `ROUTES_STALE_TIME`), `useCreateSystemRoute`, `useUpdateSystemRoute`, `useToggleSystemRouteStatus`, `useDeleteSystemRoute`. |
| `src/hooks/use-managers.js` | `useManagers({ limit: 100 })` — read here only to show each province's PUBLIC manager. |
| `src/lib/serviceTypes.js` | `SERVICE_TYPES`, the service-type choices (shared with Vehicles and Operations). |
| `src/api.js` | `getSystemRoutes`, `createSystemRoute`, `updateSystemRoute`, `toggleSystemRouteStatus`, `deleteSystemRoute`. |
| `src/lib/queryKeys.js` | `qk.systemRoutes.{all, list(params)}`. |

## 3. Data flow

```
RoutesPage → useSystemRoutes()                → adminApi.getSystemRoutes()        → GET    /api/routes
           → useCreateSystemRoute()           → adminApi.createSystemRoute()      → POST   /api/routes
           → useUpdateSystemRoute()           → adminApi.updateSystemRoute()      → PUT    /api/routes/:routeId
           → useToggleSystemRouteStatus()     → adminApi.toggleSystemRouteStatus()→ PATCH  /api/routes/:routeId/toggle
           → useDeleteSystemRoute()           → adminApi.deleteSystemRoute()      → DELETE /api/routes/:routeId
           → useManagers({ limit: 100 })      → GET /api/super-admin/managers
```

Every mutation invalidates `qk.systemRoutes.all()`; delete also invalidates `qk.vehicles.all()`,
because deleting a route unassigns any vehicle still pointed at it. The province filter and column
sort run on the fetched array, client-side.

## 4. Contracts

| Kind | Name | Notes |
|---|---|---|
| REST | `GET /api/routes` | `{ data: Route[] }`. The page reads `routeId`, `routeName`, `source`, `destination`, `serviceType`, `qrEnabled`, `isActive`, `province`, `distance`, `fare`. |
| REST | `POST /api/routes` | `{ routeId, routeName, source, destination, distance, fare, serviceType, qrEnabled, stops: [{ stopName, order, lat, lng }], stopsCount }`. 409 when the `routeId` exists; the page shows the server's message. |
| REST | `PUT /api/routes/:routeId` | `{ routeName, source, destination, distance, fare, serviceType }` — edit leaves the stops as created. |
| REST | `PATCH /api/routes/:routeId/toggle` | Flips `isActive`. |
| REST | `DELETE /api/routes/:routeId` | Deletes the route. |

Backend side: [`ROUTES.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/ROUTES.md).

## 5. Not visible in the frontend

- The role check on writes is the backend's; a manager who reached this page would be refused.
- Province matching is forgiving: `normalizeProvince()` trims, ignores case and strips a trailing
  "Province", so `'western'`, `'WESTERN PROVINCE'` and `'Western Province'` all land in Western.
  Anything else is "Unassigned".
- A province's manager is the PUBLIC-service manager whose `province` matches; with none, the card
  says no manager is assigned. Nothing is guessed.

## 6. Known gotchas

- Stop rows are keyed by a stable `clientId`, not their index, so reordering never moves an
  invalid-field highlight onto the wrong stop.
- `type="number"` does not stop every non-number; `validateForm` rejects `NaN` distance and fare
  itself.
- A failed Activate/Deactivate leaves a dismissible error on that row (same pattern as
  `ManagersPage`); a failed delete keeps the dialog open with the error inline.
- The empty message for a province with no routes comes from the `DataTable`, not `AsyncSection`
  (whose own empty check is off here).

## 7. Tests covering this module

| Layer | File | What it locks |
|---|---|---|
| RTL (Vitest) | `src/pages/__tests__/RoutesPage.test.jsx` | create and validation (incl. NaN guard and stop rows keyed by id), province grouping and normalisation, the province manager email, the per-province empty state, Edit / Activate-Deactivate / Delete with row-scoped errors, the 409 duplicate message, QR attendance in the create payload. |
| E2E (Playwright) | `e2e/routes.spec.ts` | Edit, Deactivate/Activate and Delete on the real page, backend mocked. |

The rows are in [`TESTING_GUIDE.md`](../testing/TESTING_GUIDE.md) ("Routes page flow" and the
`RoutesPage` rows that follow it).

## 7a. Offline behaviour

`useSystemRoutes` persists to disk. The page sits in an `AsyncSection`, so offline it keeps the
cached catalogue (or shows the `OfflineCard`) with a `StaleChip` in the list header. Add route and
the row Edit / Activate-Deactivate / Delete buttons are disabled while offline, as are the dialogs'
submit buttons.

## 8. Change protocol

See [`MODULE_TEMPLATE.md`](../processes/templates/MODULE_TEMPLATE.md) §8. A change to the payload
of any of the five calls updates §4 here and the backend's `ROUTES.md` in the same change.
