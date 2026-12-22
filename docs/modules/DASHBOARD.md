# DASHBOARD — Web Admin

Super-admin dashboard (`/dashboard`) and the manager dashboard (`/manager/dashboard`).

**Status:** `SHIPPED`

**Role:** both, on separate pages — `DashboardPage` in the super-admin `<Routes>` tree,
`ManagerDashboardPage` in the manager tree. The backend scopes `/api/manager/dashboard` to the caller.

---

## 1. Purpose

A landing overview for each role. The super-admin sees one Fleet card (managers, active vehicles,
and inactive vehicles and pending requests only when above zero), a "Vehicles by manager" bar chart
(the ten largest fleets) and a "Waiting for approval" list of the first five pending vehicle
requests. A manager sees one Vehicles card, a Payments preview (sample data) and the vehicles
currently on a journey. Neither page shows booking, revenue or rating figures (see below).

## 2. Key files

| File | Responsibility |
|---|---|
| `src/pages/DashboardPage.jsx` | Super-admin dashboard: the Fleet `SummaryCard`, the Vehicles by manager chart, and the Waiting for approval list. |
| `src/pages/ManagerDashboardPage.jsx` | Manager dashboard: one Vehicles card (total, active, and pending only when above zero), a 2/3 Payments preview on the left and a 1/3 "On a journey" list on the right. |
| `src/components/manager/payments-preview.jsx` | The Payments "Coming soon" section: sample monthly received/expenses chart and expense breakdown. Amounts are masked until the eye button is pressed. Sample data only, no API. |
| `src/hooks/use-dashboard.js` | `useSuperAdminDashboard()`, `useManagerDashboard()` — the two dashboard KPI queries. |
| `src/hooks/use-tracking.js` | `useManagerFleetLive()` — the fleet snapshot behind the manager's "On a journey" list (shared cache with Live tracking). |
| `src/hooks/use-count-up.js` | `useCountUp` — counts a figure up from zero when it first appears (off with reduced motion); used by `SummaryCard`. |
| `src/hooks/use-operations.js` | `useOperationsOverview()`, `usePendingVehicleRequests()` — reused by `DashboardPage` for its chart and its pending requests (not duplicated from `OperationsPage`). |
| `src/components/shared/summary-card.jsx` | One card holding a few headline figures side by side; a figure can be `hidden` (rendered only above zero) or carry an `href`. Used by both pages. |
| `src/components/shared/fleet-by-manager-chart.jsx` | The super-admin's Vehicles by manager bar chart (recharts, mounted after `useChartReady` so the bars animate in). |

## 3. Data flow

```
DashboardPage        → useSuperAdminDashboard() ──────────┐
                      → useOperationsOverview()            ├─→ adminApi.* → GET /api/super-admin/...
                      → usePendingVehicleRequests()  ──────┘

ManagerDashboardPage → useManagerDashboard() → adminApi.getManagerDashboard() → GET /api/manager/dashboard
                     → useManagerFleetLive() → GET /api/manager/vehicles/live (same cache as Live tracking)
```

## 4. Contracts (API)

| Kind | Name | Notes |
|---|---|---|
| REST | `GET /api/super-admin/dashboard` | `{ success, data: { managers: { totalManagers, activeManagers, inactiveManagers }, vehicles: { totalVehicles, activeVehicles, inactiveVehicles, maintenanceVehicles } } }`. |
| REST | `GET /api/super-admin/operations` | Reused here (not just `OperationsPage`) for the Vehicles by manager chart: per-manager active/inactive counts, the ten largest fleets. |
| REST | `GET /api/super-admin/vehicle-requests?status=PENDING` | The pending count on the Fleet card and the Waiting for approval list. |
| REST | `GET /api/manager/dashboard` | Manager-scoped server-side. `{ success, data: { serviceType, organizationName, driverCount, fleet: { totalVehicles, activeVehicles, inactiveVehicles }, pendingRequests } }`. The page shows `fleet.totalVehicles`, `fleet.activeVehicles` and `pendingRequests`. |
| REST | `GET /api/manager/vehicles/live` | The fleet snapshot; vehicles whose tracking state is not offline fill the "On a journey" list. See [`TRACKING.md`](TRACKING.md). |

Backend side: [`ADMIN.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/ADMIN.md).

## 5. Not visible in the frontend

- **No time-series data exists yet.** Neither dashboard endpoint returns a historical/daily series,
  so neither page draws a trend chart. The super-admin chart is a snapshot of current fleet sizes,
  not history.
- The Payments preview on the manager dashboard is sample data with no API behind it, labelled
  "Coming soon".

## 6. Known gotchas

- **Manager-scoped, not global.** `useManagerDashboard()` hits a manager-scoped endpoint —
  `ManagerDashboardPage` must never be given a `managerId` param to view another manager's numbers;
  that's what the super-admin's Operations drill-down is for (see `OPERATIONS.md`).
- `DashboardPage` reuses `useOperationsOverview()`/`usePendingVehicleRequests()` from
  `hooks/use-operations.js` rather than its own hooks — don't fork a duplicate query for the same
  data if you touch this page.
- Both pages assert that no booking (and, for the super-admin, no rating) figure renders; a re-add
  fails those tests on purpose.

## 7. Tests covering this module

| Layer | File | What it locks |
|---|---|---|
| RTL | `src/pages/__tests__/DashboardPage.test.jsx` | managers, vehicles and pending requests in one Fleet card; inactive and pending hidden at zero; links to Managers and Operations; no booking or rating figures; chart behind a skeleton then mounted; empty chart state; the Waiting for approval list and its empty state; error state; partial-failure isolation (issue #26) — `useOperationsOverview` failing alone keeps the Fleet card and shows the error only in the chart card; offline with a cached payload keeps the real numbers |
| RTL | `src/pages/__tests__/ManagerDashboardPage.test.jsx` | one Vehicles card, pending hidden at zero, no booking metrics, running-vehicle list linking to `/manager/tracking?vehicle=<id>`, Payments amounts hidden until the eye button is pressed |

## 7a. Offline behaviour (Offline & Caching Audit §7)

Both dashboards persist to disk (`gcTime` 24 h, non-live keys). Offline:

- Each card sits in an `AsyncSection`. With cached data it keeps the last-known numbers on screen
  under an "Offline — showing saved information" note, never "Failed to load", which is reserved
  for a genuine online failure. With nothing cached it shows the calm `OfflineCard`.

## 8. Change protocol

See [`MODULE_TEMPLATE.md`](../processes/templates/MODULE_TEMPLATE.md).


## Responsive behaviour (375px floor)

Breakpoint contract for this page (Tailwind defaults, no custom screens):
base = one column, nothing side by side; `sm` (640) = content reflow, form and stat grids
regain columns; `md` (768) = structural, the sidebar becomes a Sheet and a `DataTable`
becomes a card list; `lg` (1024) = density (3 and 4 column stat grids, the tracking split).

Enforced by [`e2e/responsive-manager.spec.ts`](../../e2e/responsive-manager.spec.ts) at
375x800 in light and dark. See [`CHANGES.md`](../CHANGES.md) 2026-09-22.

Page specifics: a `SummaryCard`'s figures sit in a `flex-wrap` row, so on a phone they wrap
under the card title instead of squeezing. The super-admin chart card and the Waiting for
approval list are `lg:grid-cols-3` (two thirds and one third), one column below `lg`.
## Manager dashboard layout (2026-10-16)

One Vehicles card holds Total, Active and Pending (pending is not rendered at zero). Below it,
two thirds is the Payments preview and one third lists vehicles currently broadcasting
(`trackingState !== 'offline'`); each links to Live tracking with that vehicle selected.
Payments is a labelled sample until a payments API exists; nothing on it comes from the backend.

## No booking metrics on the manager dashboard (2026-09-23)

The manager dashboard used to show **three** stats: Total Vehicles, Active Vehicles (with a
utilization hint) and Pending Requests, now merged into the Vehicles card. Total Revenue, Booking Summary and Booking Trend
were removed, and they should not come back without the reason below changing first.

Seat booking contradicts the shuttle model, where a rider enrols with a driver by key, and no app
ever wrote bookings. The backend removed its bookings API on 2026-12-22, and neither dashboard
endpoint returns a `bookings` (or, for the super-admin, `reviews`) aggregate any more.

`ManagerDashboardPage.test.jsx` has a case asserting no revenue or booking content renders,
so a re-add is caught rather than merely noticed.

The super-admin dashboard dropped them too when it was rebuilt around the Fleet card; its test
asserts that no booking or rating figure renders.

### Why AsyncSection wraps the summary card

Not decoration. `AsyncSection`
is what supplies the loading skeleton's `role="status"`, the error state and its retry, the
distinction between "offline" and "actually failed", and the rule that a background refetch
failing keeps the last-known numbers on screen rather than discarding them. Moving the error
state onto each figure instead would announce "Failed to load" several times at once and
lose the offline wording.
