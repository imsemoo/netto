const steps = Array.from(document.querySelectorAll<HTMLElement>('.how .step'))
const reveals = Array.from(document.querySelectorAll<HTMLElement>('.reveal'))
const tally = document.querySelector<HTMLElement>('.how-tally')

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
    const num = tally.querySelector<HTMLElement>('.how-tally-num')
    const pct = tally.querySelector<HTMLElement>('.how-tally-pct')
    const fill = tally.querySelector<HTMLElement>('.how-tally-fill')

    const showStep = (step: HTMLElement) => {
      const { left = '', pct: share = '' } = step.dataset
      if (num) num.textContent = left
      if (pct) pct.textContent = share
      fill?.style.setProperty('--w', share)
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
