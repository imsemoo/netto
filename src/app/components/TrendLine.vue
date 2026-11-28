<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { compact, money } from '../../data/format'
import type { DayRow } from '../../data/metrics'

const props = defineProps<{ days: DayRow[] }>()

const HEIGHT = 220
const PAD = { top: 12, bottom: 30, start: 44, end: 8 }

const dayLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const formatDay = (date: string) => dayLabel.format(new Date(`${date}T00:00:00Z`))

const id = useId()
const titleId = `${id}-title`
const descId = `${id}-desc`

const box = ref<HTMLElement | null>(null)
const keptPath = ref<SVGPathElement | null>(null)
const width = ref(480)
let observer: ResizeObserver | undefined

/** Rounds up to 1, 2 or 5 times a power of ten so the gridlines land on clean values. */
function niceCeil(cents: number): number {
  if (cents <= 0) return 100
  const power = 10 ** Math.floor(Math.log10(cents))
  const step = [1, 2, 5, 10].find((m) => m * power >= cents) ?? 10
  return step * power
}

const chart = computed(() => {
  const rows = props.days
  const hi = niceCeil(Math.max(...rows.map((d) => Math.max(d.revenue, d.kept))))
  const lo = Math.min(0, ...rows.map((d) => d.kept))
  const plotW = width.value - PAD.start - PAD.end
  const plotH = HEIGHT - PAD.top - PAD.bottom
  const x = (i: number) => PAD.start + (rows.length > 1 ? (i / (rows.length - 1)) * plotW : plotW / 2)
  const y = (cents: number) => PAD.top + ((hi - cents) / (hi - lo)) * plotH
  const points = (pick: (d: DayRow) => number) =>
    rows.map((d, i) => `${x(i).toFixed(1)},${y(pick(d)).toFixed(1)}`).join(' L')

  const base = y(0).toFixed(1)
  const revenueArea = `M${x(0).toFixed(1)},${base} L${points((d) => d.revenue)} L${x(rows.length - 1).toFixed(1)},${base} Z`
  const keptLine = `M${points((d) => d.kept)}`

  const gridlines = [0, hi / 2, hi].map((cents) => ({ cents, y: y(cents), label: cents === 0 ? '0' : compact(cents) }))
  const middle = Math.floor((rows.length - 1) / 2)
  const ticks = [
    { x: x(0), anchor: 'start', label: formatDay(rows[0].date) },
    { x: x(middle), anchor: 'middle', label: formatDay(rows[middle].date) },
    { x: x(rows.length - 1), anchor: 'end', label: formatDay(rows[rows.length - 1].date) },
  ]
  return { revenueArea, keptLine, gridlines, ticks }
})

const description = computed(() => {
  const rows = props.days
  const revenue = rows.reduce((s, d) => s + d.revenue, 0)
  const kept = rows.reduce((s, d) => s + d.kept, 0)
  const best = rows.reduce((a, b) => (b.kept > a.kept ? b : a))
  return `${rows.length} days from ${formatDay(rows[0].date)} to ${formatDay(rows[rows.length - 1].date)}. Revenue ${money(revenue, { cents: false })}, kept ${money(kept, { cents: false })}. Best day ${formatDay(best.date)} kept ${money(best.kept)}.`
})

function drawLine(): void {
  if (!keptPath.value || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  keptPath.value.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
    duration: 900,
    easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)',
    fill: 'backwards',
  })
}

onMounted(async () => {
  if (box.value) {
    width.value = box.value.clientWidth || width.value
    observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) width.value = Math.round(entry.contentRect.width)
    })
    observer.observe(box.value)
  }
  await nextTick()
  drawLine()
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <figure ref="box" class="trend">
    <svg :viewBox="`0 0 ${width} ${HEIGHT}`" :height="HEIGHT" role="img" :aria-labelledby="`${titleId} ${descId}`">
      <title :id="titleId">Daily kept over daily revenue</title>
      <desc :id="descId">{{ description }}</desc>
      <g v-for="line in chart.gridlines" :key="line.cents">
        <line class="gridline" :class="{ 'gridline-zero': line.cents === 0 }" :x1="PAD.start" :x2="width - PAD.end" :y1="line.y" :y2="line.y" />
        <text class="axis-label" :x="PAD.start - 8" :y="line.y" text-anchor="end" dominant-baseline="middle">{{ line.label }}</text>
      </g>
      <path class="revenue-area" :d="chart.revenueArea" />
      <path ref="keptPath" class="kept-line" :d="chart.keptLine" pathLength="1" />
      <text
        v-for="tick in chart.ticks"
        :key="tick.anchor"
        class="axis-label"
        :x="tick.x"
        :y="HEIGHT - 8"
        :text-anchor="tick.anchor"
      >
        {{ tick.label }}
      </text>
    </svg>
    <figcaption class="legend" aria-hidden="true">
      <span class="legend-item legend-kept">Kept</span>
      <span class="legend-item legend-revenue">Revenue</span>
    </figcaption>
    <table class="visually-hidden">
      <caption>Daily revenue and kept</caption>
      <thead>
        <tr>
          <th scope="col">Day</th>
          <th scope="col">Revenue</th>
          <th scope="col">Kept</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in days" :key="row.date">
          <th scope="row">{{ formatDay(row.date) }}</th>
          <td>{{ money(row.revenue) }}</td>
          <td>{{ money(row.kept) }}</td>
        </tr>
      </tbody>
    </table>
  </figure>
</template>

<style scoped>
.trend {
  position: relative;
  min-width: 0;
  margin: 0;
}

svg {
  inline-size: 100%;
  direction: ltr;
  overflow: visible;
}

.gridline {
  stroke: #232622;
  stroke-width: 1;
}

.gridline-zero {
  stroke: #3a3e38;
}

.axis-label {
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  fill: var(--muted-label);
  font-variant-numeric: tabular-nums;
}

.revenue-area {
  fill: #eef0ea1a;
  stroke: #5d6259;
  stroke-width: 1;
}

.kept-line {
  fill: none;
  stroke: var(--lime);
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-dasharray: 1;
}

.legend {
  display: flex;
  gap: var(--space-5);
  margin-block-start: var(--space-3);
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  font-family: var(--font-mono);
  font-size: var(--fs-label-sm);
  line-height: var(--lh-label);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--muted-label);
}

.legend-item::before {
  content: '';
  inline-size: 14px;
  block-size: 2px;
  background: var(--lime);
}

.legend-revenue::before {
  block-size: 8px;
  background: #eef0ea1a;
  outline: 1px solid #5d6259;
}
</style>
