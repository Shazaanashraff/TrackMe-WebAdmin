# TRACKING — Web Admin

The manager fleet map: see the current state of every owned vehicle, select one, and follow that
vehicle live over Socket.IO.

**Status:** `SHIPPED`

**Role:** manager only. The backend scopes the REST fleet and every socket subscription to the
authenticated manager's `Vehicle.managerId`.

> Rewritten 2026-08-14 against the rebuilt vehicle-scoped backend contract. The previous version
> documented deleted history endpoints and `bus:update` / `manager:join-bus` rooms that no longer
> existed.

---

## 1. Purpose

Give a manager operational visibility of their fleet without inventing location history the
backend does not store. REST bootstraps every vehicle's current position and polls every 30 seconds
as a resilience fallback. The selected vehicle additionally receives low-latency socket updates.

## 2. Key files

| File | Responsibility |
|---|---|
| `src/pages/ManagerTrackingPage.jsx` | Atlas map page, fleet selector/list, markers, telemetry, and loading/empty/error/offline states. |
| `src/hooks/use-tracking.js` | `useManagerFleetLive` (fleet query), `useManagerFleetTracking` (socket lifecycle + current-position merge), `trackingState` / `STALE_AFTER_MS` (stale-state classification). |
| `src/components/tracking/LeafletFleetMap.jsx` | The OpenStreetMap (Leaflet) fallback map when the Google key is missing or refused: same van icons, selection and framing. |
| `src/lib/vehicle-icon.js` | The top-down van SVG, turned to its heading and outlined in the live/stale/offline colour. |
| `src/lib/marker-glide.js` | Eased glide of a kept marker from its old to its new position (instant with reduced motion or for long jumps). |
| `src/lib/map-tokens.js` | Map colours shared with the route previews. |
| `src/pages/ManagerDashboardPage.jsx` | The "On a journey" list: reads the same fleet query and links here with `?vehicle=`. |
| `src/lib/tracking-socket.js` | The Socket.IO adapter and vehicle-scoped event names. |
| `src/api.js` | `adminApi.getManagerFleetLive()`. |
| `src/lib/queryKeys.js` | `qk.vehicles.managerLive()`. |
| `src/lib/googleMaps.js` | Resolves the Vite Google Maps browser key and compatibility alias. |
| `src/App.jsx` / `src/layout/AppShell.jsx` | Manager-only route and navigation entry. |

## 3. Data flow

```mermaid
flowchart TD
  A[Open /manager/tracking] --> B[GET /api/manager/vehicles/live]
  B --> C[Render all current fleet markers]
  C --> D[Select a vehicle]
  D --> E[Socket vehicle:subscribe]
  E --> F[Ack seeds selected current state]
  F --> G[vehicle:update / vehicle:status]
  G --> H[Merge selected vehicle in place]
  B --> I[Poll every 30 seconds]
  I --> C
```

Only one vehicle is socket-subscribed at a time. This stays comfortably below the backend's
five-subscriptions-per-second limiter and 25-room cap; every other vehicle remains visible through
the fleet snapshot and polling fallback.

## 4. Contracts

| Kind | Name | Notes |
|---|---|---|
| REST | `GET /api/manager/vehicles/live` | Returns every manager-owned vehicle as `{ vehicleId, live, location, vehicle, driver }`. |
| Socket auth | connection | `io(getApiBaseUrl(), { transports:['websocket'], auth: (cb) => cb({ token }) })`. `auth` is a function, so every reconnect reads the newest token from `readStoredAuth()` (access tokens rotate every 15 minutes; a fixed token made the page fall back to polling). |
| Socket C→S | `vehicle:subscribe { vehicleId }` | Manager authorization is checked against authoritative `Vehicle.managerId`; ack has the same current-state shape as REST. |
| Socket C→S | `vehicle:unsubscribe { vehicleId }` | Sent on selection change and page cleanup. |
| Socket S→C | `vehicle:update` | Replaces only the selected vehicle's current position; does not append a trail. |
| Socket S→C | `vehicle:status` | Updates live/offline status while preserving the last known position. |
| Env | `VITE_API_URL` / `VITE_SANDBOX_API_URL` | Resolved dynamically through `getApiBaseUrl()` so Developer Mode's sandbox toggle also moves the socket. |
| Env | `VITE_GOOGLE_MAPS_KEY` | Browser-restricted Google Maps JavaScript API key. `VITE_GOOGLE_MAPS_API_KEY` is also accepted. |

**Deploying:** `VITE_GOOGLE_MAPS_KEY` must be set in the hosting provider's **Production**
environment before the build, not just in a local `.env` — Vite inlines it at build time, so
changing it needs a redeploy. Restrict it by HTTP referrer (include the live domain) and to the Maps
JavaScript API. A production build without it, or a key Google refuses (`gm_authFailure` /
`APIProvider onError`), draws the same live map on OpenStreetMap with Leaflet
(`src/components/tracking/LeafletFleetMap.jsx`) and logs one console warning naming the variable
(`src/lib/googleMaps.js`).

The full event and authorization contract is in
[`TrackMe-backend/docs/modules/REALTIME.md`](https://github.com/Shazaanashraff/TrackMe-backend/blob/main/docs/modules/REALTIME.md).

## 5. States and behavior

- **Loading:** flat `CardSkeleton`; no fake marker data.
- **Empty fleet:** “No vehicles in your fleet”.
- **REST error (online):** `ErrorState` with retry. Since issue #76, the message shown depends on
  whether the error carries an `error.status` (a real rejection, e.g. this fleet fetch failing
  server-side) or not (a genuine network/timeout failure, shown as a distinct retry-oriented
  message) — see [`AUTH.md`](AUTH.md) §5 for the shared `humanizeError` logic this page inherits
  unchanged.
- **Device offline (Offline & Caching Audit §7):** takes precedence over the error branch. The
  live keys are never persisted, so an offline cold-load has nothing to show — the page renders the
  idle panel with "Live tracking unavailable — you're offline" (and a "Fleet: N vehicles" line if a
  snapshot is still in memory) instead of the red `ErrorState`. A saved position is never plotted.
  `mergeLiveRecord` / `trackingState` / `STALE_AFTER_MS` are untouched.
- **Socket disconnected:** warning explains that 30-second REST polling continues; Socket.IO
  auto-reconnects.
- **Live, no position:** the driver pressed GO but the first GPS fix has not arrived; the page says
  so explicitly.
- **Stale:** `live:true` with `receivedAt` older than 90 seconds renders a stale warning and amber
  state until the backend sweeper marks it offline or a fresh fix arrives.
- **Offline:** the vehicle is **not plotted**, and a fleet with no live or stale vehicle shows the
  idle panel instead of a map. Its last known position is still readable in the side panel
  (coordinates plus a relative "last position" time), which is where an offline vehicle belongs:
  drawing it would mount a `Map` and bill a Google map load on every page open with nobody driving.
  `Vehicle.isActive` is never used as a liveness signal.

GPS `speed` is the native location value in metres/second and is converted to km/h for display. A missing `speed` (null) shows "Not reported", never 0 km/h; a real 0 shows 0 km/h. The driver app sends speed from 2026-12-22 (driver-app issue #54); before that every van showed 0 km/h.

Mounting `<Map>` is what costs money, not the positions — those come from the TrackMe API. The map
is therefore mounted only when `plotted` is non-empty, i.e. at least one vehicle is live or stale.
Polling and socket updates re-render the mounted map without adding loads.

## 5a. Entry points

The page opens on the first vehicle with a position, unless `?vehicle=<vehicleId>` names one — which
is how the manager dashboard's "On a journey" list hands over. A deep-linked vehicle survives the first render, where the
fleet snapshot has not arrived yet, and the URL is then kept in step (`replace`) with whatever
vehicle is actually being followed.

The drivers directory (`/manager/accounts`) no longer has a Location column: live location left
the Drivers page on 2026-12-20, when vehicles and drivers were grouped into shuttle services (see
[`ACCOUNTS.md`](ACCOUNTS.md)). The manager dashboard's "On a journey" list reads the same
`useManagerFleetLive()` query, with no socket, and links each running vehicle here.

## 6. Security and scoping

- The manager page is absent from the super-admin route tree.
- REST returns only vehicles whose `managerId` matches the authenticated manager.
- The socket independently re-checks ownership on every subscription. Hiding another manager's
  vehicle in the UI is not the authorization boundary.
- A missing or rejected socket token never causes the page to show fabricated “offline” fleet
  data; the authenticated REST query remains the fallback and the stream error is visible.

## 7. Known constraints

- There is one current-location document per vehicle and **no history collection**, so there is no
  breadcrumb/polyline or 15/30/60-minute selector.
- Socket fan-out assumes one backend instance. Scaling the backend horizontally requires the
  Socket.IO Redis adapter first; REST polling stays cross-process correct.
- **Vehicles are a white passenger van seen from above, turned to their heading.**
  `src/lib/vehicle-icon.js` builds the SVG (same drawing as the passenger app's live map). Google image markers cannot
  rotate, so the heading from `location.heading` is baked into the SVG as
  `rotate(h 27 27)`. The driver app sends no heading while parked, so `FleetMarkers` keeps
  each vehicle's last direction in a ref (north until one arrives). The van's outline carries
  the live / stale / offline colour the circle used to show; the selected vehicle is 52 px,
  others 40 px. Heading is part of `plottedKey`, so a turn redraws the marker.
- **Maps symbols come from three different libraries.** `useMapsLibrary('maps')` gives `Map`;
  `Marker` is in `'marker'`; `Size`, `Point` and `LatLngBounds` are in `'core'`. Asking for the wrong
  library still resolves to a real object, so the mistake only surfaces where the missing name is
  used — for markers, the first vehicle with a position, which crashes the page. Test mocks for
  `useMapsLibrary` must therefore be keyed by library name.
- Google Maps needs network access and a browser-restricted Maps JavaScript API key, independent
  of the TrackMe API. If the key is missing or refused, the map falls back to OpenStreetMap
  (Leaflet), with the same van icons, selection and framing.
- **Camera.** A vehicle (or the whole fleet) is framed once, when it is first selected. After that
  the map only pans if the followed van leaves the screen, and stops following once the manager drags
  the map. It used to re-zoom to 15 on every GPS fix.
- **Markers are kept, not redrawn.** One marker per vehicle lives in a ref keyed by `vehicleId`;
  a new fix glides it to the new point over about 0.9 s (`src/lib/marker-glide.js`, eased, instant
  with reduced motion or for jumps longer than ~5 km) and updates its icon in place.
- **Route name.** The details panel shows `vehicle.routeName` from `GET /api/manager/vehicles/live`,
  falling back to the route id.

## 8. Tests covering this module

| Layer | File | What it locks |
|---|---|---|
| API | `src/__tests__/api.test.js` | manager fleet live endpoint path. |
| Unit | `src/lib/__tests__/tracking-socket.test.js` | active API-mode URL, auth, event names and payloads. |
| Unit | `src/hooks/__tests__/use-tracking.test.jsx` | REST/socket freshness merge, live/stale/offline classification, and that one vehicle’s socket record is never merged into another’s row. |
| Unit | `src/lib/__tests__/googleMaps.test.js` | key and alias resolution; one production-only warning when the key is missing. |
| RTL | `src/pages/__tests__/ManagerTrackingPage.test.jsx` | Google map/markers, missing-key guidance, telemetry, selection, first-fix state, socket fallback, loading/error/empty states, the `?vehicle=` deep link, and that no map is mounted unless a vehicle is live or stale. |
| Unit | `src/lib/__tests__/marker-glide.test.js`, `src/lib/__tests__/vehicle-icon.test.js` | the marker glide (easing, reduced motion, long jumps) and the van icon. |
| RTL | `src/pages/__tests__/ManagerDashboardPage.test.jsx` | the "On a journey" list links to `/manager/tracking?vehicle=<id>`. |
| RTL | `src/__tests__/App.test.jsx`, `src/layout/__tests__/AppShell.test.jsx` | manager route and navigation entry. |

## 9. Change protocol

Socket names and payloads are a cross-repo contract. Any change here must update backend
`REALTIME.md` and the rider/driver consumer docs in the same change.


## Responsive behaviour (375px floor)

Breakpoint contract for this page (Tailwind defaults, no custom screens):
base = one column, nothing side by side; `sm` (640) = content reflow, form and stat grids
regain columns; `md` (768) = structural, the sidebar becomes a Sheet and a `DataTable`
becomes a card list; `lg` (1024) = density (3 and 4 column stat grids, the tracking split).

Enforced by [`e2e/responsive-manager.spec.ts`](../../e2e/responsive-manager.spec.ts) at
375x800 in light and dark. See [`CHANGES.md`](../CHANGES.md) 2026-09-22.

Page specifics: the map/list split is `grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px]`, so
below `lg` the map stacks above the fleet list. The `560px` grid floor applies from `lg`
only and the map's `420px` floor from `sm` only; at base the map keeps a `260px` floor,
which it needs because `h-full` resolves to `auto` when the grid row has no definite height
— do not remove it. The vehicle picker is `w-full sm:w-56`.

The Speed/Heading two-column list and the truncated route value are deliberately left
unprefixed: below `lg` the detail aside is full width (~325px), which is wider than the
320px rail it already renders in at `lg`, so neither is a phone-width problem.
