<script setup lang="ts">
import { computed } from 'vue'
import { money } from '../../data/format'
import { addDays, RANGE_DAYS, rangeStart, type Order } from '../../data/generate'
import { daily, inRange, totals, waterfall } from '../../data/metrics'
import Icon from '../components/Icon.vue'
import StateView from '../components/StateView.vue'
import TrendLine from '../components/TrendLine.vue'
import Waterfall from '../components/Waterfall.vue'
import { STEP_ICON } from '../icons'
import { useTween } from '../motion'
import { store } from '../store'

interface PeriodSums {
  revenue: number
  kept: number
  ads: number
  orders: number
  lossOrders: number
}

interface Delta {
  text: string
  tone: 'good' | 'bad' | 'flat'
}

const percentFormat = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 })
const changeFormat = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' })
const pointsFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1, signDisplay: 'exceptZero' })
const countFormat = new Intl.NumberFormat('en-US')

const dayOf = (o: Order) => o.placedAt.slice(0, 10)
const keptBeforeAds = (o: Order) =>
  o.revenueCents - o.productCostCents - o.shippingCents - o.paymentFeeCents - o.returnCostCents
const margin = (p: PeriodSums) => (p.revenue === 0 ? 0 : p.kept / p.revenue)

const current = computed((): PeriodSums => {
  const t = totals(store.range)
  const orders = inRange(store.range)
  return {
    revenue: t.revenue,
    kept: t.kept,
    ads: t.ads,
    orders: orders.length,
    lossOrders: orders.filter((o) => o.profitCents < 0).length,
  }
})

/**
 * The equal-length window just before the range, rebuilt from the 90-day
 * daily rows: a day's ad spend is its profit before ads minus its kept.
 * Null when that window starts before the 90 days of sample data.
 */
const previous = computed((): PeriodSums | null => {
  const end = rangeStart(store.range)
  const start = addDays(end, -RANGE_DAYS[store.range])
  if (start < rangeStart('90d')) return null
  const inWindow = (date: string) => date >= start && date < end
  const orders = inRange('90d').filter((o) => inWindow(dayOf(o)))
  const days = daily('90d').filter((d) => inWindow(d.date))
  const revenue = days.reduce((s, d) => s + d.revenue, 0)
  const kept = days.reduce((s, d) => s + d.kept, 0)
  const beforeAds = orders.reduce((s, o) => s + keptBeforeAds(o), 0)
  return {
    revenue,
    kept,
    ads: beforeAds - kept,
    orders: orders.length,
    lossOrders: orders.filter((o) => o.profitCents < 0).length,
  }
})

function toneOf(change: number, higherIsBetter: boolean): Delta['tone'] {
  if (change === 0) return 'flat'
  return change > 0 === higherIsBetter ? 'good' : 'bad'
}

function relative(pick: (p: PeriodSums) => number, higherIsBetter = true): Delta | null {
  const before = previous.value
  if (!before || pick(before) === 0) return null
  const change = (pick(current.value) - pick(before)) / Math.abs(pick(before))
  return { text: changeFormat.format(change), tone: toneOf(change, higherIsBetter) }
}

const marginDelta = computed((): Delta | null => {
  if (!previous.value) return null
  const change = (margin(current.value) - margin(previous.value)) * 100
  const rounded = Math.round(change * 10) / 10
  return { text: `${pointsFormat.format(rounded)} pts`, tone: toneOf(rounded, true) }
})

// The figures ease to a new range once its view is ready, so the count runs where it can be seen.
const live = (pick: (p: PeriodSums) => number) => () => (store.state === 'ready' ? pick(current.value) : null)
const shown = {
  kept: useTween(live((p) => p.kept)),
  revenue: useTween(live((p) => p.revenue)),
  margin: useTween(live(margin)),
  orders: useTween(live((p) => p.orders)),
  lossOrders: useTween(live((p) => p.lossOrders)),
  ads: useTween(live((p) => p.ads)),
}
const dollars = (cents: number) => money(Math.round(cents), { cents: false })
const count = (n: number) => countFormat.format(Math.round(n))

const keptKpi = computed(() => ({ value: dollars(shown.kept.value), delta: relative((p) => p.kept) }))

const kpis = computed(() => [
  { key: 'revenue', icon: STEP_ICON.revenue, label: 'Revenue', value: dollars(shown.revenue.value), delta: relative((p) => p.revenue) },
  { key: 'margin', icon: 'percent', label: 'Margin', value: percentFormat.format(shown.margin.value), delta: marginDelta.value },
  { key: 'orders', icon: 'shopping-bag', label: 'Orders', value: count(shown.orders.value), delta: relative((p) => p.orders) },
  { key: 'loss', icon: 'trending-down', label: 'Orders that lost money', value: count(shown.lossOrders.value), delta: relative((p) => p.lossOrders, false) },
  { key: 'ads', icon: STEP_ICON.ads, label: 'Ad spend', value: dollars(shown.ads.value), delta: relative((p) => p.ads, false) },
])

const days = computed(() => RANGE_DAYS[store.range])
const steps = computed(() => waterfall(store.range))
const trend = computed(() => daily(store.range))

const leaks = computed(() => {
  const revenue = totals(store.range).revenue
  return steps.value
    .filter((s) => s.cents < 0)
    .sort((a, b) => a.cents - b.cents)
    .slice(0, 3)
    .map((s) => {
      const share = revenue === 0 ? 0 : -s.cents / revenue
      return { key: s.key, label: s.label, amount: money(-s.cents, { cents: false }), share: percentFormat.format(share), width: `${share * 100}%` }
    })
})
</script>

<template>
  <section class="view" aria-labelledby="view-title">
    <h1 id="view-title" class="view-title">Overview</h1>

    <div v-if="store.state === 'ready'" class="overview">
      <section class="kpis" aria-labelledby="kpi-title">
        <h2 id="kpi-title" class="visually-hidden">Last {{ days }} days</h2>

        <div class="kpi-hero">
          <p class="label kpi-label"><Icon :name="STEP_ICON.kept" :size="16" class="kpi-icon" />Kept in {{ days }} days</p>
          <p class="hero-value">{{ keptKpi.value }}</p>
          <p v-if="keptKpi.delta" class="delta" :class="`delta-${keptKpi.delta.tone}`">
            {{ keptKpi.delta.text }}
            <span class="delta-context">vs previous {{ days }} days</span>
          </p>
          <p v-else class="delta delta-flat">No earlier {{ days }} days in the sample</p>
        </div>

        <dl class="kpi-list">
          <div v-for="kpi in kpis" :key="kpi.key" class="kpi edge-light">
            <dt class="label kpi-label"><Icon :name="kpi.icon" :size="14" class="kpi-icon" />{{ kpi.label }}</dt>
            <dd class="kpi-value">{{ kpi.value }}</dd>
            <dd v-if="kpi.delta" class="delta" :class="`delta-${kpi.delta.tone}`">
              {{ kpi.delta.text }}
              <span class="visually-hidden">vs previous {{ days }} days</span>
            </dd>
          </div>
        </dl>
      </section>

      <section class="panel panel-waterfall edge-light" aria-labelledby="waterfall-title">
        <h2 id="waterfall-title" class="panel-title">Where the revenue went</h2>
        <Waterfall :steps="steps" size="full" />
      </section>

      <div class="side">
        <section class="panel edge-light" aria-labelledby="trend-title">
          <h2 id="trend-title" class="panel-title">Daily kept</h2>
          <TrendLine :days="trend" />
        </section>

        <section class="panel edge-light" aria-labelledby="leaks-title">
          <h2 id="leaks-title" class="panel-title">Biggest leaks</h2>
          <ol class="leaks">
            <li v-for="leak in leaks" :key="leak.key" class="leak">
              <span class="leak-name label"><Icon :name="STEP_ICON[leak.key]" :size="14" class="step-icon" />{{ leak.label }}</span>
              <span class="leak-share">{{ leak.share }}</span>
              <span class="leak-amount">{{ leak.amount }} of revenue</span>
              <span class="leak-bar" aria-hidden="true"><span :style="{ inlineSize: leak.width }"></span></span>
            </li>
          </ol>
        </section>
      </div>
    </div>
    <StateView v-else />
  </section>
</template>

<style scoped>
.overview {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-7);
}

.overview > *,
.side > * {
  min-width: 0;
}

/* KPIs */

.kpis {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-6);
}

.kpi-hero {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
  container-type: inline-size;
}

.hero-value {
  font-family: var(--font-display);
  font-size: clamp(40px, 20cqi, 128px);
  white-space: nowrap;
  font-weight: 800;
  font-stretch: 125%;
  line-height: var(--lh-display);
  font-variant-numeric: tabular-nums;
  color: var(--lime);
}

.kpi-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-5) var(--space-4);
  margin: 0;
}

.kpi {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  padding-block-start: var(--space-3);
  border-block-start: 1px solid var(--faint);
}

.kpi-label {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.kpi-icon {
  color: var(--ink);
  opacity: 0.8;
}

.kpi-hero .kpi-icon {
  color: var(--lime);
  opacity: 1;
}

.kpi dd {
  margin: 0;
}

.kpi-value {
  font-family: var(--font-display);
  font-size: clamp(22px, 2.2vw, 32px);
  font-weight: 800;
  font-stretch: 112%;
  line-height: var(--lh-heading);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}

.delta {
  font-family: var(--font-mono);
  font-size: var(--fs-label-sm);
  font-weight: 500;
  line-height: var(--lh-label);
  letter-spacing: 0.04em;
  font-variant-numeric: tabular-nums;
}

.delta-good {
  color: var(--lime);
}

.delta-bad {
  color: #ff9a85;
}

.delta-flat,
.delta-context {
  color: var(--muted-label);
}

.delta-context {
  margin-inline-start: var(--space-2);
  text-transform: uppercase;
  letter-spacing: 0.12em;
}

.delta-flat {
  text-transform: uppercase;
  letter-spacing: 0.12em;
}

/* Panels */

.panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  padding-block-start: var(--space-5);
  border-block-start: 1px solid var(--faint);
}

.panel-title {
  font-size: var(--fs-h3);
  font-weight: 800;
  font-stretch: 125%;
  line-height: var(--lh-heading-loose);
}

.side {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--space-7);
  align-content: start;
}

/* Leaks */

.leaks {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  margin: 0;
  padding: 0;
  list-style: none;
}

.leak {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas:
    'name share'
    'bar bar'
    'amount amount';
  gap: var(--space-2) var(--space-4);
  align-items: baseline;
}

.leak > * {
  min-width: 0;
}

.leak-name {
  grid-area: name;
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.leak-share {
  grid-area: share;
  font-family: var(--font-display);
  font-size: 28px;
  font-weight: 800;
  font-stretch: 125%;
  line-height: var(--lh-display);
  font-variant-numeric: tabular-nums;
}

.leak-bar {
  grid-area: bar;
  display: block;
  block-size: 4px;
  background: var(--faint);
}

.leak-bar span {
  display: block;
  block-size: 100%;
  background: #7a7f75;
}

.leak-amount {
  grid-area: amount;
  font-family: var(--font-mono);
  font-size: var(--fs-label-sm);
  line-height: var(--lh-body);
  color: var(--muted-label);
}

/* Desktop: KPIs on top, the waterfall wide, trend and leaks beside it */

@media (min-width: 768px) {
  .kpi-list {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (min-width: 1100px) {
  .overview {
    grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr);
    gap: var(--space-7) var(--space-8);
  }

  .kpis {
    grid-column: 1 / -1;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr);
    align-items: end;
    gap: var(--space-8);
  }
}
</style>
