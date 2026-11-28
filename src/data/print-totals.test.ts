import { test } from 'vitest'
import { inRange, losingOrders, totals } from './metrics'
import { money } from './format'
import type { RangeKey } from './generate'

test('print totals for 7d, 30d and 90d', () => {
  for (const range of ['7d', '30d', '90d'] as RangeKey[]) {
    const t = totals(range)
    const parts = Object.entries(t).map(([k, v]) => `${k} ${money(v, { cents: true })}`).join(' | ')
    const margin = ((t.kept / t.revenue) * 100).toFixed(2)
    console.log(`${range}: orders ${inRange(range).length} | ${parts} | margin ${margin}% | losing ${losingOrders(range, Infinity).length}`)
  }
})
