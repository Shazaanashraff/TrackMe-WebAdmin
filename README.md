# Web Admin

React 18 + Vite admin portal for managers and super-admins.

## Setup

```bash
npm install
npm run dev
```

## Environment

Copy `.env.example` to `.env`.

- `VITE_API_URL` — the TrackMe API (defaults to `http://localhost:5000`).
- `VITE_SANDBOX_API_URL` — the sandbox API used by Developer Mode in a dev build (defaults to
  `http://localhost:5001`).
- Set `VITE_GOOGLE_MAPS_KEY` to a browser-restricted Google Maps JavaScript API key for manager
  live tracking. `VITE_GOOGLE_MAPS_API_KEY` is accepted as a compatibility alias.
- **Deploying:** a local `.env` does not reach the live site. Set `VITE_GOOGLE_MAPS_KEY` in the
  hosting provider's **Production** environment and redeploy: Vite writes it into the bundle at build
  time. Restrict the key to the live domain (HTTP referrer) and to the Maps JavaScript API.

## Tests

```bash
npm test           # Vitest (unit + component)
npm run test:e2e   # Playwright, against a mocked backend
npm run lint
```

## Docs
- See docs/README.md for the full index.
