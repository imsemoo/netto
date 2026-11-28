<script setup lang="ts">
import { computed } from 'vue'
import { money } from '../../data/format'
import { byProduct, inRange, totals, unattributedAds } from '../../data/metrics'
import BarList, { type BarItem } from '../components/BarList.vue'
import StateView from '../components/StateView.vue'
import { store } from '../store'

const units = computed(() => {
  const count = new Map<string, number>()
  for (const o of inRange(store.range)) {
    for (const l of o.lines) count.set(l.productId, (count.get(l.productId) ?? 0) + l.qty)
  }
  return count
})

const items = computed<BarItem[]>(() =>
  [...byProduct(store.range)]
    .sort((a, b) => b.kept - a.kept)
    .map((row) => ({
      id: row.id,
      name: row.name,
      revenue: row.revenue,
      kept: row.kept,
      orders: row.orders,
      stats: [{ label: 'Units', value: (units.value.get(row.id) ?? 0).toLocaleString('en-US') }],
    })),
)

const losing = computed(() => items.value.filter((i) => i.kept < 0).reverse())
const earning = computed(() => items.value.filter((i) => i.kept >= 0))
const scaleMax = computed(() => Math.max(0, ...items.value.map((i) => i.revenue)))

const productsKept = computed(() => items.value.reduce((s, i) => s + i.kept, 0))
const unattributed = computed(() => unattributedAds(store.range))
const overviewKept = computed(() => totals(store.range).kept)
</script>

<template>
  <section class="view" aria-labelledby="view-title">
    <h1 id="view-title" class="view-title">Products</h1>
    <template v-if="store.state === 'ready'">
      <section class="product-group" aria-labelledby="losing-title">
        <h2 id="losing-title" class="product-group-title">
          Losing products <span class="product-count">{{ losing.length }}</span>
        </h2>
        <BarList v-if="losing.length" :items="losing" :scale-max="scaleMax" />
        <p v-else class="product-note">No product lost money in this range.</p>
      </section>

      <section class="product-group" aria-labelledby="earning-title">
        <h2 id="earning-title" class="product-group-title">
          Making money <span class="product-count">{{ earning.length }}</span>
        </h2>
        <BarList :items="earning" :scale-max="scaleMax" />
      </section>

      <p class="product-note">
        Products keep {{ money(productsKept) }} together. {{ money(unattributed) }} of ad spend fell on days when its
        channel had no orders, so no product carries it. {{ money(productsKept) }} minus {{ money(unattributed) }} equals
        {{ money(overviewKept) }}, the kept figure on the Overview.
      </p>
    </template>
    <StateView v-else />
  </section>
</template>

<style scoped>
.product-group {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.product-group-title {
  display: flex;
  align-items: baseline;
  gap: var(--space-3);
  font-size: var(--fs-h3);
  font-weight: 800;
  font-stretch: 125%;
  line-height: var(--lh-heading-loose);
}

.product-count {
  font-family: var(--font-mono);
  font-size: 14px;
  font-weight: 500;
  font-stretch: 100%;
  color: var(--muted-label);
}

.product-note {
  max-inline-size: 64ch;
  font-size: var(--fs-body-sm);
  line-height: var(--lh-body);
  color: var(--muted-label);
}
</style>
