# Web Admin

React 18 + Vite admin portal for managers and super-admins.

## Run it

```bash
npm install
cp .env.example .env   # VITE_API_URL, VITE_SANDBOX_API_URL, VITE_GOOGLE_MAPS_KEY
npm run dev
```

You need a Track Me backend to sign in against
([TrackMe-backend](https://github.com/Shazaanashraff/TrackMe-backend), port 5000 by default).
Environment variables and deploy notes: [`docs/processes/SETUP.md`](docs/processes/SETUP.md).
A local `.env` never reaches the live site: set `VITE_GOOGLE_MAPS_KEY` in the host's Production
environment and redeploy.

## Tests

```bash
npm test           # Vitest (unit + component)
npm run test:e2e   # Playwright, against a mocked backend (npx playwright install chromium once)
npm run lint
```

CI runs lint and build only. Details: [`docs/testing/README.md`](docs/testing/README.md).

## Documentation

- [`docs/README.md`](docs/README.md) — the map of every doc: overview, modules, processes,
  testing, design, history.
- [`CLAUDE.md`](CLAUDE.md) — the guide for agents and contributors.
- [`CHANGELOG.md`](CHANGELOG.md) — release notes; [`docs/CHANGES.md`](docs/CHANGES.md) — the
  per-change log.
