<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { CHANNELS, PRODUCT_BY_ID } from '../../data/catalog'
import { money, signed } from '../../data/format'
import type { Order } from '../../data/generate'
import { inRange, orderProfit } from '../../data/metrics'
import { CHANNEL_ICON, STEP_ICON } from '../icons'
import Icon from './Icon.vue'
import ProductThumb from './ProductThumb.vue'

const props = defineProps<{ orderId: string }>()
const emit = defineEmits<{ close: [] }>()

// The generator spans exactly 90 days, so the 90 day range is the full dataset.
const ORDER_BY_ID = new Map(inRange('90d').map((o) => [o.id, o]))
const CHANNEL_NAMES = new Map(CHANNELS.map((c) => [c.id, c.name]))

const dayFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 0 })

const headingId = `${useId()}-heading`
const dialog = ref<HTMLDialogElement | null>(null)
const closeButton = ref<HTMLButtonElement | null>(null)

const order = computed<Order | undefined>(() => ORDER_BY_ID.get(props.orderId))

/** "Nov 27 2026 23:41" with no comma, read from the stored local time. */
const placed = (o: Order) =>
  `${dayFormat.format(new Date(`${o.placedAt}Z`))} ${o.placedAt.slice(0, 4)} ${o.placedAt.slice(11, 16)}`

const costs = computed(() => {
  const o = order.value
  if (!o) return []
  return [
    { key: 'cost', label: 'Product cost', cents: o.productCostCents },
    { key: 'ads', label: 'Ads', cents: o.adCostCents },
    { key: 'ship', label: 'Shipping', cents: o.shippingCents },
    { key: 'returns', label: 'Returns', cents: o.returnCostCents },
    { key: 'fees', label: 'Payment fees', cents: o.paymentFeeCents },
  ] as const
})

const profit = computed(() => (order.value ? orderProfit(order.value) : 0))

/** A step's bar as a share of revenue; a cost larger than revenue fills the track. */
const shareOfRevenue = (cents: number) => {
  const revenue = order.value?.revenueCents ?? 0
  return revenue > 0 ? `${Math.min(100, (Math.abs(cents) / revenue) * 100).toFixed(1)}%` : '0%'
}

const lines = computed(() =>
  (order.value?.lines ?? []).map((line) => ({
    productId: line.productId,
    name: PRODUCT_BY_ID[line.productId]?.name ?? line.productId,
    qty: line.qty,
    unitCents: line.unitPriceCents,
    totalCents: line.qty * line.unitPriceCents,
  })),
)

const why = computed(() => {
  const o = order.value
  if (!o) return ''
  const largest = costs.value.reduce((a, b) => (b.cents > a.cents ? b : a))
  const share = o.revenueCents > 0 ? ` which is ${percent.format(largest.cents / o.revenueCents)} of revenue` : ''
  return `${largest.label} took the most at ${money(largest.cents, { cents: true })}${share}`
})

let previousOverflow = ''

onMounted(() => {
  previousOverflow = document.documentElement.style.overflow
  document.documentElement.style.overflow = 'hidden'
  dialog.value?.showModal()
  closeButton.value?.focus()
})

onBeforeUnmount(() => {
  document.documentElement.style.overflow = previousOverflow
})

/** A click that lands on the dialog itself, not its panel, is a click on the backdrop. */
function onDialogClick(event: MouseEvent): void {
  if (event.target === dialog.value) emit('close')
}
</script>

<template>
  <dialog
    ref="dialog"
    class="drawer"
    :aria-labelledby="headingId"
    @cancel.prevent="emit('close')"
    @close="emit('close')"
    @click="onDialogClick"
  >
    <div class="drawer-panel">
      <span v-if="order?.lines[0]" class="drawer-hero"><ProductThumb :product-id="order.lines[0].productId" eager /></span>
      <div class="drawer-top">
        <p class="label">Order</p>
        <button ref="closeButton" type="button" class="drawer-close" @click="emit('close')">Close</button>
      </div>

      <template v-if="order">
        <header class="drawer-head">
          <h2 :id="headingId" class="drawer-id">{{ order.id }}</h2>
          <p class="drawer-meta">
            <span>{{ placed(order) }}</span>
            <span class="drawer-channel">
              <Icon :name="CHANNEL_ICON[order.channel]" :size="14" class="channel-logo" />{{
                CHANNEL_NAMES.get(order.channel) ?? order.channel
              }}
            </span>
            <span>{{ order.region }}</span>
            <span v-if="order.returned" class="drawer-returned">Returned</span>
          </p>
        </header>

        <section class="drawer-profit" aria-label="Profit">
          <p class="drawer-verdict label" :class="profit < 0 ? 'drawer-loss' : 'drawer-gain'">
            {{ profit < 0 ? 'Lost' : 'Kept' }}
          </p>
          <p class="drawer-amount" :class="profit < 0 ? 'drawer-loss' : profit > 0 ? 'drawer-gain' : ''">
            {{ signed(profit, { cents: true }) }}
          </p>
          <p class="drawer-why"><span class="label">Why</span> {{ why }}</p>
        </section>

        <section class="drawer-section">
          <h3 class="drawer-subhead label">Where the revenue went</h3>
          <ul class="drawer-flow" role="list">
            <li class="drawer-flow-row">
              <p class="drawer-flow-name">Revenue</p>
              <p class="drawer-flow-value">{{ money(order.revenueCents, { cents: true }) }}</p>
              <span class="drawer-flow-track" aria-hidden="true"><span class="drawer-flow-bar flow-revenue"></span></span>
            </li>
            <li v-for="cost in costs" :key="cost.key" class="drawer-flow-row">
              <p class="drawer-flow-name"><Icon :name="STEP_ICON[cost.key]" :size="14" class="step-icon" />{{ cost.label }}</p>
              <p class="drawer-flow-value">{{ signed(-cost.cents, { cents: true }) }}</p>
              <span class="drawer-flow-track" aria-hidden="true">
                <span v-if="cost.cents > 0" class="drawer-flow-bar flow-cost" :style="{ inlineSize: shareOfRevenue(cost.cents) }"></span>
              </span>
            </li>
            <li class="drawer-flow-row drawer-flow-total" :class="profit < 0 ? 'drawer-loss' : 'drawer-gain'">
              <p class="drawer-flow-name">{{ profit < 0 ? 'Lost' : 'Kept' }}</p>
              <p class="drawer-flow-value">{{ signed(profit, { cents: true }) }}</p>
              <span class="drawer-flow-track" aria-hidden="true">
                <span v-if="profit !== 0" class="drawer-flow-bar flow-total" :style="{ inlineSize: shareOfRevenue(profit) }"></span>
              </span>
            </li>
          </ul>
        </section>

        <section class="drawer-section">
          <h3 class="drawer-subhead label">Line items</h3>
          <table class="drawer-lines">
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col" class="drawer-num">Qty</th>
                <th scope="col" class="drawer-num">Unit</th>
                <th scope="col" class="drawer-num">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="line in lines" :key="line.productId">
                <th scope="row" class="drawer-product">
                  <span class="drawer-product-name"><ProductThumb :product-id="line.productId" :size="48" eager />{{ line.name }}</span>
                </th>
                <td class="drawer-num">{{ line.qty }}</td>
                <td class="drawer-num">{{ money(line.unitCents, { cents: true }) }}</td>
                <td class="drawer-num">{{ money(line.totalCents, { cents: true }) }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr v-if="order.discountCents > 0">
                <th scope="row" colspan="3">Discount</th>
                <td class="drawer-num">{{ signed(-order.discountCents, { cents: true }) }}</td>
              </tr>
              <tr>
                <th scope="row" colspan="3">Revenue</th>
                <td class="drawer-num">{{ money(order.revenueCents, { cents: true }) }}</td>
              </tr>
            </tfoot>
          </table>
        </section>
      </template>

      <div v-else class="drawer-missing">
        <h2 :id="headingId" class="drawer-id">Order not found</h2>
        <p class="drawer-missing-text">No order {{ orderId }} in this sample data</p>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.drawer {
  position: fixed;
  inset-block: 0;
  inset-inline-start: auto;
  inset-inline-end: 0;
  margin: 0;
  padding: 0;
  inline-size: min(440px, 100%);
  max-inline-size: 100%;
  block-size: 100dvh;
  max-block-size: 100dvh;
  border: 0;
  border-inline-start: 1px solid var(--faint);
  background: var(--bg);
  color: var(--ink);
  overflow-y: auto;
  overscroll-behavior: contain;
  --drawer-from: 100%;
}

.drawer:dir(rtl) {
  --drawer-from: -100%;
}

.drawer::backdrop {
  background: #000000a6;
  backdrop-filter: blur(6px);
}

@media (prefers-reduced-motion: no-preference) {
  .drawer[open] {
    animation: drawer-in 280ms cubic-bezier(0.2, 0.7, 0.2, 1);
  }

  .drawer[open]::backdrop {
    animation: backdrop-in 280ms ease-out;
  }
}

@keyframes drawer-in {
  from {
    transform: translateX(var(--drawer-from));
  }
}

@keyframes backdrop-in {
  from {
    background: transparent;
    backdrop-filter: blur(0);
  }
}

.drawer-panel {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: var(--space-6);
  min-block-size: 100%;
  padding: var(--space-5);
}

.drawer-panel > * {
  min-width: 0;
}

.drawer-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
}

.drawer-close {
  padding: var(--space-2) var(--space-4);
  border: 1px solid var(--dim-numeral);
  background: transparent;
  font-family: var(--font-mono);
  font-size: var(--fs-label-sm);
  font-weight: 500;
  line-height: var(--lh-label);
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--ink);
  cursor: pointer;
}

.drawer-close:hover {
  border-color: var(--lime);
  color: var(--lime);
}

.drawer-head {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.drawer-id {
  font-family: var(--font-display);
  font-size: var(--fs-h3);
  font-weight: 800;
  font-stretch: 125%;
  line-height: var(--lh-heading);
}

.drawer-meta {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1) var(--space-4);
  font-family: var(--font-mono);
  font-size: 13px;
  line-height: var(--lh-label);
  color: var(--muted-label);
}

.drawer-channel {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
}

.drawer-product-name {
  display: flex;
  align-items: center;
  gap: var(--space-3);
}

.drawer-returned {
  color: #ff8f80;
}

/* Loss red #ff8f80 is about 8.9:1 on --bg, the same tone as the table. */
.drawer-loss {
  color: #ff8f80;
}

.drawer-gain {
  color: var(--lime);
}

.drawer-profit {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.drawer-verdict {
  font-weight: 700;
}

.drawer-amount {
  font-family: var(--font-display);
  font-size: clamp(32px, 11cqi, 52px);
  font-weight: 800;
  font-stretch: 112%;
  line-height: var(--lh-display);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.drawer-why {
  font-size: 16px;
  line-height: var(--lh-body);
}

.drawer-why .label {
  margin-inline-end: var(--space-2);
}

.drawer-section {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.drawer-subhead {
  padding-block-end: var(--space-2);
  border-block-end: 1px solid var(--faint);
}

.drawer-lines {
  inline-size: 100%;
  border-collapse: collapse;
  font-family: var(--font-mono);
  font-size: 13px;
  line-height: var(--lh-label);
  font-variant-numeric: tabular-nums;
}

.drawer-lines th,
.drawer-lines td {
  padding-block: var(--space-2);
  text-align: start;
  vertical-align: top;
  font-weight: 400;
}

.drawer-lines thead th {
  font-size: 12px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--muted-label);
}

.drawer-lines tbody tr + tr > *,
.drawer-lines tfoot tr:first-child > * {
  border-block-start: 1px solid var(--faint);
}

.drawer-lines tfoot th {
  color: var(--muted-label);
}

.drawer-lines .drawer-num {
  padding-inline-start: var(--space-3);
  text-align: end;
  white-space: nowrap;
}

.drawer-product {
  overflow-wrap: anywhere;
}

/* The first product's photo, full bleed across the top of the panel */
.drawer-hero {
  display: block;
  flex: none;
  block-size: 120px;
  margin: calc(-1 * var(--space-5)) calc(-1 * var(--space-5)) 0;
}

.drawer-hero :deep(.thumb) {
  border-radius: 0;
}

/* Where the revenue went: one row per step, each bar a share of revenue */
.drawer-flow {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: 0;
  list-style: none;
  font-family: var(--font-mono);
  font-size: 14px;
  line-height: var(--lh-label);
}

.drawer-flow-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 6px var(--space-4);
}

.drawer-flow-row > * {
  min-width: 0;
}

.drawer-flow-name {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--muted-label);
}

.drawer-flow-value {
  text-align: end;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.drawer-flow-track {
  grid-column: 1 / -1;
  display: block;
  block-size: 10px;
  background: var(--faint);
}

.drawer-flow-bar {
  display: block;
  block-size: 100%;
  min-inline-size: 4px;
}

.flow-revenue {
  inline-size: 100%;
  background: var(--ink);
}

.flow-cost {
  background: var(--muted-label);
}

.drawer-flow-total {
  padding-block-start: var(--space-3);
  border-block-start: 1px solid var(--faint);
  font-weight: 700;
}

.drawer-flow-total .drawer-flow-name {
  color: inherit;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.drawer-flow-total .drawer-flow-track {
  block-size: 14px;
}

.drawer-gain .flow-total {
  background: var(--lime);
}

.drawer-loss .flow-total {
  background: #ff8f80;
}

/* Bars grow from inline-start one after another as the drawer opens */
@media (prefers-reduced-motion: no-preference) {
  .drawer[open] .drawer-flow-bar {
    transform-origin: 0 50%;
    animation: flow-grow 520ms cubic-bezier(0.2, 0.7, 0.2, 1) backwards;
    animation-delay: calc(var(--row, 0) * 60ms);
  }

  .drawer:dir(rtl)[open] .drawer-flow-bar {
    transform-origin: 100% 50%;
  }
}

.drawer-flow-row:nth-child(2) { --row: 1; }
.drawer-flow-row:nth-child(3) { --row: 2; }
.drawer-flow-row:nth-child(4) { --row: 3; }
.drawer-flow-row:nth-child(5) { --row: 4; }
.drawer-flow-row:nth-child(6) { --row: 5; }
.drawer-flow-row:nth-child(7) { --row: 6; }

@keyframes flow-grow {
  from {
    transform: scaleX(0);
  }
}

.drawer-missing {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.drawer-missing-text {
  font-size: 16px;
  line-height: var(--lh-body);
  color: var(--muted-label);
}
</style>
