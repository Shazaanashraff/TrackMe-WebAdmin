# BUSES — Web Admin

Manager-scoped vehicle (bus) fleet management: create/edit/delete-request, route assignment, and
shuttle services (pairing a vehicle with a driver, service settings, the passenger enrollment key).

**Status:** `SHIPPED`

**Role:** **manager only** (`/manager/vehicles`). Super-admin's fleet-wide view of the same data is
[`OPERATIONS.md`](OPERATIONS.md) (system aggregates + the approval queue for the requests this
page creates) — that split is deliberate: this page is the write side for one manager's own fleet,
Operations is the super-admin read/approve side across every manager.

---

## 1. Purpose

Let a manager see, create, edit, and (via a super-admin-approved request) delete the vehicles in
their own fleet, assign each to a route, and pair it with a driver as a shuttle service. A
manager's **first** vehicle is created immediately; every vehicle after that — and every deletion —
goes through `ManagerVehicleRequest` and needs super-admin approval (see
[`ADMIN.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/ADMIN.md)).

## 2. Key files

| File | Responsibility |
|---|---|
| `src/pages/ManagerVehiclesPage.jsx` | The page: fleet table, single-step create dialog (vehicle only, no driver fields), edit dialog, delete-request `ConfirmDialog`. |
| `src/hooks/use-vehicles.js` | `useManagerVehicles`, `useManagerAssignableRoutes`, `useManagerRequests`, `useCreateManagerVehicle`, `useUpdateManagerVehicle`, `useRequestDeleteVehicle`. |
| `src/pages/VehicleAssignment.jsx` | The shuttle-service dialog (§5b), opened from Vehicles and from Drivers by the `?service=`, `?vehicle=` or `?driver=` query param. |
| `src/hooks/use-shuttles.js` | `useManagerShuttles`, `useUpdateShuttle`, `useAssignShuttle`, `useShuttleEnrollmentKey`, `useRotateShuttleKey`, `useRevertShuttleKey`. |
| `src/lib/serviceTypes.js` | Shared `SERVICE_TYPES` constant (also used by RoutesPage — issue #19). |
| `src/components/shared/organization-picker.jsx` | Category (None, School, University, Office), then an organization, with "Create new…" inline when the page passes `onCreate`. Shows the service type the choice gives. Used here and on Operations. |
| `src/lib/organization-choice.js` | `ORG_CATEGORIES`, `categoryLabel`, `serviceTypeForCategory`, `organizationError` for the picker and its forms. |

## 3. Data flow

```
ManagerVehiclesPage ──> useManagerVehicles()          ──> adminApi.getManagerVehicles()
                    ├──> useManagerAssignableRoutes()  ──> adminApi.getManagerAssignableRoutes()
                    ├──> useManagerRequests()          ──> adminApi.getManagerRequests()
                    ├──> useCreateManagerVehicle()      ──> adminApi.createManagerVehicle()
                    ├──> useUpdateManagerVehicle()      ──> adminApi.updateManagerVehicle()
                    └──> useRequestDeleteVehicle()      ──> adminApi.requestDeleteVehicle()
```

All requests go through `src/api.js` (`adminApi`). `useCreateManagerVehicle` and
`useRequestDeleteVehicle` both invalidate `qk.vehicles.all()` **and**
`qk.vehicles.managerRequests()` on success, so the fleet table and the requests list used for the
pending-deletion badge (§5) stay in sync without a manual refetch.

## 4. Contracts

| Kind | Name | Notes |
|---|---|---|
| REST | `GET /api/manager/vehicles` | The manager's own fleet. Each item carries `routeName` (string or `null`), resolved server-side from `routeId` — added for issue #18, see §5. |
| REST | `PUT /api/manager/vehicles/:vehicleId` | Update (edit dialog). |
| REST | `POST /api/manager/vehicle-accounts` | Create. First vehicle for the manager creates outright (`data.vehicle` in the response); every subsequent one creates a pending `ManagerVehicleRequest` instead — same endpoint, response shape tells you which happened. |
| REST | `POST /api/manager/vehicles/:vehicleId/delete-request` | Always a request, never an immediate delete — 409s if a PENDING `DELETE_VEHICLE` request already exists for that vehicle. |
| REST | `GET /api/manager/requests` | Every `ManagerVehicleRequest` for this manager, any type/status — this page filters it client-side to `type === 'DELETE_VEHICLE' && status === 'PENDING'` for the pending-deletion badge. |
| REST | `GET /api/manager/routes` | Assignable routes for the create/edit route pickers. |
| REST | `GET /api/manager/organizations?serviceType=` / `POST /api/manager/organizations` | The organization picker's list for a category (`useOrganizations` in `use-drivers.js`) and its inline "Create new…" (`useCreateOrganization`). |
| REST | `GET /api/manager/shuttles` | The manager's shuttle services (vehicle + driver + settings), plus `assignmentEnabled` (the backend's feature gate). |
| REST | `PUT /api/manager/vehicles/:vehicleId/assignment` | First pairing of a spare vehicle with a driver (creates the service; sends `enrollmentMode`). |
| REST | `PUT /api/manager/shuttles/:id/assignment` | Change or swap a service's vehicle/driver; carries `expectedVersions` so a stale view is refused. |
| REST | `PATCH /api/manager/shuttles/:id` | Service settings: name, organization, route, enrollment mode, status; carries `expectedVersion`. |
| REST | `GET /api/manager/shuttles/:id/enrollment-key` | Reveal the service's passenger enrollment key (not audit-logged). |
| REST | `POST /api/manager/shuttles/:id/enrollment-key/rotate` / `revert` | Replace the key (old one stops working; response carries `canRevert`) / undo the last replacement. |

Backend side: [`BUSES.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/BUSES.md) (vehicle CRUD),
[`ADMIN.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/ADMIN.md) (`ManagerVehicleRequest` approval flow).

## 5. Not visible in the frontend

- **The row's trash icon (tooltip "Request deletion") opens the dialog titled "Request Vehicle Deletion"** — this is
  not a euphemism, it genuinely only files a request; nothing is removed until a super-admin
  approves it on Operations. The Status column shows a second "Deletion pending" badge
  (`StatusBadge status="pending"`) whenever `useManagerRequests()` has a PENDING `DELETE_VEHICLE`
  request for that `vehicleId`, so the table doesn't go silent after a request is submitted
  (issue #66). The badge clears itself once the request leaves PENDING (approved/rejected) or a
  refetch drops it, purely from the existing query invalidation — no extra polling.
- **The Route field is the same validated dropdown on both create and edit** — `useManagerAssignableRoutes()` backs both; there is no free-text route entry anywhere on this page (issue #13/#40 — the edit dialog used to be free text, fixed in `887c9aa`).
- A failed delete-request keeps the `ConfirmDialog` open with the error shown inline via its
  `error` prop, and the typed reason is preserved for a retry (issue #48) — it does not silently
  revert to a toast-only failure.
- The Route table column resolves `routeId` to `"name (code)"` from each vehicle's own `routeName`
  (returned inline by `GET /api/manager/vehicles`, resolved in the backend controller), falling
  back to the raw id when the backend couldn't resolve one (issue #67). This used to come from a
  client-side lookup against the assignable-routes list — moved server-side by issue #18 (below)
  so the table no longer needs that list at all.
- **`useManagerAssignableRoutes()` only fetches while the create or edit dialog is open**
  (`enabled: createOpen || !!editVehicle`) — it backs the dialogs' route picker exclusively now
  that the table gets its route name inline (issue #18). Before issue #67 added the table's route
  column, this fetch was already dialog-only in spirit but not actually gated; issue #67 then made
  the table depend on the same query too, so gating it would have regressed the table until this
  fix separated the two consumers. Landing this needed the backend to add `routeName` to
  `GET /api/manager/vehicles` first (`backend/docs/CHANGES.md`, 2026-08-28) — the table has no
  other source for the name.

## 5a. The vehicle owns the organization (2026-12-11)

- **The vehicle is the one place the organization is set.** Its service type follows from it on the
  server (the organization's category, Public with none) and its driver takes a copy
  (backend `src/utils/vehicleOrganization.js`, see backend [`BUSES.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/BUSES.md)).
- **Add Vehicle asks for no Vehicle ID and no Service Type.** The ID is generated from the number
  plate (`VEH-<plate>-<4 chars>`); the dialog says so. The create body is the plate, name, type,
  route choice, and `organizationId` + `organizationCategory` only when one is picked.
- **Edit Vehicle has the picker instead of Service Type.** Save sends `organizationId` (null for
  None). The backend refuses an organization change that would leave the vehicle on a route for a
  different service: "Change the route first."
- **Both route lists show only routes of the vehicle's service** (`routesForService`), so a school
  vehicle is never offered a public route the backend would refuse.
- **Drivers are not created here, and the Drivers page creates no vehicles.** A driver starts
  unassigned ([`ACCOUNTS.md`](ACCOUNTS.md)); the vehicle and driver are paired in the shuttle-service
  dialog (§5b).

## 5b. Shuttle services: assignment and enrollment key (2026-12-20)

A **service** is one vehicle plus one driver with its own settings and passenger enrollment key.
`VehicleAssignment.jsx` is a full-height dialog driven by the URL: `?service=<id>` shows a service,
`?vehicle=<id>` / `?driver=<id>` open the service that vehicle or driver is on, or a first
assignment when they are on none. Both the Vehicles and Drivers pages render it.

- **Overview:** status (Ready, Paused, Needs vehicle, Needs driver), vehicle, driver, route,
  "View passengers" (links to `/manager/requests?status=ACTIVE&shuttle=<id>`), the enrollment mode
  (Automatic or Manager approval) and the enrollment key.
- **Assignment:** each vehicle/driver option says why it is unavailable (Migration required,
  Disabled, In maintenance, Too few seats, On live journey, or the service it is on). Moving an
  occupied vehicle or driver shows the other affected service and is sent as a swap with both
  services' `assignmentVersion`s. Nothing can change while the backend's `assignmentEnabled` gate is
  closed, while offline, or while an affected vehicle is on a live journey.
- **Enrollment key (`ShuttleKey`):** hidden until Show key; then Copy, Replace key (behind a
  warning that the old key stops working) and Restore previous key when `canRevert`. The reveal is a
  cached `useQuery` (`staleTime: Infinity`, 15-minute `gcTime`, `qk.shuttles.enrollmentKey(id)`);
  rotate/revert write their result into that key with `setQueryData`. The key is a credential, so
  `isCredentialQueryKey` in `src/lib/queryClient.js` keeps it out of the localStorage persister.
- Every assignment or settings change invalidates shuttles, vehicles, drivers, enrollment requests
  and the manager dashboard together (`useRefreshAssignments` in `use-shuttles.js`).
- `/manager/shuttles` (the old standalone page) redirects to `/manager/vehicles`, keeping its query
  string (`LegacyFleetLink` in `App.jsx`).

## 6. Known gotchas

- **Manager-scoped, not global.** `getManagerVehicles`/`getManagerRequests` are always scoped
  server-side to the caller's own fleet — this page must never be given a `managerId` param to
  view another manager's vehicles; that's what Operations' super-admin drill-down is for.
- The "first vehicle is immediate, later ones are a request" rule lives in the backend
  (`managerController.createManagerVehicle`), not here — don't try to infer it from response status
  codes alone without checking `data.vehicle` vs. a pending-request payload.
- `pendingDeleteVehicleIds` (the badge's backing set) is derived purely from `useManagerRequests()`
  data already being fetched for other purposes — don't add a second endpoint call for it.
- **The vehicles table loads the manager's full fleet client-side, not just a page of it (issue
  #10).** `GET /api/manager/vehicles` (`managerController.getManagerVehicles`) has no `page`/`limit`
  support — it's an unbounded `Vehicle.find({ managerId })`. `DataTable`'s own row rendering is
  already paginated (`getPaginationRowModel`, ~10 rows in the DOM at a time), so this doesn't cause
  DOM bloat; the cost is purely the initial fetch/memory size, which scales with one manager's
  fleet, not the whole system's. Deliberately not adding server-side pagination in this pass: doing
  so is a backend contract change (new query params + a `pagination` response field, mirroring the
  existing opt-in pattern in `getManagerRequests`), and no manager fleet has come close to a size
  where this is felt yet. Revisit if/when fleet sizes grow enough for this to matter — the acceptance
  criteria in issue #10 explicitly allows this as the resolution.

## 6a. Offline behaviour (Offline & Caching Audit §7)

`useManagerVehicles` persists to disk; `useManagerAssignableRoutes` and `useOrganizations` get a
1-hour `staleTime` (reference data, refetched far more often than it changes). Offline:

- The `DataTable` shows cached rows under an amber strip, or a calm `OfflineCard` if nothing is
  cached — not the red `ErrorState`. A `StaleChip` sits by the table.
- Add Vehicle, the create wizard's submit, Edit, and the delete-request confirm all gate on
  `!isOnline`; the wizard shows a "your entries are kept — reconnect to submit" note. Nothing is
  queued (a vehicle create/delete needs a visible approval result).

## 7. Tests covering this module

| Layer | File | What it locks |
|---|---|---|
| Unit | `src/components/shared/__tests__/organization-picker.test.jsx` | the picker: None by default, a category change clears the organization, no Create new without `onCreate`, name required, add failure shown, Cancel. |
| Unit | `src/pages/__tests__/ManagerVehiclesPage.test.jsx` | create dialog (route modes, plate validation, no Vehicle ID or Service Type, organization payload, routes filtered by service, adding an organization inline), edit dialog (organization prefill, None clears it) (validated route dropdown), delete-request flow incl. failure-preserves-reason (issue #48) and the pending-deletion badge (issue #66), route/vehicle table columns (issue #67). |
| Unit | `src/pages/__tests__/VehicleAssignment.test.jsx` | passenger links kept visible for empty services; an occupied move shows the affected service and sends both versions; actions disabled until the feature gate opens; a live change blocked; a legacy pairing blocks both sides; pairing a spare vehicle with a driver sets the enrollment policy. |
| Unit | `src/pages/__tests__/VehicleAssignment.key.test.jsx` | the key buttons: hidden and unfetched until Show key, Hide key, Copy to clipboard, Replace key only after confirming, Restore previous key only when `canRevert` (and its error shown on failure). |
| e2e (Playwright) | `e2e/responsive-manager.spec.ts` | the dialog opened from a driver's "View details" at 375x800 with the key revealed: no horizontal overflow. |
| Unit | `src/hooks/__tests__/use-service-keys.test.jsx` | the key reveal is a cached query (fires only when enabled, served from cache, one entry per service); rotate/revert write into `qk.shuttles.enrollmentKey(id)`. |
| Unit | `src/lib/__tests__/queryClient.test.js` | the service enrollment key is never persisted to disk. |
| e2e (Playwright) | `e2e/cross-role-onboarding.spec.ts` | a freshly-created manager's first vehicle, created via `routeMode: CUSTOM`, comes back outright (`data.vehicle`) rather than as a pending super-admin request — the create-first-vehicle-directly branch of `POST /api/manager/vehicle-accounts` (issue #28). |

## 8. Change protocol

See [`MODULE_TEMPLATE.md`](../processes/templates/MODULE_TEMPLATE.md). Role-scoped: any change needs a test
proving a super-admin route/session cannot reach this page's manager-scoped data.


## Responsive behaviour (375px floor)

Breakpoint contract for this page (Tailwind defaults, no custom screens):
base = one column, nothing side by side; `sm` (640) = content reflow, form and stat grids
regain columns; `md` (768) = structural, the sidebar becomes a Sheet and a `DataTable`
becomes a card list; `lg` (1024) = density (3 and 4 column stat grids, the tracking split).

Enforced by [`e2e/responsive-manager.spec.ts`](../../e2e/responsive-manager.spec.ts) at
375x800 in light and dark. See [`CHANGES.md`](../CHANGES.md) 2026-09-22.

Page specifics: below `md` the 9-column fleet table renders as a card per vehicle via
`DataTable`'s `renderMobileCard` — name with the plate beneath it and status, then driver, route, service and organization as a label/value list, then the same Edit
and Request deletion icon buttons. **No column is dropped**: this table has no row click and no
row-detail view, so a field hidden on a phone would be unreachable, not merely deferred. The
create and edit dialogs' form grids are `grid-cols-1 sm:grid-cols-2` (one is
`sm:grid-cols-3`).
