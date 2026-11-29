import { dec, eth, percentOf } from '@/shared/lib/money'

export const NETWORKS = ['ethereum', 'polygon', 'solana'] as const
export type Network = (typeof NETWORKS)[number]

export const NETWORK_FEES: Record<Network, string> = {
  ethereum: '0.004',
  polygon: '0.001',
  solana: '0.0005',
}

export const NETWORK_LABEL: Record<Network, string> = {
  ethereum: 'Ethereum',
  polygon: 'Polygon',
  solana: 'Solana',
}

export type Pricing = {
  subtotal: string
  discount: string
  networkFee: string
  total: string
}

export function computePricing(
  lines: Array<{ unitPrice: string; quantity: number }>,
  discountPercent: number,
  network: Network | null,
): Pricing {
  let subtotal = eth(0)
  for (const line of lines) {
    subtotal = subtotal.plus(eth(line.unitPrice).times(line.quantity))
  }
  const discount = eth(percentOf(dec(subtotal), discountPercent))
  const networkFee = eth(network ? NETWORK_FEES[network] : '0')
  const total = subtotal.minus(discount).plus(networkFee)
  return {
    subtotal: dec(subtotal),
    discount: dec(discount),
    networkFee: dec(networkFee),
    total: dec(total),
  }
}

export function fingerprint(parts: Array<string | number | null | undefined>): string {
  const raw = parts.map((part) => String(part ?? '')).join('|')
  let hash = 2166136261
  for (let index = 0; index < raw.length; index += 1) {
    hash ^= raw.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}
