import {
  authResponseSchema,
  cartSchema,
  connectionSchema,
  featuredSchema,
  nftListSchema,
  nftSchema,
  orderSchema,
  quoteSchema,
  userSchema,
  walletSchema,
  type Network,
  type WalletProvider,
} from '@/shared/contracts/schemas'
import { http } from '@/shared/api/http'
import { sessionStore } from '@/shared/session/store'
import type { CatalogParams } from '@/shared/lib/catalog-search'
import { toApiParams } from '@/shared/lib/catalog-search'
import { z } from 'zod'

const walletsSchema = z.object({ items: z.array(walletSchema) })
const ordersSchema = z.object({ items: z.array(orderSchema) })
const favoritesSchema = z.object({ items: z.array(nftSchema) })

export async function login(email: string, password: string) {
  const { data } = await http.post('/auth/login', { email, password })
  return authResponseSchema.parse(data)
}

export async function register(input: {
  displayName: string
  username: string
  email: string
  password: string
}) {
  const { data } = await http.post('/auth/register', input)
  return authResponseSchema.parse(data)
}

export async function fetchSession() {
  const { data } = await http.get('/auth/session')
  return authResponseSchema.parse(data)
}

export async function logout() {
  const token = sessionStore.getToken()
  await http.post('/auth/logout', undefined, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  })
}

export async function fetchNfts(params: CatalogParams, signal?: AbortSignal) {
  const { data } = await http.get('/nfts', { params: toApiParams(params), signal })
  return nftListSchema.parse(data)
}

export async function fetchFeatured(signal?: AbortSignal) {
  const { data } = await http.get('/nfts/featured', { signal })
  return featuredSchema.parse(data)
}

export async function fetchNft(id: string, signal?: AbortSignal) {
  const { data } = await http.get(`/nfts/${id}`, { signal })
  return nftSchema.parse(data)
}

export async function fetchFavorites(signal?: AbortSignal) {
  const { data } = await http.get('/favorites', { signal })
  return favoritesSchema.parse(data)
}

export async function addFavorite(nftId: string) {
  await http.put(`/favorites/${nftId}`)
}

export async function removeFavorite(nftId: string) {
  await http.delete(`/favorites/${nftId}`)
}

export async function fetchCart(signal?: AbortSignal) {
  const { data } = await http.get('/cart', { signal })
  return cartSchema.parse(data)
}

export async function addCartItem(input: { nftId: string; editionId: string; quantity: number }) {
  const { data } = await http.post('/cart/items', input)
  return cartSchema.parse(data)
}

export async function updateCartItem(itemId: string, quantity: number) {
  const { data } = await http.patch(`/cart/items/${itemId}`, { quantity })
  return cartSchema.parse(data)
}

export async function removeCartItem(itemId: string) {
  const { data } = await http.delete(`/cart/items/${itemId}`)
  return cartSchema.parse(data)
}

export async function applyCoupon(code: string) {
  const { data } = await http.post('/cart/coupon', { code })
  return cartSchema.parse(data)
}

export async function removeCoupon() {
  const { data } = await http.delete('/cart/coupon')
  return cartSchema.parse(data)
}

export async function mergeCart(guestId: string) {
  const { data } = await http.post('/cart/merge', { guestId })
  return cartSchema.parse(data)
}

export async function quoteCart(input: { network?: Network | null; accept?: boolean }) {
  const { data } = await http.post('/cart/quote', input)
  return quoteSchema.parse(data)
}

export async function createOrder(
  body: {
    quoteVersion: string
    network: Network
    walletId: string
    collectorName: string
    email: string
    ensName: string | null
  },
  idempotencyKey: string,
) {
  const { data } = await http.post('/orders', body, { headers: { 'Idempotency-Key': idempotencyKey } })
  return orderSchema.parse(data)
}

export async function fetchOrder(orderId: string, signal?: AbortSignal) {
  const { data } = await http.get(`/orders/${orderId}`, { signal })
  return orderSchema.parse(data)
}

export async function fetchOrders(signal?: AbortSignal) {
  const { data } = await http.get('/orders', { signal })
  return ordersSchema.parse(data)
}

export async function fetchMe(signal?: AbortSignal) {
  const { data } = await http.get('/me', { signal })
  return userSchema.parse(data)
}

export async function updateProfile(input: {
  displayName: string
  username: string
  email: string
  bio: string
  ensName: string | null
}) {
  const { data } = await http.patch('/me', input)
  return userSchema.parse(data)
}

export async function updateAvatar(avatarUrl: string) {
  const { data } = await http.put('/me/avatar', { avatarUrl })
  return z.object({ avatarUrl: z.string().nullable() }).parse(data)
}

export async function removeAvatar() {
  const { data } = await http.delete('/me/avatar')
  return z.object({ avatarUrl: z.string().nullable() }).parse(data)
}

export async function changePassword(currentPassword: string, nextPassword: string) {
  await http.post('/me/password', { currentPassword, nextPassword })
}

export async function fetchWallets(signal?: AbortSignal) {
  const { data } = await http.get('/wallets', { signal })
  return walletsSchema.parse(data)
}

export async function saveWallet(input: {
  role: 'primary' | 'secondary'
  provider: WalletProvider
  label: string
  address: string
  network: Network
}) {
  const { data } = await http.post('/wallets', input)
  return walletSchema.parse(data)
}

export async function connectWallet(walletId: string, network: Network) {
  const { data } = await http.post(`/wallets/${walletId}/connect`, { network })
  return connectionSchema.parse(data)
}

export async function disconnectWallet(walletId: string) {
  const { data } = await http.post(`/wallets/${walletId}/disconnect`)
  return connectionSchema.parse(data)
}

export async function fetchConnection(signal?: AbortSignal) {
  const { data } = await http.get('/wallets/connection', { signal })
  return connectionSchema.parse(data)
}
