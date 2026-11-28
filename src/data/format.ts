const wholeDollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const withCents = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 })
const compactNumber = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

/** Under $1,000 shows cents by default; pass `cents` to force either way. */
export function money(cents: number, opts: { cents?: boolean } = {}): string {
  const showCents = opts.cents ?? Math.abs(cents) < 100000
  return (showCents ? withCents : wholeDollars).format(cents / 100)
}

/** 4821000 → "48.2k" (dollars, no symbol). */
export function compact(cents: number): string {
  return compactNumber.format(cents / 100).toLowerCase()
}

/** Money with an explicit sign: "+$12.40", "-$3,210", zero stays "$0.00". */
export function signed(cents: number, opts: { cents?: boolean } = {}): string {
  const text = money(Math.abs(cents), opts)
  return cents > 0 ? `+${text}` : cents < 0 ? `-${text}` : text
}
