import { nextTick, onBeforeUnmount, onMounted, reactive, ref, watch, type Ref, type WatchSource } from 'vue'

const EASE_OUT_CUBIC = (t: number) => 1 - (1 - t) ** 3

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * A number that eases to each new target over `duration` ms. A null target is
 * held back (the view is not showing it yet) and the tween runs once it arrives.
 * The first target shows at once, so a fresh page never counts up from zero.
 */
export function useTween(target: () => number | null, duration = 600): Ref<number> {
  const first = target()
  const shown = ref(first ?? 0)
  let settled = first !== null
  let frame = 0

  watch(target, (to) => {
    if (to === null) return
    cancelAnimationFrame(frame)
    const from = shown.value
    if (!settled || from === to || prefersReducedMotion()) {
      settled = true
      shown.value = to
      return
    }
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      shown.value = from + (to - from) * EASE_OUT_CUBIC(t)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  })

  onBeforeUnmount(() => cancelAnimationFrame(frame))
  return shown
}

/**
 * Tracks the box of the active child inside `container` so one absolutely
 * placed element can slide between children. `x` is measured from the
 * inline-start edge, so it also holds in a right-to-left page.
 */
export function useIndicator(container: Ref<HTMLElement | null>, activeSelector: string, trigger: WatchSource) {
  const box = reactive({ x: 0, y: 0, w: 0, h: 0, ready: false, animated: false })
  let observer: ResizeObserver | undefined

  function measure(): void {
    const root = container.value
    const active = root?.querySelector<HTMLElement>(activeSelector)
    if (!root || !active) {
      box.ready = false
      return
    }
    const rtl = getComputedStyle(root).direction === 'rtl'
    box.x = rtl ? active.offsetLeft + active.offsetWidth - root.clientWidth : active.offsetLeft
    box.y = active.offsetTop
    box.w = active.offsetWidth
    box.h = active.offsetHeight
    if (!box.ready) {
      box.ready = true
      // The first placement lands without a slide; later moves animate.
      requestAnimationFrame(() => (box.animated = true))
    }
  }

  watch(trigger, () => nextTick(measure), { flush: 'post' })

  onMounted(() => {
    measure()
    if (container.value) {
      observer = new ResizeObserver(measure)
      observer.observe(container.value)
    }
  })
  onBeforeUnmount(() => observer?.disconnect())

  return box
}

/** Draws every stroke of a line icon from nothing, one after another. */
export function drawIn(svg: SVGSVGElement): void {
  if (prefersReducedMotion()) return
  svg.querySelectorAll<SVGGeometryElement>('path, circle, line, polyline, polygon, rect, ellipse').forEach((shape, i) => {
    const length = Math.ceil(shape.getTotalLength())
    shape.animate(
      [
        { strokeDasharray: `${length}`, strokeDashoffset: `${length}` },
        { strokeDasharray: `${length}`, strokeDashoffset: '0' },
      ],
      { duration: 640, delay: i * 90, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'backwards' },
    )
  })
}

/**
 * Feeds the pointer position to the `.edge-light` card under it, so its top
 * rule can brighten near the pointer. Fine pointers only, and never when the
 * reader asked for reduced motion.
 */
export function useEdgeLight(): void {
  const fine = window.matchMedia('(pointer: fine)')

  function onPointerMove(event: PointerEvent): void {
    if (!fine.matches || prefersReducedMotion()) return
    const card = (event.target as Element | null)?.closest?.<HTMLElement>('.edge-light')
    if (!card) return
    const rect = card.getBoundingClientRect()
    card.style.setProperty('--edge-x', `${Math.round(event.clientX - rect.left)}px`)
  }

  onMounted(() => document.addEventListener('pointermove', onPointerMove, { passive: true }))
  onBeforeUnmount(() => document.removeEventListener('pointermove', onPointerMove))
}
