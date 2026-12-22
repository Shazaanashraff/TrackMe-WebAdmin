# ENROLLMENT FORM — Web Admin

The super-admin's `/enrollment-form` page: per organization, choose which extra details a rider is
asked for when they enrol with a driver's key.

**Status:** `SHIPPED`

**Role:** super-admin only — the route is in the super-admin `<Routes>` tree and in
`SUPER_ADMIN_NAV`. The manager route `/manager/enrollment-form` was removed on 2026-09-23 (see
[`ENROLLMENT_REQUESTS.md`](ENROLLMENT_REQUESTS.md)). The backend's
`/api/super-admin/organizations/*` endpoints check the role again.

---

## 1. Purpose

Full name and guardian phone are always collected. Everything else a school, university or office
asks a rider (a grade, a staff number, …) is a field in that organization's enrollment schema. This
page lets a super-admin pick an organization, then for each field tick **Include** and
**Required** and change the order, and save. The passenger app reads the saved schema when a rider
enrols; managers see the answers in [`ENROLLMENT_REQUESTS.md`](ENROLLMENT_REQUESTS.md).

## 2. Key files (one job each)

| File | Responsibility |
|---|---|
| `src/pages/EnrollmentFormPage.jsx` | Organization picker, the field list (Include / Required / move up / move down), the Unsaved badge, Save, and the unsaved-changes guard (`useBlocker` for in-app navigation, `beforeunload` for a tab close). |
| `src/hooks/use-enrollment-schema.js` | `useOrganizations(enabled)` (1 h `staleTime`), `useEnrollmentSchema({ organizationId, superAdmin })` (1 h `staleTime`), `useSaveEnrollmentSchema(...)` which invalidates that schema on success. The hooks still carry a manager branch (`qk.enrollmentSchema.manager()`), which no page uses since the manager route was removed. |
| `src/api.js` | `getOrganizations`, `getOrganizationEnrollmentSchema`, `updateOrganizationEnrollmentSchema` (and the unused manager pair `getManagerEnrollmentSchema` / `updateManagerEnrollmentSchema`, `GET`/`PUT /api/manager/organization/enrollment-schema`). |
| `src/lib/queryKeys.js` | `qk.organizations.all()`, `qk.enrollmentSchema.organization(id)`. |
| `src/lib/labels.js` | `sentenceCase()` for the service-type label. |
| `src/main.jsx` | Mounts the **data router** that `useBlocker` needs (see [`AUTH.md`](AUTH.md) "Router type"). |

## 3. Data flow

```
EnrollmentFormPage → useOrganizations(true)            → GET /api/super-admin/organizations
                   → useEnrollmentSchema({ id, true }) → GET /api/super-admin/organizations/:id/enrollment-schema
                   → useSaveEnrollmentSchema → PUT /api/super-admin/organizations/:id/enrollment-schema { fields }
                                               └─ invalidates qk.enrollmentSchema.organization(id)
```

The first organization is selected on load. The loaded `fields` are copied into local state; a
JSON snapshot of the last saved copy decides whether the form is dirty.

## 4. Contracts

| Kind | Name | Notes |
|---|---|---|
| REST | `GET /api/super-admin/organizations` | `{ data: [{ _id, name, serviceType }] }`. |
| REST | `GET /api/super-admin/organizations/:id/enrollment-schema` | `{ data: { organization: { name, serviceType }, fields: [{ key, label, enabled, required, order, … }] } }`. An organization with no saved schema gets the per-type default catalogue. |
| REST | `PUT /api/super-admin/organizations/:id/enrollment-schema` | `{ fields }` — the whole list, in order. |

Backend side: [`ADMIN.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/ADMIN.md)
and [`PROFILES.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/PROFILES.md).

## 5. Not visible in the frontend

- Only labels are shown; the field `key` and any form version stay internal.
- Unticking **Include** also clears **Required**; **Required** is disabled while a field is not
  included.
- The backend falls back to the default catalogue for an organization with no saved config, so a
  new organization always has a form.

## 6. Known gotchas

- **Do not swap the data router back to `BrowserRouter`.** `useBlocker` throws outside a data
  router and the `ErrorBoundary` replaces the whole shell. The Vitest spec mocks `useBlocker`, so
  only `e2e/enrollment-form-guard.spec.ts` catches this.
- The guard only blocks a change of **path**; a query-string change on the same page passes.

## 7. Tests covering this module

| Layer | File | What it locks |
|---|---|---|
| RTL (Vitest) | `src/pages/__tests__/EnrollmentFormPage.test.jsx` | cached schema stays editable offline, Save disabled offline with the reason, the calm offline state when nothing was ever loaded, the Unsaved flag, labels only (no internal key), the "always collected" line. |
| E2E (Playwright) | `e2e/enrollment-form-guard.spec.ts` | the page loads on the real data router with no console error; a dirty form blocks leaving with "Leave without saving?"; Cancel stays, Leave goes. |
| RTL (Vitest) | `src/layout/__tests__/AppShell.test.jsx` | the nav offers Enrollment form to a super-admin and not to a manager. |

## 7a. Offline behaviour

The schema persists to disk. Offline, a cached schema stays on screen and editable, with a
`StaleChip`; Save is disabled with an explanation. With nothing cached the page shows the
`OfflineCard`.

## 8. Change protocol

See [`MODULE_TEMPLATE.md`](../processes/templates/MODULE_TEMPLATE.md) §8. A change to the schema
shape is cross-repo: the backend and the passenger app's enrollment screens read the same fields.
