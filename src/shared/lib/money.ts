import Big from 'big.js'

Big.DP = 8
Big.RM = Big.roundHalfUp

export function eth(value: string | number | Big): Big {
  return value instanceof Big ? value : new Big(value || 0)
}

/** Decimal string with up to 6 places, without binary floating-point drift. */
export function dec(value: string | number | Big): string {
  const normalized = eth(value).round(6, Big.roundHalfUp).toFixed(6)
  return normalized.replace(/\.?0+$/, '') || '0'
}

export function addEth(a: string, b: string): string {
  return dec(eth(a).plus(eth(b)))
}

export function subEth(a: string, b: string): string {
  return dec(eth(a).minus(eth(b)))
}

export function mulEth(a: string, quantity: number): string {
  return dec(eth(a).times(quantity))
}

export function percentOf(amount: string, percent: number): string {
  return dec(eth(amount).times(percent).div(100))
}

export function cmpEth(a: string, b: string): number {
  return eth(a).cmp(eth(b))
}

export function formatEth(value: string): string {
  const fixed = eth(value).toFixed(4).replace(/0+$/, '').replace(/\.$/, '')
  const [whole, fraction = ''] = fixed.split('.')
  const visible = (fraction + '00').slice(0, Math.max(2, Math.min(4, fraction.length)))
  const grouped = (whole ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${grouped},${visible} ETH`
}

export function isPositiveEth(value: string): boolean {
  return eth(value).gt(0)
}
