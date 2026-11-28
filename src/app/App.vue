<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import type { RangeKey } from '../data/generate'
import Icon from './components/Icon.vue'
import { useEdgeLight, useIndicator } from './motion'
import { RANGES, setRange, setState, store, type ViewState } from './store'

const route = useRoute()
const landingHref = import.meta.env.BASE_URL

const NAV = [
  { path: '/', label: 'Overview', icon: 'layout-dashboard' },
  { path: '/orders', label: 'Orders', icon: 'receipt' },
  { path: '/channels', label: 'Channels', icon: 'radio-tower' },
  { path: '/products', label: 'Products', icon: 'package' },
]

const RANGE_LABELS: Record<RangeKey, string> = { '7d': '7 DAYS', '30d': '30 DAYS', '90d': '90 DAYS' }

const STATE_OPTIONS: { value: ViewState; label: string }[] = [
  { value: 'ready', label: 'Ready' },
  { value: 'loading', label: 'Loading' },
  { value: 'empty', label: 'Empty' },
  { value: 'error', label: 'Error' },
]

// Only the shared params travel between screens; view filters and ?order= stay on their own screen.
const navQuery = computed(() => {
  const q: Record<string, string> = {}
  if (typeof route.query.range === 'string') q.range = route.query.range
  if (typeof route.query.state === 'string') q.state = route.query.state
  return q
})

const nav = ref<HTMLElement | null>(null)
const rangeSwitch = ref<HTMLElement | null>(null)
const navMark = useIndicator(nav, '[aria-current="page"]', () => route.name)
const rangeThumb = useIndicator(rangeSwitch, '[aria-pressed="true"]', () => store.range)
useEdgeLight()

const boxStyle = (box: { x: number; y: number; w: number; h: number }) => ({
  '--box-x': `${box.x}px`,
  '--box-y': `${box.y}px`,
  '--box-w': `${box.w}px`,
  '--box-h': `${box.h}px`,
})

function onStateChange(event: Event): void {
  setState((event.target as HTMLSelectElement).value as ViewState)
}
</script>

<template>
  <div class="shell">
    <header class="sidebar">
      <a class="wordmark" :href="landingHref">NETTO</a>
      <nav ref="nav" class="nav" :class="{ 'has-mark': navMark.ready }" aria-label="Main">
        <span
          class="nav-mark"
          :class="{ 'is-animated': navMark.animated }"
          :style="boxStyle(navMark)"
          aria-hidden="true"
        ></span>
        <RouterLink
          v-for="item in NAV"
          :key="item.path"
          class="nav-link"
          :to="{ path: item.path, query: navQuery }"
        >
          <Icon :name="item.icon" :size="16" class="nav-icon" />
          {{ item.label }}
        </RouterLink>
      </nav>
    </header>

    <div class="workspace">
      <div class="topbar">
        <div
          ref="rangeSwitch"
          class="range-switch"
          :class="{ 'has-thumb': rangeThumb.ready }"
          role="group"
          aria-label="Date range"
        >
          <span
            class="range-thumb"
            :class="{ 'is-animated': rangeThumb.animated }"
            :style="boxStyle(rangeThumb)"
            aria-hidden="true"
          ></span>
          <button
            v-for="range in RANGES"
            :key="range"
            type="button"
            class="range-button"
            :aria-pressed="store.range === range"
            @click="setRange(range)"
          >
            {{ RANGE_LABELS[range] }}
          </button>
        </div>
        <label class="demo-state">
          <span class="label">Demo state</span>
          <select class="demo-state-select" :value="store.state" @change="onStateChange">
            <option v-for="option in STATE_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </label>
        <p class="concept-badge">CONCEPT WITH SAMPLE DATA</p>
      </div>

      <main class="content">
        <RouterView />
      </main>
    </div>
  </div>
</template>
