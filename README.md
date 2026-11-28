# Web Admin

React 18 + Vite admin portal for managers and super-admins.

## Setup

```bash
npm install
npm run dev
```

## Environment

- Set `VITE_API_URL` in `.env` if needed.
- Set `VITE_GOOGLE_MAPS_KEY` to a browser-restricted Google Maps JavaScript API key for manager
  live tracking. `VITE_GOOGLE_MAPS_API_KEY` is accepted as a compatibility alias.
- **Deploying:** a local `.env` does not reach the live site. Set `VITE_GOOGLE_MAPS_KEY` in the
  hosting provider's **Production** environment and redeploy: Vite writes it into the bundle at build
  time. Restrict the key to the live domain (HTTP referrer) and to the Maps JavaScript API.

## Tests
- Planned: `test:unit`, `test:e2e`

## Docs
- See docs/README.md for the full index.
