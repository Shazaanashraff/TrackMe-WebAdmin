# Local setup — web-admin

## Prerequisites

- Node.js 20 (the version CI uses) and npm.
- A running Track Me backend for real data: the
  [TrackMe-backend](https://github.com/Shazaanashraff/TrackMe-backend) repo, `npm run dev`
  (port 5000). The Vitest and Playwright suites mock the backend and do not need it.

## First run

```bash
npm install
cp .env.example .env
git config core.hooksPath .githooks   # once per clone: enables the pre-push docs check
npm run dev                           # Vite dev server
```

Sign in with a manager (`admin` role) or super-admin account from the backend you point at. Any
other role is refused by the login screen.

## Environment variables

All are read at build time by Vite (`import.meta.env`), so a change needs a restart locally and a
redeploy on the host.

| Variable | Default | Used by |
|---|---|---|
| `VITE_API_URL` | `http://localhost:5000` | Every `adminApi` call and both Socket.IO clients (`src/lib/apiMode.js`). |
| `VITE_SANDBOX_API_URL` | `http://localhost:5001` | Developer Mode's sandbox toggle, dev build only. See [`modules/DEVELOPER_MODE.md`](../modules/DEVELOPER_MODE.md). |
| `VITE_GOOGLE_MAPS_KEY` | none | Google Maps on the manager's Live tracking page. `VITE_GOOGLE_MAPS_API_KEY` is accepted as an alias. Without it the map falls back to OpenStreetMap. See [`modules/TRACKING.md`](../modules/TRACKING.md). |

On the host, set `VITE_GOOGLE_MAPS_KEY` in the **Production** environment and redeploy; a local
`.env` never reaches the live site. Restrict the key to the live domain (HTTP referrer) and to the
Maps JavaScript API.

## Useful commands

```bash
npm run dev        # Vite dev server
npm run build      # production build into dist/
npm run preview    # serve dist/ locally
npm run lint       # ESLint
npm test           # Vitest, once
npm run test:watch # Vitest, watch mode
npm run test:e2e   # Playwright (run `npx playwright install chromium` once first)
```

Dev-build-only pages: `/styleguide` (the component kit) and `/developer` (super-admin, Developer
Mode). Neither exists in a production build.

Next: [`ADDING_A_FEATURE.md`](ADDING_A_FEATURE.md) and [`../testing/README.md`](../testing/README.md).
