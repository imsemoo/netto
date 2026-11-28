<script setup lang="ts">
import { computed, ref } from 'vue'
import { money } from '../../data/format'
import { byChannel, inRange, orderProfit, totals } from '../../data/metrics'
import type { ChannelId } from '../../data/catalog'
import BarList, { type BarItem } from '../components/BarList.vue'
import StateView from '../components/StateView.vue'
import { CHANNEL_ICON } from '../icons'
import { store } from '../store'

type SortKey = 'kept' | 'revenue'

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'kept', label: 'Kept' },
  { key: 'revenue', label: 'Revenue' },
]

const sortBy = ref<SortKey>('kept')

const sums = computed(() => totals(store.range))

/** A channel's kept already has its full spend taken off, so spend = kept before ads − kept. */
const rows = computed(() => {
  const keptBeforeAds = new Map<string, number>()
  for (const o of inRange(store.range)) {
    keptBeforeAds.set(o.channel, (keptBeforeAds.get(o.channel) ?? 0) + orderProfit(o) + o.adCostCents)
  }
  return byChannel(store.range).map((row) => ({ ...row, ads: (keptBeforeAds.get(row.id) ?? 0) - row.kept }))
})

const items = computed<BarItem[]>(() =>
  [...rows.value]
    .sort((a, b) => b[sortBy.value] - a[sortBy.value])
    .map((row) => ({
      id: row.id,
      name: row.name,
      icon: CHANNEL_ICON[row.id as ChannelId],
      revenue: row.revenue,
      kept: row.kept,
      orders: row.orders,
      stats: [
        { label: 'Ad spend', value: money(row.ads) },
        { label: 'Lost money', value: `${row.lossOrders.toLocaleString('en-US')} orders` },
      ],
    })),
)

const lossOrders = computed(() => rows.value.reduce((s, r) => s + r.lossOrders, 0))

const insight = computed(() => {
  const withOrders = rows.value.filter((r) => r.orders > 0)
  if (withOrders.length === 0) return ''
  const perOrder = (r: (typeof withOrders)[number]) => r.kept / r.orders
  const best = withOrders.reduce((a, b) => (perOrder(b) > perOrder(a) ? b : a))
  const worst = withOrders.reduce((a, b) => (perOrder(b) < perOrder(a) ? b : a))
  const lead = `${best.name} keeps ${money(Math.round(perOrder(best)))} per order, the most of any channel.`
  if (worst.id === best.id) return lead
  const tail =
    worst.kept < 0
      ? `${worst.name} loses ${money(Math.round(-perOrder(worst)))} per order after ${money(worst.ads)} of ads.`
      : `${worst.name} keeps the least, ${money(Math.round(perOrder(worst)))} per order.`
  return `${lead} ${tail}`
})
</script>

<template>
  <section class="view" aria-labelledby="view-title">
    <h1 id="view-title" class="view-title">Channels</h1>
    <template v-if="store.state === 'ready'">
      <p class="breakdown-insight">{{ insight }}</p>

      <div class="breakdown-head">
        <p class="breakdown-total">
          <span class="label">All channels</span>
          {{ money(sums.revenue) }} revenue, {{ money(sums.kept) }} kept, {{ lossOrders.toLocaleString('en-US') }} orders lost money
        </p>
        <div class="breakdown-sort" role="group" aria-labelledby="channel-sort-label">
          <span id="channel-sort-label" class="label">Sort by</span>
          <div class="range-switch">
            <button
              v-for="sort in SORTS"
              :key="sort.key"
              type="button"
              class="range-button"
              :aria-pressed="sortBy === sort.key"
              @click="sortBy = sort.key"
            >
              {{ sort.label }}
            </button>
          </div>
        </div>
      </div>

      <BarList :items="items" />
    </template>
    <StateView v-else />
  </section>
</template>

<style scoped>
.breakdown-insight {
  max-inline-size: 60ch;
  font-size: var(--fs-body-sm);
  line-height: var(--lh-body);
}

.breakdown-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-4) var(--space-6);
}

.breakdown-head > * {
  min-width: 0;
}

.breakdown-total {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  font-family: var(--font-mono);
  font-size: 14px;
  line-height: var(--lh-body);
  font-variant-numeric: tabular-nums;
}

.breakdown-sort {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

@media (max-width: 767px) {
  .breakdown-sort {
    inline-size: 100%;
  }

  .breakdown-sort .range-switch {
    flex: 1 1 auto;
    inline-size: auto;
  }
}
</style>
