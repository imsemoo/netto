<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import type { RangeKey } from '../data/generate'
import { RANGES, setRange, setState, store, type ViewState } from './store'

const route = useRoute()
const landingHref = import.meta.env.BASE_URL

const NAV = [
  { path: '/', label: 'Overview' },
  { path: '/orders', label: 'Orders' },
  { path: '/channels', label: 'Channels' },
  { path: '/products', label: 'Products' },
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

function onStateChange(event: Event): void {
  setState((event.target as HTMLSelectElement).value as ViewState)
}
</script>

<template>
  <div class="shell">
    <header class="sidebar">
      <a class="wordmark" :href="landingHref">NETTO</a>
      <nav class="nav" aria-label="Main">
        <RouterLink
          v-for="item in NAV"
          :key="item.path"
          class="nav-link"
          :to="{ path: item.path, query: navQuery }"
        >
          {{ item.label }}
        </RouterLink>
      </nav>
    </header>

    <div class="workspace">
      <div class="topbar">
        <div class="range-switch" role="group" aria-label="Date range">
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
