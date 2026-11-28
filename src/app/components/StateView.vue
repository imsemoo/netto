<script setup lang="ts">
import { resetRange, retry, store } from '../store'
</script>

<template>
  <div v-if="store.state === 'loading'" class="state state-loading" role="status">
    <span class="visually-hidden">Loading orders</span>
    <div class="skeleton-row grid" aria-hidden="true">
      <span class="skeleton skeleton-kpi"></span>
      <span class="skeleton skeleton-kpi"></span>
      <span class="skeleton skeleton-kpi"></span>
    </div>
    <span class="skeleton skeleton-chart" aria-hidden="true"></span>
    <span class="skeleton skeleton-line" aria-hidden="true"></span>
    <span class="skeleton skeleton-line skeleton-line-short" aria-hidden="true"></span>
  </div>

  <div v-else-if="store.state === 'empty'" class="state state-message" role="status">
    <p class="state-title">No orders in this range</p>
    <button type="button" class="state-action" @click="resetRange">Reset range</button>
  </div>

  <div v-else-if="store.state === 'error'" class="state state-message" role="alert">
    <p class="state-title">Could not load orders</p>
    <button type="button" class="state-action" @click="retry">Retry</button>
  </div>
</template>
