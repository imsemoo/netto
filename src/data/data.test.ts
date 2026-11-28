import { describe, expect, test } from 'vitest'
import { generate, HERO_30D, type RangeKey } from './generate'
import { byChannel, daily, inRange, losingOrders, orderProfit, totals, totalsOf, unattributedAds, byProduct, waterfall } from './metrics'
import { compact, money, signed } from './format'

const RANGES: RangeKey[] = ['7d', '30d', '90d']

test('the same seed gives the same orders and totals', () => {
  const a = generate()
  const b = generate()
  expect(a.orders[0]).toEqual(b.orders[0])
  expect(a.orders.at(-1)).toEqual(b.orders.at(-1))
  expect(JSON.stringify(RANGES.map((r) => totalsOf(a, r)))).toBe(JSON.stringify(RANGES.map((r) => totalsOf(b, r))))
})

test('ids are sequential from NT-10001 and amounts are integer cents', () => {
  const { orders, adSpend } = generate()
  orders.forEach((o, i) => expect(o.id).toBe(`NT-${10001 + i}`))
  const amounts = orders.flatMap((o) => [o.discountCents, o.revenueCents, o.productCostCents, o.shippingCents, o.paymentFeeCents, o.adCostCents, o.returnCostCents, o.profitCents])
  expect(amounts.every(Number.isInteger)).toBe(true)
  expect(adSpend.every((s) => Number.isInteger(s.spendCents))).toBe(true)
})

describe.each(RANGES)('%s', (range) => {
  test('the waterfall steps sum exactly to kept', () => {
    const steps = waterfall(range)
    const kept = steps.at(-1)!
    expect(kept.key).toBe('kept')
    expect(steps.slice(0, -1).reduce((s, x) => s + x.cents, 0)).toBe(kept.cents)
    expect(kept.cents).toBe(totals(range).kept)
  })

  test('channels and days sum to the totals; products sum to kept less unattributed ads', () => {
    const t = totals(range)
    const sum = (rows: { revenue: number; kept: number }[]) => rows.reduce((s, r) => ({ revenue: s.revenue + r.revenue, kept: s.kept + r.kept }), { revenue: 0, kept: 0 })
    expect(sum(byChannel(range))).toEqual({ revenue: t.revenue, kept: t.kept })
    expect(sum(daily(range))).toEqual({ revenue: t.revenue, kept: t.kept })
    expect(sum(byProduct(range))).toEqual({ revenue: t.revenue, kept: t.kept + unattributedAds(range) })
  })
})

test('every order profit equals its parts', () => {
  for (const o of generate().orders) {
    expect(o.profitCents).toBe(o.revenueCents - o.productCostCents - o.adCostCents - o.shippingCents - o.paymentFeeCents - o.returnCostCents)
    expect(orderProfit(o)).toBe(o.profitCents)
  }
})

test('pinned hero: 30-day revenue $48,210 and kept $6,904', () => {
  expect(HERO_30D).toEqual({ revenueCents: 4821000, keptCents: 690400 })
  expect(totals('30d').revenue).toBe(4821000)
  expect(totals('30d').kept).toBe(690400)
  expect(money(totals('30d').revenue)).toBe('$48,210')
  expect(money(totals('30d').kept)).toBe('$6,904')
})

test('sanity: volume, AOV, margin and losing orders', () => {
  const t = totals('30d')
  const orders = inRange('30d')
  expect(t.kept / t.revenue).toBeCloseTo(0.143, 3)
  expect(orders.length / 30).toBeGreaterThan(20)
  expect(orders.length / 30).toBeLessThan(26)
  expect(t.revenue / orders.length).toBeGreaterThan(6000)
  expect(t.revenue / orders.length).toBeLessThan(8000)
  const losing = losingOrders('30d')
  expect(losing.length).toBeGreaterThan(0)
  expect(losing.every((o) => o.profitCents < 0)).toBe(true)
  expect(losingOrders('30d', 3)).toHaveLength(3)
})

test('format', () => {
  expect(money(4821000)).toBe('$48,210')
  expect(money(4821000, { cents: true })).toBe('$48,210.00')
  expect(money(1240)).toBe('$12.40')
  expect(compact(4821000)).toBe('48.2k')
  expect(signed(1240)).toBe('+$12.40')
  expect(signed(-321000)).toBe('-$3,210')
  expect(signed(0)).toBe('$0.00')
})
