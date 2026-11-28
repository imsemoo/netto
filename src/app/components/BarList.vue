<script setup lang="ts">
import { computed } from 'vue'
import { money } from '../../data/format'
import Icon from './Icon.vue'
import ProductThumb from './ProductThumb.vue'

export interface BarStat {
  label: string
  value: string
}

export interface BarItem {
  id: string
  name: string
  revenue: number
  kept: number
  orders: number
  /** A channel logo or glyph from src/assets/icons. */
  icon?: string
  /** Shows the product's thumbnail beside the name. */
  productId?: string
  /** Shown after revenue, before kept, e.g. ad spend or units. */
  stats?: BarStat[]
}

const props = defineProps<{
  items: BarItem[]
  /** Revenue that fills a whole bar; defaults to the largest in the list. */
  scaleMax?: number
}>()

const percent = new Intl.NumberFormat('en-US', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 })

const max = computed(() => props.scaleMax ?? Math.max(0, ...props.items.map((i) => i.revenue)))

const widthOf = (cents: number) => (max.value > 0 ? `${Math.min(100, (Math.abs(cents) / max.value) * 100)}%` : '0%')
const marginOf = (item: BarItem) => percent.format(item.revenue > 0 ? item.kept / item.revenue : 0)
</script>

<template>
  <ul class="bar-list" role="list">
    <li v-for="item in items" :key="item.id" class="bar-row" :class="{ 'is-loss': item.kept < 0 }">
      <p class="bar-name">
        <ProductThumb v-if="item.productId" :product-id="item.productId" :size="40" />
        <Icon v-else-if="item.icon" :name="item.icon" :size="18" class="channel-logo" />
        {{ item.name }}
        <span v-if="item.kept < 0" class="bar-tag">Loses money</span>
      </p>

      <div class="bar-track" aria-hidden="true">
        <span class="bar bar-revenue" :style="{ inlineSize: widthOf(item.revenue) }"></span>
        <span class="bar bar-kept" :style="{ inlineSize: widthOf(item.kept) }"></span>
      </div>

      <dl class="bar-stats">
        <div class="bar-stat">
          <dt class="bar-label">Revenue</dt>
          <dd>{{ money(item.revenue) }}</dd>
        </div>
        <div v-for="stat in item.stats" :key="stat.label" class="bar-stat">
          <dt class="bar-label">{{ stat.label }}</dt>
          <dd>{{ stat.value }}</dd>
        </div>
        <div class="bar-stat">
          <dt class="bar-label">Kept</dt>
          <dd class="bar-kept-value">{{ money(item.kept) }}</dd>
        </div>
        <div class="bar-stat">
          <dt class="bar-label">Margin</dt>
          <dd>{{ marginOf(item) }}</dd>
        </div>
        <div class="bar-stat">
          <dt class="bar-label">Orders</dt>
          <dd>{{ item.orders.toLocaleString('en-US') }}</dd>
        </div>
      </dl>
    </li>
  </ul>
</template>

<style scoped>
.bar-list {
  list-style: none;
  padding: 0;
  border-block-start: 1px solid var(--faint);
}

.bar-row {
  --loss: #ff6b5e;
  display: grid;
  grid-template-columns: minmax(0, 13rem) minmax(0, 1fr) minmax(0, auto);
  align-items: center;
  gap: var(--space-3) var(--space-5);
  padding-block: var(--space-4);
  border-block-end: 1px solid var(--faint);
}

.bar-row > * {
  min-width: 0;
}

.bar-name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1) var(--space-3);
  font-size: var(--fs-body-sm);
  font-weight: 600;
  line-height: var(--lh-heading-loose);
}

.bar-tag {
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

.bar-track {
  display: grid;
  gap: 3px;
}

.bar {
  display: block;
  block-size: 8px;
  min-inline-size: 2px;
}

.bar-revenue {
  background: var(--dim-numeral);
}

.bar-kept {
  background: var(--lime);
}

.is-loss .bar-kept {
  background: var(--loss);
}

.bar-stats {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-5);
  font-family: var(--font-mono);
  font-size: 14px;
  line-height: var(--lh-label);
  font-variant-numeric: tabular-nums;
}

.bar-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-inline-size: 5.5rem;
}

.bar-label {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--muted-label);
}

.bar-kept-value {
  color: var(--lime);
}

.is-loss .bar-kept-value {
  color: var(--loss);
}

@media (max-width: 1100px) {
  .bar-row {
    grid-template-columns: minmax(0, 13rem) minmax(0, 1fr);
  }

  .bar-stats {
    grid-column: 1 / -1;
  }
}

@media (max-width: 767px) {
  .bar-row {
    grid-template-columns: minmax(0, 1fr);
  }

  .bar-stat {
    min-inline-size: 4.5rem;
  }
}
</style>
