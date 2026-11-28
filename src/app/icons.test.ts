import { describe, expect, it } from 'vitest'
import { CHANNELS } from '../data/catalog'
import { CHANNEL_ICON, STEP_ICON } from './icons'

const FILES = new Set(Object.keys(import.meta.glob('../assets/icons/*.svg')).map((p) => p.split('/').pop()))
const hasIcon = (name: string) => FILES.has(`${name}.svg`)

describe('icon maps', () => {
  it('give every channel an icon file', () => {
    for (const channel of CHANNELS) expect(hasIcon(CHANNEL_ICON[channel.id]), channel.id).toBe(true)
  })

  it('give every money step an icon file', () => {
    for (const [key, name] of Object.entries(STEP_ICON)) expect(hasIcon(name), key).toBe(true)
  })
})
