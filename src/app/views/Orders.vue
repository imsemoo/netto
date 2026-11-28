<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useRoute, useRouter, type LocationQuery } from 'vue-router'
import { CHANNELS, type ChannelId } from '../../data/catalog'
import { money, signed } from '../../data/format'
import type { Order } from '../../data/generate'
import { inRange } from '../../data/metrics'
import Icon from '../components/Icon.vue'
import OrderDrawer from '../components/OrderDrawer.vue'
import ProductThumb from '../components/ProductThumb.vue'
import StateView from '../components/StateView.vue'
import { CHANNEL_ICON } from '../icons'
import { store } from '../store'
import './orders.css'

type SortKey = 'id' | 'date' | 'channel' | 'items' | 'revenue' | 'ads' | 'shipping' | 'returns' | 'profit' | 'margin'
type SortDir = 'asc' | 'desc'
type Result = 'all' | 'losing' | 'profitable'

interface Row {
  order: Order
  date: string
  channel: string
  items: number
  margin: number
}

const PAGE_SIZE = 50
const DEFAULT_SORT: SortKey = 'date'
const DEFAULT_DIR: SortDir = 'desc'

const COLUMNS: { key: SortKey; label: string; numeric: boolean }[] = [
  { key: 'id', label: 'Order', numeric: false },
  { key: 'date', label: 'Date', numeric: false },
  { key: 'channel', label: 'Channel', numeric: false },
  { key: 'items', label: 'Items', numeric: true },
  { key: 'revenue', label: 'Revenue', numeric: true },
  { key: 'ads', label: 'Ads', numeric: true },
  { key: 'shipping', label: 'Shipping', numeric: true },
  { key: 'returns', label: 'Returns', numeric: true },
  { key: 'profit', label: 'Profit', numeric: true },
  { key: 'margin', label: 'Margin', numeric: true },
]

const RESULTS: { value: Result; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'losing', label: 'Losing' },
  { value: 'profitable', label: 'Profitable' },
]

const CHANNEL_NAMES = new Map(CHANNELS.map((c) => [c.id, c.name]))
const SORT_KEYS = COLUMNS.map((c) => c.key)
const RANGE_LABELS = { '7d': 'last 7 days', '30d': 'last 30 days', '90d': 'last 90 days' } as const

const dayFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const percent = new Intl.NumberFormat('en-US', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 })

const route = useRoute()
const router = useRouter()

const one = (v: LocationQuery[string]) => (Array.isArray(v) ? v[0] : v) ?? undefined
const isChannel = (v: unknown): v is ChannelId => CHANNEL_NAMES.has(v as ChannelId)
const isResult = (v: unknown): v is Result => v === 'losing' || v === 'profitable'
const isSortKey = (v: unknown): v is SortKey => SORT_KEYS.includes(v as SortKey)
const isDir = (v: unknown): v is SortDir => v === 'asc' || v === 'desc'

const initial = route.query
const filters = reactive({
  channel: (isChannel(one(initial.channel)) ? one(initial.channel) : 'all') as ChannelId | 'all',
  result: (isResult(one(initial.result)) ? one(initial.result) : 'all') as Result,
  search: one(initial.q) ?? '',
})
const sort = reactive({
  key: (isSortKey(one(initial.sort)) ? one(initial.sort) : DEFAULT_SORT) as SortKey,
  dir: (isDir(one(initial.dir)) ? one(initial.dir) : DEFAULT_DIR) as SortDir,
})
const page = ref(1)

/** Writes filters and sort into the query, dropping defaults and keeping every other param. */
function writeQuery(): void {
  const query: LocationQuery = { ...router.currentRoute.value.query }
  delete query.channel
  delete query.result
  delete query.q
  delete query.sort
  delete query.dir
  if (filters.channel !== 'all') query.channel = filters.channel
  if (filters.result !== 'all') query.result = filters.result
  const search = filters.search.trim()
  if (search) query.q = search
  if (sort.key !== DEFAULT_SORT || sort.dir !== DEFAULT_DIR) {
    query.sort = sort.key
    query.dir = sort.dir
  }
  router.replace({ query })
}

watch(filters, () => {
  page.value = 1
  writeQuery()
})
watch(sort, writeQuery)
watch(() => store.range, () => (page.value = 1))

const rows = computed<Row[]>(() =>
  inRange(store.range).map((order) => ({
    order,
    date: dayFormat.format(new Date(`${order.placedAt}Z`)),
    channel: CHANNEL_NAMES.get(order.channel) ?? order.channel,
    items: order.lines.reduce((sum, line) => sum + line.qty, 0),
    margin: order.revenueCents === 0 ? 0 : order.profitCents / order.revenueCents,
  })),
)

/** "nt 10421", "NT-10421" and "10421" all match NT-10421. */
const compactId = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '')

const filtered = computed(() => {
  const needle = compactId(filters.search)
  return rows.value.filter(({ order }) => {
    if (filters.channel !== 'all' && order.channel !== filters.channel) return false
    if (filters.result === 'losing' && order.profitCents >= 0) return false
    if (filters.result === 'profitable' && order.profitCents < 0) return false
    return !needle || compactId(order.id).includes(needle)
  })
})

const sortValue: Record<SortKey, (row: Row) => number | string> = {
  id: (r) => r.order.id,
  date: (r) => r.order.placedAt,
  channel: (r) => r.channel,
  items: (r) => r.items,
  revenue: (r) => r.order.revenueCents,
  ads: (r) => r.order.adCostCents,
  shipping: (r) => r.order.shippingCents,
  returns: (r) => r.order.returnCostCents,
  profit: (r) => r.order.profitCents,
  margin: (r) => r.margin,
}

const sorted = computed(() => {
  const value = sortValue[sort.key]
  const sign = sort.dir === 'asc' ? 1 : -1
  return [...filtered.value].sort((a, b) => {
    const x = value(a)
    const y = value(b)
    if (x !== y) return (x < y ? -1 : 1) * sign
    return (a.order.id < b.order.id ? -1 : 1) * sign
  })
})

const pageCount = computed(() => Math.max(1, Math.ceil(sorted.value.length / PAGE_SIZE)))
const currentPage = computed(() => Math.min(page.value, pageCount.value))
const pageRows = computed(() => sorted.value.slice((currentPage.value - 1) * PAGE_SIZE, currentPage.value * PAGE_SIZE))

const summary = computed(() => ({
  count: filtered.value.length,
  losing: filtered.value.filter((r) => r.order.profitCents < 0).length,
  profit: filtered.value.reduce((sum, r) => sum + r.order.profitCents, 0),
}))

const sortLabel = computed(() => {
  const column = COLUMNS.find((c) => c.key === sort.key)!
  return `${column.label} ${sort.dir === 'asc' ? 'ascending' : 'descending'}`
})

function toggleSort(key: SortKey, numeric: boolean): void {
  if (sort.key === key) {
    sort.dir = sort.dir === 'asc' ? 'desc' : 'asc'
    return
  }
  sort.key = key
  sort.dir = numeric || key === 'date' ? 'desc' : 'asc'
}

function ariaSort(key: SortKey): 'ascending' | 'descending' | 'none' {
  if (sort.key !== key) return 'none'
  return sort.dir === 'asc' ? 'ascending' : 'descending'
}

/** aria-disabled keeps focus on the button at either end instead of dropping it to the body. */
function goToPage(next: number): void {
  page.value = Math.min(Math.max(1, next), pageCount.value)
}

function clearFilters(): void {
  filters.channel = 'all'
  filters.result = 'all'
  filters.search = ''
}

const openOrderId = computed(() => one(route.query.order) || null)
const title = ref<HTMLElement | null>(null)
// The row that opened the drawer; null after a direct load, so focus goes to the title instead.
let openedFrom: string | null = null

function openOrder(id: string): void {
  openedFrom = id
  router.replace({ query: { ...router.currentRoute.value.query, order: id } })
}

async function closeOrder(): Promise<void> {
  const query: LocationQuery = { ...router.currentRoute.value.query }
  if (!('order' in query)) return
  delete query.order
  const from = openedFrom
  openedFrom = null
  await router.replace({ query })
  await nextTick()
  const row = from ? scroller.value?.querySelector<HTMLElement>(`[data-order-id="${CSS.escape(from)}"]`) : null
  ;(row ?? title.value)?.focus()
}

const tone = (cents: number) => (cents < 0 ? 'orders-loss' : cents > 0 ? 'orders-gain' : '')

// The scroll hint shows only while the table is wider than its container.
const scroller = ref<HTMLElement | null>(null)
const overflowing = ref(false)
let resizeObserver: ResizeObserver | undefined

function measure(): void {
  const el = scroller.value
  overflowing.value = !!el && el.scrollWidth > el.clientWidth + 1
}

watch(scroller, (el) => {
  resizeObserver?.disconnect()
  if (!el) return
  resizeObserver = new ResizeObserver(measure)
  resizeObserver.observe(el)
  if (el.firstElementChild) resizeObserver.observe(el.firstElementChild)
  measure()
})
onBeforeUnmount(() => resizeObserver?.disconnect())
</script>

<template>
  <section class="view" aria-labelledby="view-title">
    <h1 id="view-title" ref="title" class="view-title" tabindex="-1">Orders</h1>

    <template v-if="store.state === 'ready'">
      <div class="orders-filters">
        <label class="orders-field">
          <span class="label">Channel</span>
          <select v-model="filters.channel" class="orders-select">
            <option value="all">All channels</option>
            <option v-for="channel in CHANNELS" :key="channel.id" :value="channel.id">{{ channel.name }}</option>
          </select>
        </label>

        <div class="orders-field">
          <span id="orders-result-label" class="label">Result</span>
          <div class="orders-segments" role="group" aria-labelledby="orders-result-label">
            <button
              v-for="option in RESULTS"
              :key="option.value"
              type="button"
              class="orders-segment"
              :aria-pressed="filters.result === option.value"
              @click="filters.result = option.value"
            >
              {{ option.label }}
            </button>
          </div>
        </div>

        <label class="orders-field orders-search">
          <span class="label">Search order id</span>
          <input
            v-model="filters.search"
            class="orders-input"
            type="search"
            inputmode="text"
            autocomplete="off"
            spellcheck="false"
            placeholder="10421"
          />
        </label>
      </div>

      <p class="orders-summary" aria-live="polite">
        <span><strong>{{ summary.count.toLocaleString('en-US') }}</strong> orders</span>
        <span><strong class="orders-loss">{{ summary.losing.toLocaleString('en-US') }}</strong> lost money</span>
        <span><strong :class="tone(summary.profit)">{{ signed(summary.profit) }}</strong> profit</span>
      </p>

      <div v-if="summary.count === 0" class="state state-message orders-empty" role="status">
        <Icon name="inbox" :size="64" class="state-icon" draw />
        <p class="state-title">No orders match these filters</p>
        <button type="button" class="state-action" @click="clearFilters">Clear filters</button>
      </div>

      <div v-else class="orders-table-block">
        <p v-if="overflowing" class="orders-scroll-hint label" aria-hidden="true">Scroll sideways for every column</p>
        <div
          ref="scroller"
          class="orders-scroller"
          role="region"
          aria-labelledby="orders-caption"
          tabindex="0"
        >
          <table class="orders-table">
            <caption id="orders-caption" class="orders-caption">
              Orders in the {{ RANGE_LABELS[store.range] }} sorted by {{ sortLabel }}
            </caption>
            <thead>
              <tr>
                <th
                  v-for="column in COLUMNS"
                  :key="column.key"
                  scope="col"
                  :class="{ 'orders-num': column.numeric, 'orders-sticky': column.key === 'id' }"
                  :aria-sort="ariaSort(column.key)"
                >
                  <button type="button" class="orders-sort" @click="toggleSort(column.key, column.numeric)">
                    {{ column.label }}
                    <span class="orders-sort-mark" aria-hidden="true">{{
                      sort.key === column.key ? (sort.dir === 'asc' ? '↑' : '↓') : ''
                    }}</span>
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in pageRows" :key="row.order.id">
                <th scope="row" class="orders-sticky">
                  <button
                    type="button"
                    class="orders-open"
                    :data-order-id="row.order.id"
                    @click="openOrder(row.order.id)"
                  >
                    {{ row.order.id }}
                  </button>
                </th>
                <td>{{ row.date }}</td>
                <td>
                  <span class="orders-channel">
                    <Icon :name="CHANNEL_ICON[row.order.channel]" :size="14" class="channel-logo" />{{ row.channel }}
                  </span>
                </td>
                <td class="orders-num">
                  <span class="orders-items">
                    <ProductThumb v-if="row.order.lines[0]" :product-id="row.order.lines[0].productId" :size="24" />{{
                      row.items
                    }}
                  </span>
                </td>
                <td class="orders-num">{{ money(row.order.revenueCents, { cents: true }) }}</td>
                <td class="orders-num">{{ money(row.order.adCostCents, { cents: true }) }}</td>
                <td class="orders-num">{{ money(row.order.shippingCents, { cents: true }) }}</td>
                <td class="orders-num">{{ money(row.order.returnCostCents, { cents: true }) }}</td>
                <td class="orders-num orders-profit" :class="tone(row.order.profitCents)">
                  {{ signed(row.order.profitCents, { cents: true }) }}
                </td>
                <td class="orders-num" :class="tone(row.order.profitCents)">{{ percent.format(row.margin) }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <nav class="orders-pager" aria-label="Pages">
          <button
            type="button"
            class="orders-page-button"
            :aria-disabled="currentPage === 1"
            @click="goToPage(currentPage - 1)"
          >
            Previous
          </button>
          <span class="orders-page-label">Page {{ currentPage }} of {{ pageCount }}</span>
          <button
            type="button"
            class="orders-page-button"
            :aria-disabled="currentPage === pageCount"
            @click="goToPage(currentPage + 1)"
          >
            Next
          </button>
        </nav>
      </div>
    </template>

    <StateView v-else />

    <OrderDrawer v-if="openOrderId" :key="openOrderId" :order-id="openOrderId" @close="closeOrder" />
  </section>
</template>
