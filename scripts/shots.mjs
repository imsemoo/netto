// Renders the Contra cover and shots from the running preview (npm run preview).
import { mkdir, readFile, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from 'playwright'

const base = (process.env.SHOTS_BASE_URL ?? 'http://localhost:5231/netto/').replace(/\/?$/, '/')
const outDir = resolve('shots')
const desktop = { width: 1600, height: 1200 }
const phone = { width: 375, height: 812 }

await mkdir(outDir, { recursive: true })
const browser = await chromium.launch()

async function openPage(path, viewport, deviceScaleFactor) {
  const context = await browser.newContext({ viewport, deviceScaleFactor, reducedMotion: 'reduce' })
  const page = await context.newPage()
  await page.goto(new URL(path, base).href, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  return page
}

async function shoot(path, viewport, deviceScaleFactor, file, prepare) {
  const page = await openPage(path, viewport, deviceScaleFactor)
  if (prepare) await prepare(page)
  await page.screenshot({ path: resolve(outDir, file) })
  await page.context().close()
}

const scrollAdsStepToMiddle = async (page) => {
  await page.evaluate(() => {
    const ads = [...document.querySelectorAll('.how .step')].find(
      (step) => step.querySelector('.step-name')?.textContent?.trim() === 'Ads',
    )
    if (!ads) throw new Error('Ads step not found')
    const box = ads.getBoundingClientRect()
    window.scrollTo(0, window.scrollY + box.top + box.height / 2 - window.innerHeight / 2)
  })
  await page.waitForFunction(() =>
    document.querySelector('.how-tally-num')?.textContent ===
    [...document.querySelectorAll('.how .step')].find(
      (step) => step.querySelector('.step-name')?.textContent?.trim() === 'Ads',
    )?.dataset.left,
  )
}

const waitForDrawer = (page) => page.locator('.drawer-panel').waitFor({ state: 'visible' })

await shoot('./', desktop, 1, 'cover.png')
await shoot('./', desktop, 2, 'shot-1-hero.png')
await shoot('./', desktop, 2, 'shot-2-how.png', scrollAdsStepToMiddle)
await shoot('app/', desktop, 2, 'shot-3-overview.png')
await shoot('app/orders/?order=NT-11915', desktop, 2, 'shot-4-orders-drawer.png', waitForDrawer)

const phoneHero = resolve(outDir, '.phone-hero.png')
const phoneApp = resolve(outDir, '.phone-app.png')
await shoot('./', phone, 1, '.phone-hero.png')
await shoot('app/', phone, 1, '.phone-app.png')

const asDataUrl = async (file) => `data:image/png;base64,${(await readFile(file)).toString('base64')}`
const canvas = await browser.newPage({ viewport: desktop, deviceScaleFactor: 1 })
await canvas.setContent(`<!doctype html>
<style>
  html, body { margin: 0; height: 100%; background: #060707; }
  body { display: flex; align-items: center; justify-content: center; gap: 96px; }
  img { display: block; width: ${phone.width}px; height: ${phone.height}px; outline: 1px solid #2a2d29; }
</style>
<img src="${await asDataUrl(phoneHero)}" alt="">
<img src="${await asDataUrl(phoneApp)}" alt="">`)
await canvas.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0))
await canvas.screenshot({ path: resolve(outDir, 'shot-5-mobile.png') })

await browser.close()
await rm(phoneHero)
await rm(phoneApp)
console.log(`shots written to ${outDir} from ${base}`)
