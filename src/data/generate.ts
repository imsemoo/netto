import { CHANNELS, PAID_CHANNELS, PRODUCTS, PRODUCT_BY_ID, type ChannelId, type ShipClass } from './catalog'
import { createRng, SEED, type Rng } from './rng'

export const TODAY = '2026-11-27'
export const DAYS = 90

export type RangeKey = '7d' | '30d' | '90d'
export const RANGE_DAYS: Record<RangeKey, number> = { '7d': 7, '30d': 30, '90d': 90 }

export type Region = 'US West' | 'US Midwest' | 'US South' | 'US Northeast' | 'Canada'

export interface OrderLine {
  productId: string
  qty: number
  unitPriceCents: number
  unitCostCents: number
}

export interface Order {
  id: string
  placedAt: string
  channel: ChannelId
  region: Region
  lines: OrderLine[]
  discountCents: number
  revenueCents: number
  productCostCents: number
  shippingCents: number
  paymentFeeCents: number
  adCostCents: number
  returned: boolean
  returnCostCents: number
  profitCents: number
}

export interface AdSpendDay {
  date: string
  channel: ChannelId
  spendCents: number
}

export interface Dataset {
  orders: Order[]
  adSpend: AdSpendDay[]
}

export type Draft = Omit<Order, 'id' | 'profitCents'>

/** Generator constants, tuned so the 30-day totals land on the pinned hero figures. */
export interface Knobs {
  baseOrdersPerDay: number
  cpaScale: number
  discountShare: number
}

export const KNOBS: Knobs = { baseOrdersPerDay: 22.7, cpaScale: 0.83, discountShare: 0.25 }

/** The 30-day hero figures the landing page shows: $48,210 revenue and $6,904 kept. */
export const HERO_30D = { revenueCents: 4821000, keptCents: 690400 }

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function rangeStart(range: RangeKey): string {
  return addDays(TODAY, 1 - RANGE_DAYS[range])
}

const REGIONS: { region: Region; share: number; surchargeCents: number }[] = [
  { region: 'US West', share: 0.27, surchargeCents: 0 },
  { region: 'US Midwest', share: 0.18, surchargeCents: 50 },
  { region: 'US South', share: 0.24, surchargeCents: 80 },
  { region: 'US Northeast', share: 0.21, surchargeCents: 120 },
  { region: 'Canada', share: 0.1, surchargeCents: 650 },
]

const SHIP_BASE: Record<ShipClass, number> = { small: 395, medium: 720, bulky: 1900 }
const SHIP_PER_EXTRA_UNIT: Record<ShipClass, number> = { small: 90, medium: 220, bulky: 900 }
const RETURN_SHIP: Record<ShipClass, number> = { small: 650, medium: 900, bulky: 2600 }
const SHIP_RANK: Record<ShipClass, number> = { small: 0, medium: 1, bulky: 2 }

// Sunday first, matching getUTCDay().
const WEEKDAY_FACTOR = [1.1, 0.92, 0.95, 0.97, 1, 1.04, 1.08]
const DISCOUNT_PCTS = [10, 15, 20]
const CHANNEL_SHARES = CHANNELS.map((c) => ({ id: c.id, share: c.orderShare }))

export function paymentFee(revenueCents: number): number {
  return Math.round(revenueCents * 0.029) + 30
}

function pickByShare<T extends { share: number }>(rng: Rng, items: T[]): T {
  let r = rng()
  for (const item of items) {
    r -= item.share
    if (r < 0) return item
  }
  return items[items.length - 1]
}

function profitOf(o: Draft): number {
  return o.revenueCents - o.productCostCents - o.adCostCents - o.shippingCents - o.paymentFeeCents - o.returnCostCents
}

function drawOrder(rng: Rng, date: string, knobs: Knobs): Draft {
  const channel = pickByShare(rng, CHANNEL_SHARES).id
  const { region, surchargeCents } = pickByShare(rng, REGIONS)
  const minute = Math.floor(rng() * 1440)
  const placedAt = `${date}T${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}:00`

  const lineRoll = rng()
  const lineCount = lineRoll < 0.84 ? 1 : lineRoll < 0.97 ? 2 : 3
  const lines: OrderLine[] = []
  for (let i = 0; i < lineCount; i++) {
    const product = PRODUCTS[Math.floor(rng() * PRODUCTS.length)]
    const qty = rng() < 0.06 ? 2 : 1
    const existing = lines.find((l) => l.productId === product.id)
    if (existing) existing.qty += qty
    else lines.push({ productId: product.id, qty, unitPriceCents: product.priceCents, unitCostCents: product.unitCostCents })
  }

  const subtotal = lines.reduce((s, l) => s + l.qty * l.unitPriceCents, 0)
  const discountPct = rng() < knobs.discountShare ? DISCOUNT_PCTS[Math.floor(rng() * DISCOUNT_PCTS.length)] : 0
  const discountCents = Math.round((subtotal * discountPct) / 100)
  const revenueCents = subtotal - discountCents
  const productCostCents = lines.reduce((s, l) => s + l.qty * l.unitCostCents, 0)

  const products = lines.map((l) => PRODUCT_BY_ID[l.productId])
  const shipClass = products.reduce<ShipClass>((c, p) => (SHIP_RANK[p.shipClass] > SHIP_RANK[c] ? p.shipClass : c), 'small')
  const units = lines.reduce((s, l) => s + l.qty, 0)
  const shippingCents = SHIP_BASE[shipClass] + (units - 1) * SHIP_PER_EXTRA_UNIT[shipClass] + surchargeCents + Math.floor(rng() * 150)

  const returnRate = Math.max(...products.map((p) => p.returnRate))
  const returned = rng() < returnRate
  const returnCostCents = returned ? revenueCents + RETURN_SHIP[shipClass] : 0

  return {
    placedAt, channel, region, lines, discountCents, revenueCents, productCostCents, shippingCents,
    paymentFeeCents: paymentFee(revenueCents), adCostCents: 0, returned, returnCostCents,
  }
}

/** Revenue and kept over the 30-day window, the same formula as metrics.totals. */
function window30(drafts: Draft[], adSpend: AdSpendDay[]) {
  const start = rangeStart('30d')
  let revenue = 0
  let kept = 0
  for (const o of drafts) {
    if (o.placedAt.slice(0, 10) < start) continue
    revenue += o.revenueCents
    kept += o.revenueCents - o.productCostCents - o.shippingCents - o.paymentFeeCents - o.returnCostCents
  }
  for (const s of adSpend) if (s.date >= start) kept -= s.spendCents
  return { revenue, kept }
}

/**
 * Reconciliation order. Random draws cannot land two totals on exact whole
 * dollars, so the last order of 2026-11-27 closes the gap: a direct, unpaid
 * order of one product, whose price-match discount sets revenue and whose
 * carrier charge sets profit. KNOBS keep both inside normal ranges, and
 * generate() throws if a change pushes them out.
 */
function reconciliationOrder(gapRevenue: number, gapKept: number): Draft {
  const byPrice = [...PRODUCTS].sort((a, b) => a.priceCents - b.priceCents)
  const product = byPrice.find((p) => p.priceCents >= gapRevenue && p.priceCents * 0.8 <= gapRevenue)
  if (!product) throw new Error(`reconciliation: no product fits revenue gap ${gapRevenue}`)
  const paymentFeeCents = paymentFee(gapRevenue)
  const shippingCents = gapRevenue - product.unitCostCents - paymentFeeCents - gapKept
  if (shippingCents < 400 || shippingCents > 4000) throw new Error(`reconciliation: shipping ${shippingCents} out of range`)
  return {
    placedAt: `${TODAY}T23:41:00`,
    channel: 'direct',
    region: 'US West',
    lines: [{ productId: product.id, qty: 1, unitPriceCents: product.priceCents, unitCostCents: product.unitCostCents }],
    discountCents: product.priceCents - gapRevenue,
    revenueCents: gapRevenue,
    productCostCents: product.unitCostCents,
    shippingCents,
    paymentFeeCents,
    adCostCents: 0,
    returned: false,
    returnCostCents: 0,
  }
}

/** The random part of the generator, before reconciliation. */
export function simulate(knobs: Knobs = KNOBS, seed: number = SEED): { drafts: Draft[]; adSpend: AdSpendDay[] } {
  const rng = createRng(seed)
  const adSpend: AdSpendDay[] = []
  const drafts: Draft[] = []
  const start = addDays(TODAY, 1 - DAYS)

  for (let i = 0; i < DAYS; i++) {
    const date = addDays(start, i)
    const weekday = new Date(`${date}T00:00:00Z`).getUTCDay()
    const expected = knobs.baseOrdersPerDay * WEEKDAY_FACTOR[weekday] * (0.94 + (0.12 * i) / (DAYS - 1))

    const daySpend = PAID_CHANNELS.map((c) => ({
      date,
      channel: c.id,
      spendCents: Math.round(c.cpaCents * knobs.cpaScale * expected * c.orderShare * (0.85 + 0.3 * rng())),
    }))
    adSpend.push(...daySpend)

    const count = Math.max(0, Math.round(expected * (0.8 + 0.4 * rng())))
    const dayOrders: Draft[] = []
    for (let n = 0; n < count; n++) dayOrders.push(drawOrder(rng, date, knobs))
    dayOrders.sort((a, b) => (a.placedAt < b.placedAt ? -1 : a.placedAt > b.placedAt ? 1 : 0))

    // Split each channel's spend evenly over its orders that day. The
    // leftover cents go to the earliest orders so the parts sum exactly.
    for (const s of daySpend) {
      const owners = dayOrders.filter((o) => o.channel === s.channel)
      if (owners.length === 0) continue
      const share = Math.floor(s.spendCents / owners.length)
      const leftover = s.spendCents - share * owners.length
      owners.forEach((o, k) => { o.adCostCents = share + (k < leftover ? 1 : 0) })
    }
    drafts.push(...dayOrders)
  }
  return { drafts, adSpend }
}

export function generate(knobs: Knobs = KNOBS, seed: number = SEED): Dataset {
  const { drafts, adSpend } = simulate(knobs, seed)
  const { revenue, kept } = window30(drafts, adSpend)
  drafts.push(reconciliationOrder(HERO_30D.revenueCents - revenue, HERO_30D.keptCents - kept))

  const orders = drafts.map((o, i) => ({ ...o, id: `NT-${10001 + i}`, profitCents: profitOf(o) }))
  return { orders, adSpend }
}
