import type { CatalogParams } from '@/shared/lib/catalog-search'

export const queryKeys = {
  session: ['session'] as const,
  featured: ['nfts', 'featured'] as const,
  nfts: (params: CatalogParams) => ['nfts', 'list', params] as const,
  nft: (id: string) => ['nfts', 'detail', id] as const,
  cart: (ownerKey: string) => ['cart', ownerKey] as const,
  quote: (ownerKey: string, cartVersion: string, coupon: string, network: string) =>
    ['quote', ownerKey, cartVersion, coupon, network] as const,
  favorites: (userId: string) => ['favorites', userId] as const,
  me: (userId: string) => ['me', userId] as const,
  wallets: (userId: string) => ['wallets', userId] as const,
  connection: (userId: string) => ['connection', userId] as const,
  orders: (userId: string) => ['orders', userId] as const,
  order: (userId: string, orderId: string) => ['orders', userId, orderId] as const,
}
