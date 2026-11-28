import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist')
const appShell = join(dist, 'app', 'index.html')
const targets = [
  join(dist, 'app', 'orders', 'index.html'),
  join(dist, 'app', 'channels', 'index.html'),
  join(dist, 'app', 'products', 'index.html'),
  join(dist, '404.html'),
]

for (const target of targets) {
  mkdirSync(dirname(target), { recursive: true })
  copyFileSync(appShell, target)
  console.log(`spa-copies: ${target.slice(dist.length + 1)}`)
}
