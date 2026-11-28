import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import { byChannel, inRange, losingOrders, totals } from './src/data/metrics'
import { money, signed } from './src/data/format'
import { CHANNELS, PRODUCT_BY_ID } from './src/data/catalog'
import type { Order } from './src/data/generate'

const landingHtml = fileURLToPath(new URL('./index.html', import.meta.url))

/** The 30-day hero figures, so the landing's LCP text ships in the static HTML. */
function heroFigures(): Record<string, string> {
  const t = totals('30d')
  const dollars = (cents: number) => money(cents, { cents: false })
  const percentOfRevenue = (cents: number) => `${((cents / t.revenue) * 100).toFixed(1)}%`

  // Each beam is what is left of revenue after its step. Payment fees have no
  // beam of their own: they are the last step, between RET and KEPT.
  const afterCost = t.revenue - t.cost
  const afterAds = afterCost - t.ads
  const afterShip = afterAds - t.ship
  const afterReturns = afterShip - t.returns

  return {
    REV_30: dollars(t.revenue),
    KEPT_30: dollars(t.kept),
    COST_30: dollars(t.cost),
    ADS_30: dollars(t.ads),
    SHIP_30: dollars(t.ship),
    FEES_30: dollars(t.fees),
    RET_30: dollars(t.returns),
    BEAM_REV: '100%',
    BEAM_COST: percentOfRevenue(afterCost),
    BEAM_ADS: percentOfRevenue(afterAds),
    BEAM_SHIP: percentOfRevenue(afterShip),
    BEAM_RET: percentOfRevenue(afterReturns),
    BEAM_KEPT: percentOfRevenue(t.kept),
    LEFT_COST: dollars(afterCost),
    LEFT_ADS: dollars(afterAds),
    LEFT_SHIP: dollars(afterShip),
    LEFT_RET: dollars(afterReturns),
  }
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]!)

/** Display money: a true minus sign instead of the hyphen. */
const displaySigned = (cents: number) => signed(cents).replace('-', '−')

const channelName = (id: string) => CHANNELS.find((c) => c.id === id)?.name ?? id

/** The largest cost on an order, as a short tag. */
function lossReason(o: Order): string {
  const bulky = o.lines.some((l) => PRODUCT_BY_ID[l.productId].shipClass === 'bulky')
  const costs: [string, number][] = [
    ['PRODUCT COST', o.productCostCents],
    ['AD COST', o.adCostCents],
    [bulky ? 'BULKY SHIPPING' : 'SHIPPING', o.shippingCents],
    ['PAYMENT FEES', o.paymentFeeCents],
    ['RETURNED', o.returnCostCents],
  ]
  return costs.reduce((top, c) => (c[1] > top[1] ? c : top))[0]
}

/**
 * Five losing orders of the last 30 days, as list rows: the worst order for
 * each reason first, so the list shows different ways an order loses money
 * (returns alone would fill all five), then the next worst to fill up.
 */
function pickLosing(): Order[] {
  const all = losingOrders('30d', Infinity)
  const picked: Order[] = []
  const seen = new Set<string>()
  for (const o of all) {
    const reason = lossReason(o)
    if (!seen.has(reason)) { seen.add(reason); picked.push(o) }
    if (picked.length === 5) break
  }
  for (const o of all) {
    if (picked.length === 5) break
    if (!picked.includes(o)) picked.push(o)
  }
  return picked.sort((a, b) => a.profitCents - b.profitCents)
}

function losingRows(): string {
  return pickLosing()
    .map(
      (o) => `<li class="loss">
            <img class="loss-thumb" src="/products/${o.lines[0].productId}.webp" width="56" height="56" alt="${escapeHtml(PRODUCT_BY_ID[o.lines[0].productId].name)}" loading="lazy" decoding="async" />
            <p class="loss-id">${escapeHtml(o.id)}</p>
            <p class="loss-channel">${escapeHtml(channelName(o.channel))}</p>
            <p class="loss-reason"><span class="sr-only">Main cost </span>${lossReason(o)}</p>
            <p class="loss-revenue"><span class="sr-only">Revenue </span>${money(o.revenueCents)}</p>
            <p class="loss-profit"><span class="sr-only">Profit </span>${displaySigned(o.profitCents)}</p>
          </li>`,
    )
    .join('\n          ')
}

/** Revenue against kept per channel; bar widths are shares of the biggest revenue. */
function channelRows(): string {
  const rows = byChannel('30d')
  const top = Math.max(...rows.map((r) => r.revenue))
  const share = (cents: number) => `${((Math.abs(cents) / top) * 100).toFixed(1)}%`
  return rows
    .map(
      (r) => `<li class="leak${r.kept < 0 ? ' is-loss' : ''}" style="--rev: ${share(r.revenue)}; --kept: ${share(r.kept)}">
            <p class="leak-name">${escapeHtml(r.name)}</p>
            <p class="leak-values">
              <span class="leak-rev">Revenue ${money(r.revenue)}</span>
              <span class="leak-kept">Kept ${displaySigned(r.kept)}</span>
            </p>
            <div class="leak-bars" aria-hidden="true">
              <span class="leak-bar leak-bar-rev"></span>
              <span class="leak-bar leak-bar-kept"></span>
            </div>
            <p class="leak-note">${r.lossOrders} of ${r.orders} orders lost money</p>
          </li>`,
    )
    .join('\n          ')
}

function landingFigures(): Plugin {
  return {
    name: 'netto-landing-figures',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (resolve(ctx.filename) !== resolve(landingHtml)) return html
        const figures: Record<string, string> = {
          ...heroFigures(),
          ORDERS_30: String(inRange('30d').length),
          LOSING_COUNT_30: String(losingOrders('30d', Infinity).length),
          LOSING_ROWS: losingRows(),
          CHANNEL_ROWS: channelRows(),
        }
        return html.replace(/%%([A-Z0-9_]+)%%/g, (placeholder, key: string) => {
          if (!(key in figures)) throw new Error(`index.html: unknown placeholder ${placeholder}`)
          return figures[key]
        })
      },
    },
  }
}

/** Dev only: /netto/app/orders and friends reload into the app shell. */
function appDeepLinks(): Plugin {
  return {
    name: 'netto-app-deep-links',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const [path, query] = (req.url ?? '').split('?')
        const lastSegment = path.split('/').pop() ?? ''
        if (path.startsWith('/netto/app/') && !lastSegment.includes('.')) {
          req.url = '/netto/app/index.html' + (query ? `?${query}` : '')
        }
        next()
      })
    },
  }
}

export default defineConfig({
  base: '/netto/',
  plugins: [vue(), landingFigures(), appDeepLinks()],
  build: {
    rollupOptions: {
      input: {
        landing: landingHtml,
        app: fileURLToPath(new URL('./app/index.html', import.meta.url)),
      },
    },
  },
})
