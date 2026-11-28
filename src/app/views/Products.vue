<script setup lang="ts">
import { computed } from 'vue'
import { money } from '../../data/format'
import { byProduct, inRange, totals, unattributedAds } from '../../data/metrics'
import ProductThumb from '../components/ProductThumb.vue'
import StateView from '../components/StateView.vue'
import { store } from '../store'

interface ProductCard {
  id: string
  name: string
  revenue: number
  kept: number
  units: number
}

const percent = new Intl.NumberFormat('en-US', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 })
const marginOf = (card: ProductCard) => percent.format(card.revenue > 0 ? card.kept / card.revenue : 0)

const units = computed(() => {
  const count = new Map<string, number>()
  for (const o of inRange(store.range)) {
    for (const l of o.lines) count.set(l.productId, (count.get(l.productId) ?? 0) + l.qty)
  }
  return count
})

const cards = computed<ProductCard[]>(() =>
  [...byProduct(store.range)]
    .sort((a, b) => b.kept - a.kept)
    .map((row) => ({ id: row.id, name: row.name, revenue: row.revenue, kept: row.kept, units: units.value.get(row.id) ?? 0 })),
)

const groups = computed(() => [
  { key: 'losing', title: 'Losing products', cards: cards.value.filter((c) => c.kept < 0).reverse() },
  { key: 'earning', title: 'Making money', cards: cards.value.filter((c) => c.kept >= 0) },
])

const productsKept = computed(() => cards.value.reduce((s, c) => s + c.kept, 0))
const unattributed = computed(() => unattributedAds(store.range))
const overviewKept = computed(() => totals(store.range).kept)
</script>

<template>
  <section class="view" aria-labelledby="view-title">
    <h1 id="view-title" class="view-title">Products</h1>
    <template v-if="store.state === 'ready'">
      <section v-for="group in groups" :key="group.key" class="product-group" :aria-labelledby="`${group.key}-title`">
        <h2 :id="`${group.key}-title`" class="product-group-title">
          {{ group.title }} <span class="product-count">{{ group.cards.length }}</span>
        </h2>
        <ul v-if="group.cards.length" class="product-grid" role="list">
          <li v-for="card in group.cards" :key="card.id" class="product-card" :class="{ 'is-loss': card.kept < 0 }">
            <span class="product-photo"><ProductThumb :product-id="card.id" /></span>
            <h3 class="product-name">{{ card.name }}</h3>
            <p v-if="card.kept < 0" class="product-tag">Loses money</p>
            <dl class="product-stats">
              <div class="product-stat">
                <dt class="product-label">Kept</dt>
                <dd class="product-kept">{{ money(card.kept) }}</dd>
              </div>
              <div class="product-stat">
                <dt class="product-label">Margin</dt>
                <dd>{{ marginOf(card) }}</dd>
              </div>
              <div class="product-stat">
                <dt class="product-label">Revenue</dt>
                <dd>{{ money(card.revenue) }}</dd>
              </div>
              <div class="product-stat">
                <dt class="product-label">Units</dt>
                <dd>{{ card.units.toLocaleString('en-US') }}</dd>
              </div>
            </dl>
          </li>
        </ul>
        <p v-else class="product-note">No product lost money in this range.</p>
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

.product-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-5) var(--space-4);
  padding: 0;
  list-style: none;
}

.product-card {
  --loss: #ff6b5e;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
}

.product-photo {
  display: block;
  aspect-ratio: 1;
  margin-block-end: var(--space-2);
}

.product-name {
  font-size: 16px;
  font-weight: 600;
  line-height: var(--lh-heading-loose);
  overflow-wrap: anywhere;
}

.product-tag {
  align-self: start;
  padding: 2px var(--space-2);
  border: 1px solid var(--loss);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 500;
  line-height: var(--lh-label);
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--loss);
}

.product-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-2) var(--space-3);
  margin: 0;
  padding-block-start: var(--space-2);
  border-block-start: 1px solid var(--faint);
  font-family: var(--font-mono);
  font-size: 13px;
  line-height: var(--lh-label);
  font-variant-numeric: tabular-nums;
}

.product-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.product-stat dd {
  margin: 0;
  overflow-wrap: anywhere;
}

.product-label {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--muted-label);
}

.product-kept {
  color: var(--lime);
}

.is-loss .product-kept {
  color: var(--loss);
}

.product-note {
  max-inline-size: 64ch;
  font-size: var(--fs-body-sm);
  line-height: var(--lh-body);
  color: var(--muted-label);
}

@media (min-width: 1024px) {
  .product-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-6) var(--space-5);
  }

  .product-name {
    font-size: 18px;
  }

  .product-stats {
    font-size: 14px;
  }
}

/* Cards lift a little under a hovering pointer */
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .product-card {
    transition: translate 220ms cubic-bezier(0.33, 1, 0.68, 1);
  }

  .product-card:hover {
    translate: 0 -4px;
  }
}
</style>
