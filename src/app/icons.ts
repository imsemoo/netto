import type { ChannelId } from '../data/catalog'
import type { WaterfallStep } from '../data/metrics'

/** Brand logos for the paid channels; plain glyphs where no brand applies. */
export const CHANNEL_ICON: Record<ChannelId, string> = {
  meta: 'meta',
  google: 'google',
  tiktok: 'tiktok',
  email: 'mail',
  organic: 'search',
  direct: 'link',
}

/** One glyph per money step, shared by the KPIs, the leaks list and the drawer. */
export const STEP_ICON: Record<WaterfallStep['key'], string> = {
  revenue: 'banknote',
  cost: 'box',
  ads: 'megaphone',
  ship: 'truck',
  returns: 'undo-2',
  fees: 'credit-card',
  kept: 'wallet',
}
