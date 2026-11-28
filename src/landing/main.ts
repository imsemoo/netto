const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches
const rtl = getComputedStyle(document.documentElement).direction === 'rtl'
const dirSign = rtl ? -1 : 1

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3
const EASE_OUT_CUBIC = 'cubic-bezier(0.33, 1, 0.68, 1)'
const clamp01 = (t: number) => Math.min(1, Math.max(0, t))

/** Distance of the pointer from the inline-start edge of a box. */
const fromInlineStart = (clientX: number, rect: DOMRect) => (rtl ? rect.right - clientX : clientX - rect.left)

/** A money or percent string split around its number, so a tween can rebuild it with other values. */
interface Figure {
  value: number
  decimals: number
  before: string
  after: string
}

function parseFigure(text: string): Figure | null {
  const match = /\d[\d,]*(\.\d+)?/.exec(text)
  if (!match) return null
  return {
    value: Number(match[0].replace(/,/g, '')),
    decimals: match[1] ? match[1].length - 1 : 0,
    before: text.slice(0, match.index),
    after: text.slice(match.index + match[0].length),
  }
}

const formatFigure = (template: Figure, value: number) =>
  template.before +
  value.toLocaleString('en-US', {
    minimumFractionDigits: template.decimals,
    maximumFractionDigits: template.decimals,
  }) +
  template.after

/**
 * Keeps the real text for assistive tech in an sr-only span and returns an
 * aria-hidden twin that the animation is free to rewrite.
 */
function splitForAnimation(el: HTMLElement): HTMLSpanElement {
  const text = el.textContent ?? ''
  const real = document.createElement('span')
  real.className = 'sr-only'
  real.textContent = text
  const shown = document.createElement('span')
  shown.setAttribute('aria-hidden', 'true')
  shown.textContent = text
  el.replaceChildren(real, shown)
  return shown
}

/* Hero intro: revenue counts up, then profit drains while each cost beam lands */

const REV_COUNT_MS = 900
const DRAIN_START_MS = 800
const DRAIN_STEP_MS = 200
const DRAIN_SEGMENT_MS = 420
const LASER_DELAY_MS = 150
const LASER_MS = 1100

function playHeroIntro(hero: HTMLElement) {
  const revenueEl = hero.querySelector<HTMLElement>('.hero-revenue-num')
  const profitEl = hero.querySelector<HTMLElement>('.hero-profit-num')
  const beams = Array.from(hero.querySelectorAll<HTMLElement>('.beams li'))
  if (!revenueEl || !profitEl || beams.length < 2) return

  const revenueText = revenueEl.textContent ?? ''
  const profitText = profitEl.textContent ?? ''
  const revenue = parseFigure(revenueText)
  const kept = parseFigure(profitText)
  const shares = beams.map((li) => parseFloat(li.style.getPropertyValue('--h')) / 100)
  if (!revenue || !kept || shares.some((s) => !(s > 0))) return

  // What is left of revenue after each cost beam; the last one is exactly what was kept.
  const leftAfter = shares.slice(1).map((share, i, rest) => (i === rest.length - 1 ? kept.value : revenue.value * share))
  const drops = leftAfter.map((left, i) => (i === 0 ? revenue.value : leftAfter[i - 1]) - left)

  const revenueShown = splitForAnimation(revenueEl)
  const profitShown = splitForAnimation(profitEl)
  revenueShown.textContent = formatFigure(revenue, 0)
  profitShown.textContent = formatFigure(kept, revenue.value)

  const drainEnd = DRAIN_START_MS + (drops.length - 1) * DRAIN_STEP_MS + DRAIN_SEGMENT_MS
  const start = performance.now()
  const countFrame = (now: number) => {
    const t = now - start
    revenueShown.textContent = formatFigure(revenue, Math.round(revenue.value * easeOutCubic(clamp01(t / REV_COUNT_MS))))
    let left = revenue.value
    drops.forEach((drop, i) => {
      left -= drop * easeOutCubic(clamp01((t - DRAIN_START_MS - i * DRAIN_STEP_MS) / DRAIN_SEGMENT_MS))
    })
    profitShown.textContent = formatFigure(kept, Math.round(left))
    if (t < drainEnd) {
      requestAnimationFrame(countFrame)
    } else {
      revenueShown.textContent = revenueText
      profitShown.textContent = profitText
    }
  }
  requestAnimationFrame(countFrame)

  // REV rises from the floor, then each later beam starts at full revenue and shrinks to what is left.
  beams.forEach((li, i) => {
    const bar = li.querySelector<HTMLElement>('.beam-bar')
    if (!bar) return
    const from = i === 0 ? 'scaleY(0)' : `scaleY(${1 / shares[i]})`
    const lands = bar.animate([{ transform: from, opacity: 0 }, { transform: 'scaleY(1)' }], {
      duration: i === 0 ? 800 : DRAIN_SEGMENT_MS,
      delay: i === 0 ? 0 : DRAIN_START_MS + (i - 1) * DRAIN_STEP_MS,
      easing: EASE_OUT_CUBIC,
      fill: 'backwards',
    })
    if (li.classList.contains('beam-kept')) lands.finished.then(() => li.classList.add('is-lit'), () => {})
  })

  const laser = hero.querySelector<HTMLElement>('.hero-laser')
  if (laser) {
    const timing = { duration: LASER_MS, delay: LASER_DELAY_MS, easing: EASE_OUT_CUBIC, fill: 'backwards' as const }
    laser.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], timing)

    const head = document.createElement('span')
    head.className = 'laser-head'
    head.setAttribute('aria-hidden', 'true')
    hero.append(head)
    const headSize = head.offsetWidth
    const travel = laser.offsetWidth
    head.animate(
      [
        { transform: `translateX(${dirSign * -headSize}px)` },
        { transform: `translateX(${dirSign * (travel - headSize)}px)` },
      ],
      timing,
    )
    head
      .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: LASER_DELAY_MS + LASER_MS - 200, fill: 'both' })
      .finished.then(() => head.remove(), () => head.remove())
  }
}

/* Cursor glow over the hero, eased toward the pointer */

function followPointerGlow(hero: HTMLElement) {
  const glow = document.createElement('span')
  glow.className = 'hero-glow'
  glow.setAttribute('aria-hidden', 'true')
  hero.append(glow)

  let x = 0
  let y = 0
  let targetX = 0
  let targetY = 0
  let frame = 0
  let inside = false

  const place = () => {
    const half = glow.offsetWidth / 2
    glow.style.transform = `translate3d(${dirSign * (x - half)}px, ${y - half}px, 0)`
  }
  const ease = () => {
    x += (targetX - x) * 0.12
    y += (targetY - y) * 0.12
    place()
    frame = Math.abs(targetX - x) + Math.abs(targetY - y) > 0.5 ? requestAnimationFrame(ease) : 0
  }

  hero.addEventListener('pointermove', (event) => {
    const rect = hero.getBoundingClientRect()
    targetX = fromInlineStart(event.clientX, rect)
    targetY = event.clientY - rect.top
    if (!inside) {
      inside = true
      x = targetX
      y = targetY
      place()
      glow.classList.add('is-on')
    }
    if (!frame) frame = requestAnimationFrame(ease)
  })
  hero.addEventListener('pointerleave', () => {
    inside = false
    glow.classList.remove('is-on')
  })
}

/* Buttons lean up to 6 px toward the pointer */

const MAGNET_PX = 6

function magnetize(button: HTMLElement) {
  let shiftX = 0
  let shiftY = 0
  button.addEventListener('pointermove', (event) => {
    const rect = button.getBoundingClientRect()
    const halfW = rect.width / 2
    const halfH = rect.height / 2
    // The rect already includes the current shift; take it out to find the resting centre.
    const dx = (event.clientX - (rect.left - shiftX + halfW)) / halfW
    const dy = (event.clientY - (rect.top - shiftY + halfH)) / halfH
    const reach = Math.hypot(dx, dy)
    const scale = reach > 0 ? (Math.min(1, reach) / reach) * MAGNET_PX : 0
    shiftX = dx * scale
    shiftY = dy * scale
    button.style.translate = `${shiftX.toFixed(2)}px ${shiftY.toFixed(2)}px`
  })
  button.addEventListener('pointerleave', () => {
    shiftX = 0
    shiftY = 0
    button.style.translate = ''
  })
}

/* Pricing cards tilt up to 4 degrees with a highlight under the pointer */

const TILT_DEG = 4

function tiltOnHover(plan: HTMLElement) {
  const shine = document.createElement('span')
  shine.className = 'plan-shine'
  shine.setAttribute('aria-hidden', 'true')
  plan.append(shine)

  let pending: PointerEvent | null = null
  const tilt = () => {
    if (!pending) return
    const rect = plan.getBoundingClientRect()
    const px = clamp01((pending.clientX - rect.left) / rect.width)
    const py = clamp01((pending.clientY - rect.top) / rect.height)
    const half = shine.offsetWidth / 2
    plan.style.transform = `perspective(900px) rotateX(${((0.5 - py) * 2 * TILT_DEG).toFixed(2)}deg) rotateY(${((px - 0.5) * 2 * TILT_DEG).toFixed(2)}deg)`
    shine.style.transform = `translate3d(${dirSign * (fromInlineStart(pending.clientX, rect) - half)}px, ${pending.clientY - rect.top - half}px, 0)`
    pending = null
  }

  plan.addEventListener('pointermove', (event) => {
    if (!pending) requestAnimationFrame(tilt)
    pending = event
    plan.classList.add('is-tilting')
  })
  plan.addEventListener('pointerleave', () => {
    pending = null
    plan.style.transform = ''
    plan.classList.remove('is-tilting')
  })
}

/* Headings reveal word by word; the full text stays readable to assistive tech */

function splitWords(heading: HTMLElement) {
  const text = (heading.textContent ?? '').trim().replace(/\s+/g, ' ')
  if (!text) return
  heading.setAttribute('aria-label', text)
  const real = document.createElement('span')
  real.className = 'sr-only'
  real.textContent = text
  const shown = document.createElement('span')
  shown.setAttribute('aria-hidden', 'true')
  text.split(' ').forEach((word, i) => {
    if (i) shown.append(' ')
    const wordEl = document.createElement('span')
    wordEl.className = 'split-word'
    wordEl.style.setProperty('--i', String(i))
    wordEl.textContent = word
    shown.append(wordEl)
  })
  heading.replaceChildren(real, shown)
  heading.classList.add('split')
}

/* How it works: the sticky tally tweens to each step's figures */

function tallyTween(tally: HTMLElement) {
  const num = tally.querySelector<HTMLElement>('.how-tally-num')
  const pct = tally.querySelector<HTMLElement>('.how-tally-pct')
  const fill = tally.querySelector<HTMLElement>('.how-tally-fill')
  let shownLeft = parseFigure(num?.textContent ?? '')?.value ?? 0
  let shownShare = parseFigure(pct?.textContent ?? '')?.value ?? 100
  let frame = 0

  return (leftText: string, shareText: string) => {
    const left = parseFigure(leftText)
    const share = parseFigure(shareText)
    if (!left || !share) return
    fill?.style.setProperty('--s', String(share.value / 100))
    cancelAnimationFrame(frame)

    if (reduceMotion) {
      shownLeft = left.value
      shownShare = share.value
      if (num) num.textContent = leftText
      if (pct) pct.textContent = shareText
      return
    }

    const fromLeft = shownLeft
    const fromShare = shownShare
    const start = performance.now()
    const step = (now: number) => {
      const t = clamp01((now - start) / 600)
      const eased = easeOutCubic(t)
      shownLeft = fromLeft + (left.value - fromLeft) * eased
      shownShare = fromShare + (share.value - fromShare) * eased
      if (num) num.textContent = t < 1 ? formatFigure(left, Math.round(shownLeft)) : leftText
      if (pct) pct.textContent = t < 1 ? formatFigure(share, shownShare) : shareText
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  }
}

/* Photo band: the photo drifts against the scroll, up to a tenth of the band's height */

const PARALLAX_SHARE = 0.1

function parallax(band: HTMLElement) {
  const img = band.querySelector<HTMLElement>('.photo-band-img')
  if (!img) return
  let frame = 0

  const place = () => {
    frame = 0
    const rect = band.getBoundingClientRect()
    // 0 as the band enters at the bottom, 1 as it leaves at the top.
    const progress = clamp01((window.innerHeight - rect.top) / (window.innerHeight + rect.height))
    const shift = (progress - 0.5) * 2 * PARALLAX_SHARE * rect.height
    img.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`
  }
  const onScroll = () => {
    if (!frame) frame = requestAnimationFrame(place)
  }

  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      place()
      window.addEventListener('scroll', onScroll, { passive: true })
    } else {
      window.removeEventListener('scroll', onScroll)
    }
  }).observe(band)
}

/* Wiring */

const hero = document.querySelector<HTMLElement>('.hero')
const steps = Array.from(document.querySelectorAll<HTMLElement>('.how .step'))
const tally = document.querySelector<HTMLElement>('.how-tally')

if (!reduceMotion) {
  for (const heading of document.querySelectorAll<HTMLElement>('.band-title, .how-title, .closer-title, .photo-band-title')) splitWords(heading)
  document.querySelectorAll<HTMLElement>('.leak').forEach((row, i) => row.style.setProperty('--i', String(i)))
  if (hero) playHeroIntro(hero)
  const photoBand = document.querySelector<HTMLElement>('.photo-band')
  if (photoBand && 'IntersectionObserver' in window) parallax(photoBand)

  if (finePointer) {
    if (hero) followPointerGlow(hero)
    document.querySelectorAll<HTMLElement>('.hero-cta, .plan-cta').forEach(magnetize)
    document.querySelectorAll<HTMLElement>('.plan').forEach(tiltOnHover)
  }
}

const reveals = Array.from(document.querySelectorAll<HTMLElement>('.reveal, .split'))

if ((steps.length || reveals.length) && 'IntersectionObserver' in window) {
  document.documentElement.classList.add('js')

  const reveal = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        entry.target.classList.add('is-in')
        reveal.unobserve(entry.target)
      }
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.2 },
  )
  for (const el of [...steps, ...reveals]) reveal.observe(el)

  if (tally && steps.length) {
    const showFigures = tallyTween(tally)

    const showStep = (step: HTMLElement) => {
      const { left = '', pct: share = '' } = step.dataset
      showFigures(left, share)
      tally.classList.toggle('is-kept', 'kept' in step.dataset)
    }

    // A thin band across the middle of the viewport: the step crossing it drives the tally.
    const middle = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) showStep(entry.target as HTMLElement)
        }
      },
      { rootMargin: '-50% 0px -50% 0px' },
    )
    steps.forEach((step) => middle.observe(step))
  }
}
