<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { compact, money } from '../../data/format'
import type { WaterfallStep } from '../../data/metrics'

const props = withDefaults(defineProps<{ steps: WaterfallStep[]; size?: 'full' | 'mini' }>(), { size: 'full' })

const SHORT_LABELS: Record<WaterfallStep['key'], string> = {
  revenue: 'Rev',
  cost: 'COGS',
  ads: 'Ads',
  ship: 'Ship',
  fees: 'Fees',
  returns: 'Ret',
  kept: 'Kept',
}

// Costs drain from light to dark grey as the money leaves.
const COST_TONES = ['#7a7f75', '#6b7067', '#5d6259', '#51564e', '#474b44']

const MINI = { width: 240, height: 72 }
const FULL_HEIGHT = 300
const PAD_TOP = 30
const PAD_BOTTOM = 40

const id = useId()
const titleId = `${id}-title`
const descId = `${id}-desc`

const box = ref<HTMLElement | null>(null)
const svg = ref<SVGSVGElement | null>(null)
const measured = ref(720)
let observer: ResizeObserver | undefined

const isFull = computed(() => props.size === 'full')
const width = computed(() => (isFull.value ? measured.value : MINI.width))
const height = computed(() => (isFull.value ? FULL_HEIGHT : MINI.height))
const colWidth = computed(() => width.value / props.steps.length)
const shortLabels = computed(() => colWidth.value < 110)
const compactValues = computed(() => colWidth.value < 80)

const bars = computed(() => {
  let running = 0
  const spans = props.steps.map((step) => {
    const isTotal = step.key === 'revenue' || step.key === 'kept'
    const from = isTotal ? 0 : running
    const to = isTotal ? step.cents : running + step.cents
    if (step.key === 'revenue') running = step.cents
    else if (!isTotal) running = to
    return { step, from, to }
  })
  const ends = spans.flatMap((s) => [s.from, s.to])
  const lo = Math.min(0, ...ends)
  const hi = Math.max(1, ...ends)
  const top = isFull.value ? PAD_TOP : 2
  const plot = height.value - top - (isFull.value ? PAD_BOTTOM : 2)
  const y = (cents: number) => top + ((hi - cents) / (hi - lo)) * plot
  const barWidth = Math.min(72, colWidth.value * 0.62)

  let costIndex = 0
  return spans.map(({ step, from, to }, i) => {
    const yTop = y(Math.max(from, to))
    const yBottom = y(Math.min(from, to))
    const isCost = step.key !== 'revenue' && step.key !== 'kept'
    const fill = step.key === 'revenue' ? 'var(--ink)' : step.key === 'kept' ? 'var(--lime)' : COST_TONES[costIndex++ % COST_TONES.length]
    // Costs fall from the running total, totals rise from zero.
    const growsDown = isCost || to < 0
    return {
      key: step.key,
      label: shortLabels.value ? SHORT_LABELS[step.key] : step.label,
      value: compactValues.value ? compact(step.cents) : money(step.cents, { cents: false }),
      centre: colWidth.value * (i + 0.5),
      x: colWidth.value * (i + 0.5) - barWidth / 2,
      yTop,
      height: Math.max(1, yBottom - yTop),
      endY: y(to),
      fill,
      origin: growsDown ? 'top' : 'bottom',
      barWidth,
    }
  })
})

const connectors = computed(() =>
  bars.value.slice(0, -1).map((bar, i) => ({
    x1: bar.x + bar.barWidth,
    x2: bars.value[i + 1].x,
    y: bar.endY,
  })),
)

const description = computed(() =>
  props.steps.map((s) => `${s.label} ${money(s.cents, { cents: false })}`).join(', '),
)

function animateBars(): void {
  if (!svg.value || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  svg.value.querySelectorAll<SVGRectElement>('.bar').forEach((rect, i) => {
    rect.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], {
      duration: 560,
      delay: i * 70,
      easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
      fill: 'backwards',
    })
  })
}

onMounted(async () => {
  if (isFull.value && box.value) {
    measured.value = box.value.clientWidth || measured.value
    observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) measured.value = Math.round(entry.contentRect.width)
    })
    observer.observe(box.value)
  }
  await nextTick()
  animateBars()
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <figure ref="box" class="waterfall" :class="`waterfall-${size}`">
    <svg
      ref="svg"
      :viewBox="`0 0 ${width} ${height}`"
      :height="isFull ? height : undefined"
      role="img"
      :aria-labelledby="`${titleId} ${descId}`"
    >
      <title :id="titleId">Where the revenue went</title>
      <desc :id="descId">{{ description }}</desc>
      <line
        v-for="(line, i) in connectors"
        :key="`c${i}`"
        class="connector"
        :x1="line.x1"
        :x2="line.x2"
        :y1="line.y"
        :y2="line.y"
      />
      <rect
        v-for="bar in bars"
        :key="bar.key"
        class="bar"
        :x="bar.x"
        :y="bar.yTop"
        :width="bar.barWidth"
        :height="bar.height"
        :fill="bar.fill"
        :style="{ transformOrigin: bar.origin }"
      />
      <template v-if="isFull">
        <text
          v-for="bar in bars"
          :key="`v${bar.key}`"
          class="value"
          :class="{ 'value-kept': bar.key === 'kept' }"
          :x="bar.centre"
          :y="bar.yTop - 10"
        >
          {{ bar.value }}
        </text>
        <text
          v-for="bar in bars"
          :key="`l${bar.key}`"
          class="category"
          :x="bar.centre"
          :y="height - 14"
        >
          {{ bar.label }}
        </text>
      </template>
    </svg>
    <table class="visually-hidden">
      <caption>Where the revenue went</caption>
      <thead>
        <tr>
          <th scope="col">Step</th>
          <th scope="col">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="step in steps" :key="step.key">
          <th scope="row">{{ step.label }}</th>
          <td>{{ money(step.cents, { cents: false }) }}</td>
        </tr>
      </tbody>
    </table>
  </figure>
</template>

<style scoped>
.waterfall {
  position: relative;
  min-width: 0;
  margin: 0;
}

svg {
  inline-size: 100%;
  direction: ltr;
  overflow: visible;
}

.waterfall-mini svg {
  block-size: auto;
}

.bar {
  transform-box: fill-box;
}

.connector {
  stroke: #3a3e38;
  stroke-width: 1;
  stroke-dasharray: 3 3;
}

.value,
.category {
  font-family: var(--font-mono);
  text-anchor: middle;
}

.value {
  font-size: 12px;
  font-weight: 500;
  fill: var(--ink);
  font-variant-numeric: tabular-nums;
}

.value-kept {
  fill: var(--lime);
}

.category {
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  fill: var(--muted-label);
}

@media (min-width: 768px) {
  .value {
    font-size: 13px;
  }

  .category {
    font-size: 12px;
  }
}
</style>
