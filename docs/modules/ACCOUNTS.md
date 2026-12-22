# ACCOUNTS — Web Admin

Manager accounts (super-admin CRUD) and driver accounts (manager CRUD), including the audited
driver-password view.

**Status:** `SHIPPED`

**Role:** split by page — `ManagersPage` is **super-admin only** (manages `Manager` accounts);
`ManagerAccountsPage` (the manager's "Drivers" page) is **manager only** (manages that manager's
own `Driver` accounts). Neither page is reachable by the other role — see
[`../../src/App.jsx`](../../src/App.jsx)'s two role-branched `<Routes>` trees.

> **Moved out (2026-12-20):** enrollment keys and vehicle-driver pairing used to live on the
> Drivers page. They now belong to the shuttle **service** (one vehicle + one driver), handled by
> `VehicleAssignment.jsx` — see [`BUSES.md`](BUSES.md) §5b. The Drivers page links into that
> dialog; it no longer shows keys, riders or live location.

---

## 1. Purpose

Let a super-admin create/edit/deactivate/delete/reset manager accounts (`ManagersPage.jsx`), and
let a manager create/edit/disable/retire/reset driver accounts under their own fleet, including an
audited view of a driver's password (`ManagerAccountsPage.jsx`). The audit trail for privileged
actions is read separately in [`OPERATIONS.md`](OPERATIONS.md) — this doc is the write side only.

## 2. Key files

| File | Responsibility |
|---|---|
| `src/pages/ManagersPage.jsx` | Super-admin: manager directory, create/edit/deactivate/delete, password reset. |
| `src/pages/ManagerAccountsPage.jsx` | Manager: driver directory (Driver, Driver ID, Phone, Organization, Vehicle, Status), an All / Assigned / Unassigned filter, Add Driver, edit, disable/enable, retire, view and reset password. Opens `VehicleAssignment` for "Assign vehicle" / "View details". |
| `src/hooks/use-managers.js` | `useManagers`, `useCreateManager`, `useUpdateManager`, `useUpdateManagerStatus`, `useDeleteManager`, `useResetManagerPassword`. |
| `src/hooks/use-drivers.js` | `useManagerDrivers`, `useOrganizations`, `useCreateOrganization`, `useCreateDriver`, `useUpdateDriver`, `useDeleteDriver`, `useResetDriverPassword`, `useDriverPassword`. |
| `src/hooks/use-shuttles.js` | `useManagerShuttles` — read here only to label each driver's organization and vehicle from their service. |
| `src/components/shared/confirm-dialog.jsx` | Shared confirm/reject-with-reason modal, reused for disable-driver and delete flows. |

## 3. Data flow

```
ManagersPage        ──> useManagers()/useCreateManager()/…       ──> adminApi.*Manager*() ──> /api/super-admin/managers…
ManagerAccountsPage ──> useManagerDrivers()/useCreateDriver()/…  ──> adminApi.*Driver*()  ──> /api/manager/drivers…
                    └─> useManagerShuttles()                     ──> adminApi.getManagerShuttles() ──> /api/manager/shuttles
```

All requests go through `src/api.js` (`adminApi`), the one HTTP layer: its `request()` helper
attaches the bearer token and handles 401 refresh/redirect. Query keys come from `qk.managers.*` /
`qk.drivers.*`; mutations invalidate them in `onSuccess`.

## 4. Contracts

| Kind | Name | Notes |
|---|---|---|
| REST | `GET /api/super-admin/managers` | Manager directory (paginated params passed through). |
| REST | `POST /api/super-admin/managers` | Create manager. |
| REST | `PUT /api/super-admin/managers/:id` | Update manager. |
| REST | `PATCH /api/super-admin/managers/:id/status` | Activate/deactivate manager. |
| REST | `DELETE /api/super-admin/managers/:id` | Delete manager (unassigns their vehicles — invalidates `qk.vehicles.all()` too). |
| REST | `PATCH /api/super-admin/managers/:id/reset-password` | Super-admin resets a manager's password. |
| REST | `GET/POST/PUT/DELETE /api/manager/drivers[/:id]` | Driver CRUD, manager-scoped server-side. Create takes no vehicle and no organization. |
| REST | `GET /api/manager/drivers/:id/password` | Returns the driver's password in the clear — **audit-logged on every call server-side** (`DRIVER_PASSWORD_VIEWED`); never prefetch or call outside a direct manager request. |
| REST | `PUT /api/manager/drivers/:id/password` | Manager resets a driver's password (`{ password }`). |

Backend side: [`ADMIN.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/ADMIN.md) (manager CRUD, audit log),
[`DRIVER.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/DRIVER.md) (driver accounts), four-collection identity
model in [`AUTH.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/AUTH.md).

## 5. Not visible in the frontend

- **The password view is a mutation, not a query** — the server audit-logs every call
  (`DRIVER_PASSWORD_VIEWED`), so `useDriverPassword` is deliberately `useMutation`, fired only from
  the row menu's "View password" and never cached, retried, or background-refetched. The dialog
  shows the password with the driver's sign-in ID, says the view was recorded, and drops the
  password from state when it closes.
- **Disabling a driver asks first; enabling does not** — disabling revokes sign-in immediately, so
  it routes through `ConfirmDialog`; re-enabling is one click since it's reversible.
- Deleting a manager cascades to unassigning their vehicles client-side (query invalidation), but
  the actual vehicle-unassignment happens server-side — this page doesn't recompute it.
- **A failed status toggle or delete never just reverts silently.** `ManagersPage` tracks a
  `toggleErrors` map (`managerId -> message`) so a failed Activate/Deactivate leaves a persistent,
  dismissible error next to that row's action buttons instead of only a transient toast; it clears
  on a successful retry of that same row. The delete `ConfirmDialog` stays open on failure with
  the error shown inline via its `error` prop (issue #43).

## 6. Known gotchas

- **Role scoping is not cosmetic.** `ManagersPage` hooks must never be reachable from a manager
  route and vice versa — the backend is the real gate, but a UI regression that let one role reach
  the other's page would still be a bug worth its own test.
- **Add Driver creates an unassigned driver.** No vehicle field and no organization fields; the
  form points to the Vehicles page, where a vehicle is paired with a driver as a shuttle service
  (and where passenger enrollment policy is set). Edit Driver shows the organization read-only (it
  comes from the driver's service) and never sends `organizationId`.
- **Legacy pairings.** A driver who has a vehicle but no shuttle service shows "Migration
  required" and cannot be reassigned from here until migrated.
- The password-view endpoint returns the plaintext password and **is** audit-logged — do not add
  caching, prefetch-on-hover, or any path that calls it without a direct user action.

## 7. Tests covering this module

| Layer | File | What it locks |
|---|---|---|
| Unit | `src/pages/__tests__/ManagersPage.test.jsx` | manager directory CRUD, persistent row-scoped status-toggle error + inline delete-failure error (issue #43), required-field asterisk + `aria-required` on Name/Email/(create-mode) Password/Confirm (issue #11); 409 duplicate-email conflict shows the server's message (issue #26). |
| Unit | `src/pages/__tests__/ManagerAccountsPage.test.jsx` | driver directory columns, Driver IDs and legacy assignments, plate-first vehicle cell linking to its service, no inline passwords or key controls, disable-driver confirmation (issue #50), unassigned-driver onboarding and validation, the audited password view, edit shows the organization read-only. |
| Unit | `src/components/shared/__tests__/confirm-dialog.test.jsx` | shared confirm/reject-with-reason modal behaviour reused by disable-driver here. |
| e2e (Playwright) | `e2e/cross-role-onboarding.spec.ts` | a super-admin creates a manager via the real Add Manager dialog, then that manager does a real click-through sign-in and creates their first vehicle (issue #28). |

## 7a. Offline behaviour (Offline & Caching Audit §7)

`useManagers` / `useManagerDrivers` persist to disk. Offline:

- The `DataTable` shows cached rows under an amber "Offline — showing saved information" strip, or a
  calm `OfflineCard` if nothing is cached — never the red `ErrorState`. A `StaleChip` sits by the
  table.
- Every mutating control gates on `!isOnline` with an "Unavailable offline" note: ManagersPage's
  Add / Edit / Activate-Deactivate / Delete and the FormDialog/ConfirmDialog submits;
  ManagerAccountsPage's Add Driver and the row menu (edit, view / reset password, enable/disable,
  retire).

## 8. Change protocol

See [`MODULE_TEMPLATE.md`](../processes/templates/MODULE_TEMPLATE.md). A role-scoping change needs a test
proving the other role still cannot reach it.


## Responsive behaviour (375px floor)

Breakpoint contract for this page (Tailwind defaults, no custom screens):
base = one column, nothing side by side; `sm` (640) = content reflow, form and stat grids
regain columns; `md` (768) = structural, the sidebar becomes a Sheet and a `DataTable`
becomes a card list; `lg` (1024) = density (3 and 4 column stat grids, the tracking split).

Enforced by [`e2e/responsive-manager.spec.ts`](../../e2e/responsive-manager.spec.ts) at
375x800 in light and dark. See [`CHANGES.md`](../CHANGES.md) 2026-09-22.

Page specifics: below `md` the driver directory renders a card per driver — name, the status
`Badge` and the actions `DropdownMenu`, then Driver ID, phone, organization and vehicle as a
label/value list, the email on its own full-width line (it is one long unbreakable token), and a
full-width "Assign vehicle" / "View details" button. The email has no desktop column but is kept
on the card and in the edit dialog. The same spec opens a driver's service dialog from that
"View details" button and reveals the enrollment key, the portal's tightest row.
