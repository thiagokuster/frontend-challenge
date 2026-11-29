import { http, HttpResponse } from 'msw'
import { MockError } from '@/mocks/errors'
import {
  addCartItem,
  addFavorite,
  applyCoupon,
  changePassword,
  connectWallet,
  createOrder,
  currentSession,
  disconnectWallet,
  featuredNfts,
  getCart,
  getConnection,
  getNft,
  getOrder,
  listFavorites,
  listNfts,
  listOrders,
  listWallets,
  loginAccount,
  logoutAccount,
  mergeCart,
  quoteCart,
  readActor,
  registerAccount,
  removeCartItem,
  removeCoupon,
  removeFavorite,
  removeWallet,
  saveWallet,
  updateAvatar,
  updateCartItem,
  updateProfile,
} from '@/mocks/database'
import { fingerprint } from '@/shared/lib/pricing'
import { getScenario, waitForScenario } from '@/mocks/scenarios'
import type { Network } from '@/shared/contracts/schemas'

const API = '/api'

function fail(error: MockError) {
  return HttpResponse.json(
    {
      error: {
        code: error.code,
        message: error.message,
        fieldErrors: error.fieldErrors,
        details: error.details,
        retryable: error.status >= 500,
      },
    },
    { status: error.status },
  )
}

async function run(request: Request, action: () => Promise<unknown>) {
  if (getScenario() === 'offline') return HttpResponse.error()
  await waitForScenario(request.url)
  try {
    const result = await action()
    if (result instanceof Response) return result
    return HttpResponse.json(result as Record<string, unknown>)
  } catch (error) {
    if (error instanceof MockError) return fail(error)
    return fail(new MockError(500, 'INTERNAL', 'Falha inesperada na simulação.'))
  }
}

function guest(request: Request) {
  return request.headers.get('x-guest-id')
}

function auth(request: Request) {
  return request.headers.get('authorization')
}

export const restHandlers = [
  http.post(`${API}/auth/register`, async ({ request }) =>
    run(request, async () => {
      const body = (await request.json()) as { displayName: string; username: string; email: string; password: string }
      return HttpResponse.json(await registerAccount(body), { status: 201 })
    }),
  ),
  http.post(`${API}/auth/login`, async ({ request }) =>
    run(request, async () => {
      const body = (await request.json()) as { email: string; password: string }
      return loginAccount(body.email, body.password)
    }),
  ),
  http.get(`${API}/auth/session`, async ({ request }) => run(request, () => currentSession(auth(request)))),
  http.post(`${API}/auth/logout`, async ({ request }) =>
    run(request, async () => {
      await logoutAccount(auth(request))
      return new HttpResponse(null, { status: 204 })
    }),
  ),
  http.get(`${API}/nfts`, async ({ request }) => run(request, () => listNfts(request.url))),
  http.get(`${API}/nfts/featured`, async ({ request }) => run(request, () => featuredNfts())),
  http.get(`${API}/nfts/:id`, async ({ request, params }) => run(request, () => getNft(String(params.id)))),
  http.get(`${API}/favorites`, async ({ request }) => run(request, () => listFavorites(auth(request)))),
  http.put(`${API}/favorites/:nftId`, async ({ request, params }) =>
    run(request, async () => {
      await addFavorite(auth(request), String(params.nftId))
      return new HttpResponse(null, { status: 204 })
    }),
  ),
  http.delete(`${API}/favorites/:nftId`, async ({ request, params }) =>
    run(request, async () => {
      await removeFavorite(auth(request), String(params.nftId))
      return new HttpResponse(null, { status: 204 })
    }),
  ),
  http.get(`${API}/cart`, async ({ request }) => run(request, () => getCart(auth(request), guest(request)))),
  http.post(`${API}/cart/items`, async ({ request }) =>
    run(request, async () => {
      const body = (await request.json()) as { nftId: string; editionId: string; quantity: number }
      return addCartItem(auth(request), guest(request), body)
    }),
  ),
  http.patch(`${API}/cart/items/:itemId`, async ({ request, params }) =>
    run(request, async () => {
      const body = (await request.json()) as { quantity: number }
      return updateCartItem(auth(request), guest(request), String(params.itemId), body.quantity)
    }),
  ),
  http.delete(`${API}/cart/items/:itemId`, async ({ request, params }) =>
    run(request, () => removeCartItem(auth(request), guest(request), String(params.itemId))),
  ),
  http.post(`${API}/cart/coupon`, async ({ request }) =>
    run(request, async () => {
      const body = (await request.json()) as { code: string }
      return applyCoupon(auth(request), guest(request), body.code)
    }),
  ),
  http.delete(`${API}/cart/coupon`, async ({ request }) => run(request, () => removeCoupon(auth(request), guest(request)))),
  http.post(`${API}/cart/merge`, async ({ request }) =>
    run(request, async () => {
      const body = (await request.json()) as { guestId: string }
      return mergeCart(auth(request), body.guestId)
    }),
  ),
  http.post(`${API}/cart/quote`, async ({ request }) =>
    run(request, async () => {
      const body = (await request.json()) as { network?: Network | null; accept?: boolean }
      return quoteCart(auth(request), guest(request), body)
    }),
  ),
  http.post(`${API}/orders`, async ({ request }) =>
    run(request, async () => {
      const body = (await request.json()) as {
        quoteVersion: string
        network: Network
        walletId: string
        collectorName: string
        email: string
        ensName: string | null
      }
      const idempotencyKey = request.headers.get('idempotency-key')
      if (!idempotencyKey) throw new MockError(422, 'IDEMPOTENCY_KEY_REQUIRED', 'Informe a chave de idempotência.')
      const result = await createOrder(auth(request), {
        ...body,
        idempotencyKey,
        bodyHash: fingerprint([
          body.quoteVersion,
          body.network,
          body.walletId,
          body.collectorName,
          body.email,
          body.ensName,
        ]),
      })
      return HttpResponse.json(result.order, { status: result.created ? 201 : 200 })
    }),
  ),
  http.get(`${API}/orders`, async ({ request }) => run(request, () => listOrders(auth(request)))),
  http.get(`${API}/orders/:id`, async ({ request, params }) => run(request, () => getOrder(auth(request), String(params.id)))),
  http.get(`${API}/me`, async ({ request }) =>
    run(request, async () => {
      const actor = await readActor(auth(request))
      if (!actor.user) throw new MockError(401, 'UNAUTHENTICATED', 'Entre para continuar.')
      return actor.user
    }),
  ),
  http.patch(`${API}/me`, async ({ request }) =>
    run(request, async () => {
      const body = (await request.json()) as {
        displayName: string
        username: string
        email: string
        bio: string
        ensName: string | null
      }
      return updateProfile(auth(request), body)
    }),
  ),
  http.put(`${API}/me/avatar`, async ({ request }) =>
    run(request, async () => {
      const body = (await request.json()) as { avatarUrl: string }
      return updateAvatar(auth(request), body.avatarUrl)
    }),
  ),
  http.delete(`${API}/me/avatar`, async ({ request }) => run(request, () => updateAvatar(auth(request), null))),
  http.post(`${API}/me/password`, async ({ request }) =>
    run(request, async () => {
      const body = (await request.json()) as { currentPassword: string; nextPassword: string }
      await changePassword(auth(request), body.currentPassword, body.nextPassword)
      return new HttpResponse(null, { status: 204 })
    }),
  ),
  http.get(`${API}/wallets`, async ({ request }) => run(request, () => listWallets(auth(request)))),
  http.post(`${API}/wallets`, async ({ request }) =>
    run(request, async () => {
      const body = (await request.json()) as Parameters<typeof saveWallet>[1]
      return HttpResponse.json(await saveWallet(auth(request), body), { status: 201 })
    }),
  ),
  http.patch(`${API}/wallets/:id`, async ({ request, params }) =>
    run(request, async () => {
      const body = (await request.json()) as Parameters<typeof saveWallet>[1]
      const actor = await readActor(auth(request))
      const owned = actor.db.wallets.find((wallet) => wallet.id === String(params.id) && wallet.userId === actor.userId)
      if (!owned) throw new MockError(404, 'WALLET_NOT_FOUND', 'Carteira não encontrada.')
      return saveWallet(auth(request), { ...body, role: owned.role })
    }),
  ),
  http.delete(`${API}/wallets/:id`, async ({ request, params }) =>
    run(request, async () => {
      await removeWallet(auth(request), String(params.id))
      return new HttpResponse(null, { status: 204 })
    }),
  ),
  http.post(`${API}/wallets/:id/connect`, async ({ request, params }) =>
    run(request, async () => {
      const body = (await request.json()) as { network: Network }
      return connectWallet(auth(request), String(params.id), body.network)
    }),
  ),
  http.post(`${API}/wallets/:id/disconnect`, async ({ request }) => run(request, () => disconnectWallet(auth(request)))),
  http.get(`${API}/wallets/connection`, async ({ request }) => run(request, () => getConnection(auth(request)))),
]
