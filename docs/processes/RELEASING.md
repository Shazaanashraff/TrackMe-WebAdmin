# Releasing — web-admin

A static Vite build. The repo has a `vercel.json` (a single SPA rewrite, so every path serves
`index.html`), which points to **Vercel** as the host, but how the Vercel project is connected
(Git integration, which branch deploys, who owns it) is **not recorded here**. CI
(`.github/workflows/ci.yml`) runs lint and build on every push; it does not deploy.
`package.json` is still at version `0.0.0`.

> **Fill this in.** Whoever owns the Vercel project should replace the "Deploy" section below
> with the real steps.

---

## Build

```bash
npm run build      # vite build → dist/
npm run preview    # serve dist/ locally to sanity-check the production bundle
```

`dist/` is git-ignored; the host builds from source.

## Release gates

```bash
npm run lint
npm test           # vitest run
npm run test:e2e   # playwright
npm run build
```
- [ ] All four green.
- [ ] [`CHANGES.md`](../CHANGES.md) has entries since the last release.
- [ ] Every touched module's [`modules/*.md`](../modules/) doc + [`TESTING_GUIDE.md`](../testing/TESTING_GUIDE.md) updated.
- [ ] **Role scoping re-checked** for any page you touched — a manager must not be able to see
      another manager's resources. Confirm the backend enforces it; don't rely on the UI.
- [ ] Any backend contract change is reflected in the matching
      [`backend/docs/modules/*.md`](https://github.com/Shazaanashraff/TrackMe-backend/tree/main/docs/modules).
- [ ] Env/config (API base URL, map keys) correct for the target environment.

## Deploy

> **To be documented.** Record here: the Vercel project, how a build gets there, and how to roll
> back. Build-time environment variables: `VITE_API_URL`, `VITE_GOOGLE_MAPS_KEY` (see
> [`SETUP.md`](SETUP.md)); Vite bakes them into the bundle, so set them in the host's
> Production environment and redeploy after a change. Also set a real version in `package.json` (currently `0.0.0`) so releases are
> identifiable.

## Version + record

1. Set a real semver in `package.json`.
2. Roll `CHANGES.md` entries into [`CHANGELOG.md`](../../CHANGELOG.md).
3. Tag:
   ```bash
   git tag -a v<version> -m "web-admin v<version>"
   git push origin v<version>
   ```
4. Sync the submodule pointer in the umbrella repo.
