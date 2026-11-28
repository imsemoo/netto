# Netto (concept)

Concept SaaS showcase with sample data. Landing at `/netto/`, dashboard demo at `/netto/app/`.

| What | Command |
|---|---|
| Install | `npm install` |
| Dev server (port 5230) | `npm run dev` |
| Build to `dist/` | `npm run build` |
| Preview the build (port 5231, base `/netto/`) | `npm run preview` |
| Tests | `npm test` |

`npm run build` type-checks with vue-tsc, builds both entries with Vite, then `scripts/spa-copies.mjs` copies the app shell to `dist/app/orders/`, `dist/app/channels/`, `dist/app/products/` and `dist/404.html` so deep links work on GitHub Pages.

## Shots

With the preview running (`npm run preview`), `npm run shots` renders the Contra cover and shots into `shots/` with Playwright. Set `SHOTS_BASE_URL` to shoot another host; the default is `http://localhost:5231/netto/`.

## Deploy

`.github/workflows/pages.yml` tests, builds and publishes `dist/` to GitHub Pages on every push to `main`, or by hand from the Actions tab.

1. Create the repository `imsemoo/netto` on GitHub.
2. Push this project to its `main` branch.
3. In the repository, open Settings > Pages and set Source to GitHub Actions.

The site lands at https://imsemoo.github.io/netto/ and the dashboard at https://imsemoo.github.io/netto/app/.
