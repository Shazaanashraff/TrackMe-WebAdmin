# OPERATIONS — Web Admin

Super-admin operational view: system overview, per-manager drill-down, pending vehicle requests, and
the audit log.

**Status:** `SHIPPED`

**Role:** **super-admin.** This is not a manager surface.

> Operations was rewritten for the Atlas redesign as super-admin oversight. The old MUI fleet
> table (service-type filter, "Edit Bus" dialog, booking toggles) is gone; manager fleet work is
> in [`BUSES.md`](BUSES.md).

---

## 1. Purpose

Give a super-admin a system-wide picture: what's happening across all managers, which vehicle requests
are waiting, and an auditable record of privileged actions. Manager-scoped fleet work lives in
[`BUSES.md`](BUSES.md); this page sits above it.

## 2. Key files

| File | Responsibility |
|---|---|
| `src/pages/OperationsPage.jsx` | The page. Reads `useSearchParams`, so tab/filter state is URL-addressable. Composes `DataTable`, `AsyncSection`, `StatusBadge`, `RelativeTime`, `StaleChip`, `ConfirmDialog`, `FormDialog`, `OrganizationPicker`. |
| `src/hooks/use-operations.js` | `useOperationsOverview()`, `useOperationManagerDetail(managerId)` (gated on `managerId`), `usePendingVehicleRequests(params)`, `useAuditLogs(params)`, `useReviewVehicleRequest()`, `useUpdateVehicle()`. |
| `src/components/shared/*` | The shared table/state/format primitives above — reuse them rather than hand-rolling. |

## 3. Data flow

```
OperationsPage ──> useOperationsOverview()      ──> adminApi.getOperationsOverview()
              ├──> useOperationManagerDetail(id) ──> adminApi.getOperationManagerDetail(id)
              ├──> usePendingVehicleRequests(params) ──> adminApi.getPendingVehicleRequests(params)
              └──> useAuditLogs(params)          ──> adminApi.getAuditLogs(params)
```

All four go through `src/api.js` (`adminApi`). Query keys come from `qk.operations.*` and
`qk.vehicleRequests.pending`.

## 4. Contracts

| Kind | Name | Notes |
|---|---|---|
| REST | `getOperationsOverview()` | `GET /api/super-admin/operations` — per-manager aggregates for the manager overview table. |
| REST | `getOperationManagerDetail(managerId)` | `GET /api/super-admin/operations/:managerId` — per-manager drill-down; query disabled until a manager is selected. |
| REST | `getPendingVehicleRequests(params)` | `GET /api/super-admin/vehicle-requests?…` — manager vehicle requests (create / delete) filtered by status (`ManagerVehicleRequest` on the backend). |
| REST | `reviewVehicleRequest(requestId, payload)` | Approve or reject one request (`PATCH /api/super-admin/vehicle-requests/:id/review`). |
| REST | `getAuditLogs(params)` | `GET /api/super-admin/audit-logs?…` — privileged-action log (`ManagerAuditLog` on the backend). |
| REST | `updateVehicle(vehicleId, payload)` | `PUT /api/vehicle/:vehicleId` `{ organizationId }` — the vehicle Edit dialog (see §6). |
| REST | `getOrganizations()` | `GET /api/super-admin/organizations` — the Edit dialog's organization list, fetched only while it is open. |

Backend side: [`ADMIN.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/ADMIN.md).

## 5. Not visible in the frontend

- **Audit entries are written by the backend**, not this page — e.g. revoking a private-route
  membership calls `writeAuditLog` in `managerPrivateRoutesController`. This page is a reader; if
  an action isn't showing up, the gap is that the controller never wrote it.
- **Tab/filter state lives in the URL** (`useSearchParams`), so views are linkable and a reload
  keeps context. Don't move it into local state.
- The selected manager also **re-syncs on `?managerId=` changes after mount**, not just on
  initial load — a `useEffect` watches `searchParams` so a second "View" click from the Managers
  page while Operations is already mounted actually switches the detail panel (issue #65). Don't
  drop this back to a one-time `useState` read.
- `usePendingVehicleRequests` uses `placeholderData: keepPreviousData` so toggling the PENDING/
  APPROVED/REJECTED filter keeps showing the previous filter's rows while the next page loads,
  instead of flashing the table back to a full loading skeleton (issue #52).
- `useOperationManagerDetail` is `enabled: Boolean(managerId)` — it won't fire until a manager is
  picked, which is why the detail pane is empty rather than loading on first paint.
- The reject-request `ConfirmDialog` passes `reasonMaxLength={500}` — a client-side cap with a live
  character count, so an excessively long reason is caught before submit instead of surfacing only
  as a generic server-error toast (issue #69). The backend's `ManagerVehicleRequest.decisionNote`
  has no matching schema-level cap; 500 is a UI-side choice, not a mirrored contract.
- **This page's "Pending Requests" stat and `DashboardPage.jsx`'s `pendingCount` deliberately share
  one cache entry**, not two independently-fetched queries — both call
  `usePendingVehicleRequests({ status: 'PENDING' })` with identical params, which TanStack Query
  hashes to the same key (`qk.vehicleRequests.pending({status:'PENDING'})`), and
  `useReviewVehicleRequest`'s `onSuccess` invalidates `qk.vehicleRequests.all()`, a prefix of that
  key. Approving/rejecting a request on this page refreshes both surfaces with a single refetch,
  no manual cross-page invalidation needed (issue #61) — keep the params identical between the two
  call sites, or this silently splits back into two cache entries.
- **The audit log's "Load older activity" button raises the fetch `limit`, it does not offset-paginate.**
  `useAuditLogs({ limit, managerId })` starts at 60 entries; each click bumps `limit` by 60 (a
  genuine new request, not a client-side re-slice of already-fetched rows) up to 200 — the hard
  cap `superAdminController.js`'s `getAuditLogs` clamps to server-side
  (`TrackMe-backend/docs/modules/ADMIN.md`). Once `limit` is 200 and the server returns exactly
  200 rows, the button is replaced with a note that older history isn't reachable from this view.
  **This is a stopgap, not real pagination** (issue #12): the backend has no skip/cursor param, and
  its `startDate`/`endDate` filters are day-granularity (`endOfDay.setHours(23,59,59,999)`), too
  coarse to use as a same-day pagination cursor without risking dropped or duplicate rows. Reaching
  further back needs a backend change (e.g. a `before`/cursor param) — out of scope for this repo
  alone; flagging here rather than inventing a client-side "page 2" that can't actually reach older
  entries. Switching the manager filter resets `limit` back to 60.
- **A review decision has no undo or reopen path anywhere — not in this UI, not in the backend.**
  Neither `superAdminController.js` nor `superAdminRoutes.js` expose any endpoint to revert or
  re-review a `ManagerVehicleRequest` once its status leaves `PENDING`. Rather than inventing a
  client-side-only "undo" that can't actually reverse the server-side effects of an approval
  (e.g. `Vehicle.create()`), the approve/reject `ConfirmDialog`'s description states plainly that
  the decision is final and cannot be reversed from this portal, so a super-admin knows before
  confirming rather than discovering it after a misclick (issue #77). If a real reopen path is
  ever built, it needs a backend endpoint first — this is not a change to make unilaterally from
  the frontend alone.

## 6. Known gotchas

- **Super-admin only.** Don't reuse these hooks on a manager page — a manager must not see
  system-wide aggregates or other managers' data.
- Fleet controls a manager owns (vehicle settings, shuttle services) live in [`BUSES.md`](BUSES.md),
  not here. Seat booking no longer exists anywhere in Track Me.
- **The vehicle Edit dialog sets the organization, not a service type** (2026-12-11). It uses the
  shared `OrganizationPicker` without "Create new", fed by `useOrganizations` from
  `use-enrollment-schema` (every organization, fetched only while the dialog is open, filtered by
  category on the page). The manager detail returns `vehicle.organization` as a bare id; the page
  takes the category from `vehicle.serviceType`. Save sends `PUT /api/vehicle/:id` with
  `{ organizationId }` only, and only when it changed, so an older vehicle with a service type but
  no organization is never quietly made public. The backend works out the service type and the
  driver's copy.
- Aggregates come from the server; don't recompute them client-side from a partial list.

## 7. Tests covering this module

| Layer | File | What it locks |
|---|---|---|
| Unit | `src/hooks/__tests__/` | query keys, `enabled` gating on `managerId` |
| Unit | `src/pages/__tests__/` | vehicle edit: organization picker, only the chosen category's organizations, prefill, None sends `organizationId: null`, no change sends nothing; overview render, empty/error states, URL param sync; partial-failure isolation — `usePendingVehicleRequests` failing alone leaves the overview table rendering normally, with exactly one scoped `ErrorState` (issue #26) |
| E2E | Playwright | super-admin reaches Operations; a manager does not |

## 7a. Offline behaviour (Offline & Caching Audit §7)

The four sections (overview, manager detail, pending requests, audit log) fail independently. Offline:

- Each `DataTable` shows its calm `OfflineCard` (or cached rows + amber strip) instead of a red
  `ErrorState` — so a dropped wifi is three calm cards plus the one app-wide `OfflineBanner`, not
  three red boxes.
- Review (Approve / Reject) and the vehicle-edit dialog gate on `!isOnline`
  (`confirmDisabled`/`submitDisabled`). The Vehicle Requests card carries a `StaleChip`, `loud` on
  the PENDING filter.
- "Load older activity" already gates on `isFetching`; unchanged.

## 8. Change protocol

See [`MODULE_TEMPLATE.md`](../processes/templates/MODULE_TEMPLATE.md). Role-scoped: any change needs a test
proving a manager cannot reach it.
