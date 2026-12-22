# Releasing — web-admin

A static Vite build, hosted on **Vercel**. Vercel's GitHub integration builds every push: each
branch gets a preview deployment, and a push to `main` becomes the live site. CI
(`.github/workflows/ci.yml`) runs lint and build on every push; it does not deploy.
`package.json` is still at version `0.0.0`.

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

What the repo and the Vercel projects show (read 2026-12-22). Items marked **(unconfirmed)**
could not be checked from the repo or the project settings.

**Vercel projects.** Two Vercel projects build this repo, both framework preset `vite`, Node 24.x:

| Project | Domains | Build-time variables set |
|---|---|---|
| `trackme-webadmin` | `pingo.lk`, `www.pingo.lk`, `trackme-webadmin.vercel.app` | `VITE_API_URL` (Production), `VITE_GOOGLE_MAPS_KEY` (Production), `VITE_SANDBOX_API_URL` (Production + Preview) |
| `track-me-web-admin` | `track-me-web-admin.vercel.app` | none |

`trackme-webadmin` is the one behind the public domain. `track-me-web-admin` has no variables, so
its builds point at the default API address and have no map key; it looks like an older copy
**(unconfirmed: whether anyone still uses it)**.

**How a release gets live.**
1. Merge to `main` (see [`BRANCHING_AND_PRS.md`](BRANCHING_AND_PRS.md)). Each project's `main`
   branch domain (`…-git-main-…vercel.app`) shows it deploys `main` to Production
   **(unconfirmed: the Production branch setting itself)**.
2. Vercel runs the preset build: `npm install` then `npm run build` (`vite build`), and serves
   `dist/`. `vercel.json` adds one rewrite so every path serves `index.html` (client-side routes).
3. Check the deployment in the Vercel dashboard, then open `https://pingo.lk` and sign in.

**Previews.** Every pushed branch and pull request gets a preview URL; the Vercel bot posts it on
the pull request. Preview deployments sit behind Vercel's login (deployment protection is on for
everything except the custom domains).

**Environment variables.** Vite bakes `VITE_*` values into the bundle at build time, so after
changing one in the Vercel project's **Production** environment, redeploy for it to take effect.
Names and meanings are in [`SETUP.md`](SETUP.md). Never commit real values.

**Roll back.** In the Vercel dashboard, open the project's Deployments, pick the last good
Production deployment and use "Promote" (or "Instant Rollback") **(unconfirmed: never done for this
project, steps are Vercel's standard ones)**. Then revert the bad change on `main` so the next push
doesn't bring it back.

## Version + record

1. Set a real semver in `package.json`.
2. Roll `CHANGES.md` entries into [`CHANGELOG.md`](../../CHANGELOG.md).
3. Tag:
   ```bash
   git tag -a v<version> -m "web-admin v<version>"
   git push origin v<version>
   ```
4. If the umbrella repo that holds all four apps as submodules is still in use, update its pointer to this release **(unconfirmed: whether that repo is still used)**.
