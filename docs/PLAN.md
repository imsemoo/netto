# Netto build plan (approved by Islam on 2026-11-28)

## Decisions
- Hero numbers are exact: 30-day revenue $48,210 and kept $6,904. Tune generator constants until they land, and pin them with a test. The hero reads them from metrics at build time, never hard-coded.
- Repo is `imsemoo/netto`, so Vite `base: '/netto/'`.
- Contrast: lift the dim revenue numeral to about #5d6259. Small grey labels go to #8b8f86 or lighter.

## Stack
- Vite multi-page build with TypeScript: two entries, landing `/` and app `/app/`.
- Landing: plain HTML + CSS + a small TS module, no Vue, for fastest LCP.
- App: Vue 3 + vue-router (web history). No state library: one `reactive` store.
- Charts: hand-built SVG components (waterfall, trend line, bars).
- Motion: IntersectionObserver + WAAPI + CSS transitions, gated by `prefers-reduced-motion` in both CSS and JS.
- Fonts self-hosted in `public/fonts`, Archivo preloaded.
- Vitest and Playwright are dev only (Playwright renders the cover and shots).
- Deep links on Pages: a post-build script copies `dist/app/index.html` to `app/orders/`, `app/channels/` and `app/products/`, and to `404.html`.

## Structure
```
index.html                  landing entry
app/index.html              app entry
public/fonts/               Archivo variable + JetBrains Mono woff2
src/styles/tokens.css       colours, type scale, spacing, line-heights
src/styles/base.css         reset, fonts, dither + laser utilities, concept badge
src/landing/landing.css     landing sections
src/landing/main.ts         reveal + waterfall scroll story
src/data/rng.ts             mulberry32 seeded PRNG
src/data/catalog.ts         products + channels
src/data/generate.ts        orders + daily ad spend
src/data/metrics.ts         range filter, totals, waterfall, per-order profit, grouping
src/data/format.ts          money/number formatting (Intl en-US)
src/data/*.test.ts          determinism + arithmetic tests
src/app/main.ts             Vue mount + router
src/app/App.vue             shell: nav, range switch, badge, state switch
src/app/store.ts            range + demo state
src/app/views/{Overview,Orders,Channels,Products}.vue
src/app/components/{Waterfall,TrendLine,BarList,OrderDrawer,StateView}.vue
src/app/app.css
scripts/spa-copies.mjs      post-build route copies + 404.html
scripts/shots.mjs           cover 1600x1200 + 4 shots into shots/
shots/
.github/workflows/pages.yml prepared, not pushed
```

## Data model (deterministic)
- `mulberry32(seed)` with `SEED = 20261127`. One RNG instance draws in a fixed order. "Today" is 2026-11-27.
- `Product { id, sku, name, priceCents, unitCostCents, shipClass: 'small'|'medium'|'bulky', returnRate }`: about 24 rows, a few loss-making.
- `Channel { id: 'meta'|'google'|'tiktok'|'email'|'organic'|'direct', name, orderShare, cpaCents }`.
- `AdSpendDay { date, channel, spendCents }`: per paid channel per day, over 90 days.
- `Order`:
  - Identity: `id 'NT-10421'`, `placedAt`, `channel`, `region`.
  - Lines: `lines[{productId, qty, unitPriceCents, unitCostCents}]`.
  - Amounts: `discountCents`, `revenueCents`, `productCostCents`, `shippingCents`, `paymentFeeCents` (2.9% + 30c), `adCostCents`.
  - Returns: `returned`, `returnCostCents`.
  - `profitCents` = revenue − cost − ads − shipping − fees − returns.
- Ad attribution: a channel's daily spend is split evenly across that channel's orders that day. Spend with no orders still counts in the ADS total.
- Volume: about 23 orders a day over 90 days (about 2,100), AOV about $70. Ranges are 7, 30 and 90 days.
- `metrics.ts` holds pure functions over cents, memoised per range: `inRange`, `totals → {revenue, cost, ads, ship, fees, returns, kept}`, `waterfall`, `byChannel`, `byProduct`, `daily`.
- Tests:
  - The same seed gives the same first and last order and the same totals hash.
  - The waterfall sums to kept.
  - Each order's profit equals its parts.
  - The 30-day totals equal $48,210 and $6,904.

## Slices
1. **Skeleton**
   - Files: package.json, vite.config.ts, tsconfig.json, both entry HTMLs, app main and App placeholder, README.
   - Done when: dev serves `/` and `/app/`, and build + preview serve both under `/netto/`.
2. **Tokens, fonts, concept badge**
   - Done when:
     - Archivo renders at wdth 125, wght 800, self-hosted with no Google request.
     - Line-heights follow the rules.
     - The badge shows on both pages.
     - Dither and laser utilities exist.
3. **Data engine + tests**
   - Done when: all the tests pass, and totals print for 7, 30 and 90 days.
4. **Landing hero**
   - Done when:
     - It matches `comps/b-night.png` at 1280 and reflows at 375.
     - The numbers come from the data at build time.
     - Contrast is fixed.
     - The hero text is the LCP element.
5. **Landing: How it works scroll waterfall**
   - Done when: the beams enter one at a time, KEPT is lime, and with reduced motion everything is static.
6. **Landing: losing orders, breakdown, pricing (concept), FAQ (`<details>`), footer**
   - Done when: the content is data-driven and display text has no punctuation.
7. **App shell + range switch + states**
   - Done when:
     - The nav reaches all 4 routes.
     - The 7/30/90 switch works.
     - `?state=loading|empty|error` and an on-page switch work, and error has a retry.
     - Deep links work after build.
8. **Overview**
   - Done when: the KPIs, waterfall and trend follow the range and match the metrics, and the SVGs have text alternatives.
9. **Orders table**
   - Done when:
     - Sort uses `aria-sort` buttons.
     - Filters work: channel, profit or loss, id search.
     - Pagination is 50 rows per page.
     - At 375 there is no page overflow.
10. **Order drawer**
    - Done when:
      - It opens as a `<dialog>` with focus inside, a mini waterfall and line items.
      - Esc closes it and focus returns to the row.
      - The order id is in the URL query.
11. **Channels + Products**
    - Done when: revenue against kept is shown per item, loss-makers are flagged, both follow the range, and the totals match Overview.
12. **QA pass**
    - Done when:
      - agent-qa passes with axe 0 on all pages and states, both normal and `QA_MOTION=reduce`.
      - There are no console errors and no overflow at 375 and 1280.
13. **Cover + shots**
    - Done when: the 1600x1200 cover is rendered from the real hero, along with 4 shots.
14. **Deploy prepared**
    - Done when: `pages.yml` builds `dist` with the right base, and nothing is pushed.

## Risks
- The wide Archivo at 190–220px overflows at 375: use clamp() and keep wdth at 125.
- The font weight hurts LCP: subset it and preload only Archivo.
- The table overflows at 375: decide in slice 9.
- The drawer loses focus: walk through it with the keyboard in slice 10.
- The base path breaks: preview runs from slice 1.
