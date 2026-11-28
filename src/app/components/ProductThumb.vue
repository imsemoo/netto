<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { PRODUCT_BY_ID } from '../../data/catalog'

/**
 * Without `size` the thumb fills its parent, which sets the box. `eager` is for
 * thumbs that are on screen the moment they mount, such as inside the open drawer.
 */
const props = defineProps<{ productId: string; size?: number; eager?: boolean }>()

const failed = ref(false)
watch(
  () => props.productId,
  () => (failed.value = false),
)

const src = computed(() => `${import.meta.env.BASE_URL}products/${props.productId}.webp`)
const imageSize = computed(() => props.size ?? 480)

/** "Wide-leg trousers" reads WL, "Wool socks 3 pack" reads WS. */
const initials = computed(() => {
  const name = PRODUCT_BY_ID[props.productId]?.name ?? props.productId
  const words = name.split(/[\s-]+/).filter((w) => /^[a-z]/i.test(w))
  return words
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')
})

/** The same id always lands on the same dim hue pair. */
const placeholder = computed(() => {
  let hash = 0
  for (const ch of props.productId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  const hue = hash % 360
  return `linear-gradient(135deg, hsl(${hue} 24% 22%), hsl(${(hue + 48) % 360} 20% 12%))`
})

const boxStyle = computed(() =>
  props.size
    ? { inlineSize: `${props.size}px`, blockSize: `${props.size}px`, fontSize: `${Math.round(props.size * 0.38)}px`, background: placeholder.value }
    : { background: placeholder.value },
)
</script>

<template>
  <span class="thumb" :class="{ 'thumb-fill': !size }" :style="boxStyle" aria-hidden="true">
    <span class="thumb-initials">{{ initials }}</span>
    <img
      v-if="!failed"
      class="thumb-image"
      :src="src"
      alt=""
      :width="imageSize"
      :height="imageSize"
      :loading="eager ? 'eager' : 'lazy'"
      decoding="async"
      @error="failed = true"
    />
  </span>
</template>

<style scoped>
.thumb {
  position: relative;
  display: inline-grid;
  place-items: center;
  flex: none;
  overflow: hidden;
  border-radius: var(--radius-2);
  font-family: var(--font-mono);
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0.02em;
  color: var(--ink);
}

.thumb-fill {
  display: grid;
  inline-size: 100%;
  block-size: 100%;
  font-size: 32px;
}

.thumb-image {
  position: absolute;
  inset: 0;
  inline-size: 100%;
  block-size: 100%;
  object-fit: cover;
}
</style>
