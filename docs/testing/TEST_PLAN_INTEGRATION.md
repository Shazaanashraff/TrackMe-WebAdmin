# Web Admin Integration Test Plan

Integration tests are owned by the backend service.
All CRUD and websocket integration coverage lives in the backend repo's
[`docs/testing/TEST_PLAN_INTEGRATION.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/testing/TEST_PLAN_INTEGRATION.md).

Use this file as a pointer so QA can find the canonical backend integration plan.

## Web Admin CRUD Scope

The web admin app should validate the following backend-owned flows from the browser UI and API contract point of view:
- Routes: list, read, create, update, toggle active, delete
- Super admin: dashboard, operations, vehicle requests, audit logs, app releases
- Managers: create, list, update, status toggle, delete, reset password
- Vehicles (super-admin): update a vehicle, including its organization
- Manager views: dashboard, vehicles, vehicle create/delete requests, drivers, shuttle services
  (assignment, enrollment key), enrollment requests, custom routes, notifications, current fleet
  location + selected-vehicle socket stream

## How To Test CRUD

For each flow, the test must verify:
- Success path with authenticated admin/manager session.
- Invalid form payloads, missing fields, and wrong types.
- Unauthorized access when no token is present.
- Forbidden access when the role is wrong.
- Not found for invalid resource ids.
- Conflict when the resource already exists or a dependency blocks the action.
- Error response includes `code`, `message`, and any useful `details`.

## Edge-Case Checklist

- Routes: duplicate route name, empty stops list, invalid status toggle, delete with dependent data.
- Managers: duplicate email, invalid role assignment, reset password on inactive manager.
- Vehicles: duplicate plate, delete request already pending, stale update.
- Vehicle requests: invalid review payload, duplicate decision, unauthorized audit access.
- Live location: empty fleet, live-before-first-fix, stale/offline state, forbidden cross-manager
  subscription, reconnect and REST polling fallback.

## Canonical References

- Backend CRUD and websocket matrix: [`TEST_PLAN_INTEGRATION.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/testing/TEST_PLAN_INTEGRATION.md)
- Error and edge-case guide: listed in the backend docs map, [`docs/README.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/README.md)
- Where this repo's own suites live and how to run them: [`README.md`](README.md)
