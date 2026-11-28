import { CHANNELS, PRODUCTS, type ChannelId } from './catalog'
import { addDays, generate, rangeStart, RANGE_DAYS, type Dataset, type Order, type RangeKey } from './generate'

export interface Totals {
  revenue: number
  cost: number
  ads: number
  ship: number
  fees: number
  returns: number
  kept: number
}

export interface WaterfallStep {
  key: 'revenue' | 'cost' | 'ads' | 'ship' | 'fees' | 'returns' | 'kept'
  label: string
  cents: number
}

export interface GroupRow {
  id: string
  name: string
  revenue: number
  kept: number
  orders: number
  lossOrders: number
}

export interface DayRow {
  date: string
  revenue: number
  kept: number
}

const DATA: Dataset = generate()

function memo<T>(compute: (range: RangeKey) => T): (range: RangeKey) => T {
  const cache = new Map<RangeKey, T>()
  return (range) => {
    if (!cache.has(range)) cache.set(range, compute(range))
    return cache.get(range) as T
  }
}

const day = (o: Order) => o.placedAt.slice(0, 10)

/** Profit before ads: what an order keeps if no ad spend touched it. */
const keptBeforeAds = (o: Order) =>
  o.revenueCents - o.productCostCents - o.shippingCents - o.paymentFeeCents - o.returnCostCents

export function orderProfit(o: Order): number {
  return keptBeforeAds(o) - o.adCostCents
}

export function totalsOf(data: Dataset, range: RangeKey): Totals {
  const start = rangeStart(range)
  const t: Totals = { revenue: 0, cost: 0, ads: 0, ship: 0, fees: 0, returns: 0, kept: 0 }
  for (const o of data.orders) {
    if (day(o) < start) continue
    t.revenue += o.revenueCents
    t.cost += o.productCostCents
    t.ship += o.shippingCents
    t.fees += o.paymentFeeCents
    t.returns += o.returnCostCents
  }
  // All spend in the range, including days when a channel sold nothing.
  for (const s of data.adSpend) if (s.date >= start) t.ads += s.spendCents
  t.kept = t.revenue - t.cost - t.ads - t.ship - t.fees - t.returns
  return t
}

export const inRange = memo((range) => {
  const start = rangeStart(range)
  return DATA.orders.filter((o) => day(o) >= start)
})

const spendInRange = memo((range) => {
  const start = rangeStart(range)
  return DATA.adSpend.filter((s) => s.date >= start)
})

export const totals = memo((range) => totalsOf(DATA, range))

export const waterfall = memo((range): WaterfallStep[] => {
  const t = totals(range)
  return [
    { key: 'revenue', label: 'Revenue', cents: t.revenue },
    { key: 'cost', label: 'Product cost', cents: -t.cost },
    { key: 'ads', label: 'Ads', cents: -t.ads },
    { key: 'ship', label: 'Shipping', cents: -t.ship },
    { key: 'fees', label: 'Payment fees', cents: -t.fees },
    { key: 'returns', label: 'Returns', cents: -t.returns },
    { key: 'kept', label: 'Kept', cents: t.kept },
  ]
})

/** Spend on days when its channel had no orders, so no order carries it. */
export const unattributedAds = memo((range) => {
  const attributed = inRange(range).reduce((s, o) => s + o.adCostCents, 0)
  return totals(range).ads - attributed
})

/** Channel kept subtracts the channel's full spend, so the rows sum to totals.kept. */
export const byChannel = memo((range): GroupRow[] => {
  const rows = new Map<ChannelId, GroupRow>(
    CHANNELS.map((c) => [c.id, { id: c.id, name: c.name, revenue: 0, kept: 0, orders: 0, lossOrders: 0 }]),
  )
  for (const o of inRange(range)) {
    const row = rows.get(o.channel)!
    row.revenue += o.revenueCents
    row.kept += keptBeforeAds(o)
    row.orders += 1
    if (o.profitCents < 0) row.lossOrders += 1
  }
  for (const s of spendInRange(range)) rows.get(s.channel)!.kept -= s.spendCents
  return [...rows.values()]
})

/**
 * Each order's revenue and profit is split over its lines by gross value,
 * the last line taking the rounding remainder. Product kept therefore sums
 * to the order profits; totals.kept is lower by unattributedAds.
 */
export const byProduct = memo((range): GroupRow[] => {
  const rows = new Map<string, GroupRow>(
    PRODUCTS.map((p) => [p.id, { id: p.id, name: p.name, revenue: 0, kept: 0, orders: 0, lossOrders: 0 }]),
  )
  for (const o of inRange(range)) {
    const gross = o.lines.reduce((s, l) => s + l.qty * l.unitPriceCents, 0)
    let revenueLeft = o.revenueCents
    let profitLeft = o.profitCents
    o.lines.forEach((l, i) => {
      const last = i === o.lines.length - 1
      const weight = (l.qty * l.unitPriceCents) / gross
      const revenue = last ? revenueLeft : Math.round(o.revenueCents * weight)
      const profit = last ? profitLeft : Math.round(o.profitCents * weight)
      revenueLeft -= revenue
      profitLeft -= profit
      const row = rows.get(l.productId)!
      row.revenue += revenue
      row.kept += profit
      row.orders += 1
      if (o.profitCents < 0) row.lossOrders += 1
    })
  }
  return [...rows.values()]
})

/** Every day in the range, zero days included; kept sums to totals.kept. */
export const daily = memo((range): DayRow[] => {
  const start = rangeStart(range)
  const rows = new Map<string, DayRow>()
  for (let i = 0; i < RANGE_DAYS[range]; i++) {
    const date = addDays(start, i)
    rows.set(date, { date, revenue: 0, kept: 0 })
  }
  for (const o of inRange(range)) {
    const row = rows.get(day(o))!
    row.revenue += o.revenueCents
    row.kept += keptBeforeAds(o)
  }
  for (const s of spendInRange(range)) rows.get(s.date)!.kept -= s.spendCents
  return [...rows.values()]
})

const losingSorted = memo((range) =>
  inRange(range)
    .filter((o) => o.profitCents < 0)
    .sort((a, b) => a.profitCents - b.profitCents),
)

export function losingOrders(range: RangeKey, limit = 10): Order[] {
  return losingSorted(range).slice(0, limit)
}
