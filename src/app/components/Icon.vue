<script lang="ts">
interface IconSource {
  attrs: Record<string, string>
  body: string
}

const RAW = import.meta.glob<string>('../../assets/icons/*.svg', { query: '?raw', import: 'default', eager: true })

// Root attributes that shape the drawing; size, class and role come from the props.
const KEPT_ATTRS = new Set(['viewBox', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'])

function parse(svg: string): IconSource {
  const [, rootAttrs = '', inner = ''] = svg.match(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/) ?? []
  const attrs: Record<string, string> = {}
  for (const [, key, value] of rootAttrs.matchAll(/([\w:-]+)="([^"]*)"/g)) {
    if (KEPT_ATTRS.has(key)) attrs[key] = value
  }
  // Simple Icons leave fill unset, which would paint them black.
  attrs.fill ??= 'currentColor'
  return { attrs, body: inner.replace(/<title>[\s\S]*?<\/title>/g, '').trim() }
}

const ICONS = new Map(
  Object.entries(RAW).map(([path, svg]) => [path.slice(path.lastIndexOf('/') + 1, -'.svg'.length), parse(svg)]),
)
</script>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { drawIn } from '../motion'

const props = withDefaults(defineProps<{ name: string; size?: number; title?: string; draw?: boolean }>(), {
  size: 16,
  title: undefined,
  draw: false,
})

const root = ref<SVGSVGElement | null>(null)
const icon = computed(() => ICONS.get(props.name))

if (import.meta.env.DEV && !ICONS.has(props.name)) console.warn(`Icon: no ${props.name}.svg in src/assets/icons`)

onMounted(() => {
  if (props.draw && root.value) drawIn(root.value)
})
</script>

<template>
  <svg
    v-if="icon"
    ref="root"
    class="icon"
    xmlns="http://www.w3.org/2000/svg"
    v-bind="icon.attrs"
    :width="size"
    :height="size"
    :role="title ? 'img' : undefined"
    :aria-label="title"
    :aria-hidden="title ? undefined : 'true'"
    focusable="false"
    v-html="icon.body"
  ></svg>
</template>

<style scoped>
.icon {
  flex: none;
  direction: ltr;
  vertical-align: middle;
}
</style>
