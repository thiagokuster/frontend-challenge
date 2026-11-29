import type {
  Cart,
  Network,
  Nft,
  Order,
  QuoteChange,
  User,
  Wallet,
  WalletConnection,
  WalletProvider,
} from '@/shared/contracts/schemas'
import { cmpEth, mulEth } from '@/shared/lib/money'
import { computePricing, fingerprint, type Pricing } from '@/shared/lib/pricing'
import { realtimeBus } from '@/mocks/bus'
import { MockError } from '@/mocks/errors'
import { CATEGORY_FACETS, COUPONS, createAnaWallets, createCatalog } from '@/mocks/fixtures'
import { getScenario } from '@/mocks/scenarios'

const STORAGE_KEY = 'kurio.db.v1'

type UserRecord = User & { passwordHash: string }

type CartRecord = {
  ownerKey: string
  items: Array<{ id: string; nftId: string; editionId: string; quantity: number }>
  couponCode: string | null
}

type IdempotencyRecord = {
  key: string
  userId: string
  hash: string
  orderId: string
  respondedOnce: boolean
  settlementScheduled: boolean
}

type SessionRecord = { token: string; userId: string; expiresAt: string }

type Database = {
  users: UserRecord[]
  sessions: SessionRecord[]
  nfts: Nft[]
  favorites: Array<{ userId: string; nftId: string }>
  carts: CartRecord[]
  orders: Order[]
  idempotency: IdempotencyRecord[]
  wallets: Array<Wallet & { userId: string }>
  connections: Array<{ userId: string; connection: WalletConnection }>
  changes: QuoteChange[]
  serverErrorsLeft: number
}

let memory: Database | null = null
let loading: Promise<Database> | null = null

async function sha256(value: string) {
  const encoded = new TextEncoder().encode(value)
  const digest = await crypto.subtle.digest('SHA-256', encoded)
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function publicUser(user: UserRecord): User {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    displayName: user.displayName,
    bio: user.bio,
    avatarUrl: user.avatarUrl,
    ensName: user.ensName,
  }
}

async function seed(): Promise<Database> {
  const passwordHash = await sha256('Kurio@2026')
  const nfts = createCatalog()
  return {
    users: [
      {
        id: 'user_ana',
        email: 'ana@kurio.test',
        username: 'anasato',
        displayName: 'Ana Sato',
        bio: 'Colecionadora de obras digitais e edições gênesis.',
        avatarUrl: null,
        ensName: 'ana',
        passwordHash,
      },
      {
        id: 'user_bruno',
        email: 'bruno@kurio.test',
        username: 'brunolima',
        displayName: 'Bruno Lima',
        bio: '',
        avatarUrl: null,
        ensName: null,
        passwordHash,
      },
    ],
    sessions: [],
    nfts,
    favorites: nfts.slice(0, 3).map((nft) => ({ userId: 'user_ana', nftId: nft.id })),
    carts: [],
    orders: [],
    idempotency: [],
    wallets: createAnaWallets().map((wallet) => ({ ...wallet, userId: 'user_ana' })),
    connections: [],
    changes: [],
    serverErrorsLeft: 2,
  }
}

function save() {
  if (!memory) return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(memory))
}

async function hydrate(): Promise<Database> {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (raw) {
    try {
      memory = JSON.parse(raw) as Database
      return memory
    } catch {
      localStorage.removeItem(STORAGE_KEY)
    }
  }
  memory = await seed()
  save()
  return memory
}

export function getDb() {
  if (memory) return Promise.resolve(memory)
  loading ??= hydrate()
  return loading
}

export function resetDatabase() {
  localStorage.removeItem(STORAGE_KEY)
  memory = null
  loading = null
}

function requireDb() {
  if (!memory) throw new MockError(500, 'DB_NOT_READY', 'Base simulada indisponível.')
  return memory
}

function sessionTtl() {
  const minutes = getScenario() === 'session-expired' ? 20 / 60 : 60 * 8
  return new Date(Date.now() + minutes * 60 * 1000).toISOString()
}

function findSession(token: string | null) {
  if (!token) return null
  const db = requireDb()
  const session = db.sessions.find((item) => item.token === token)
  if (!session) return null
  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    db.sessions = db.sessions.filter((item) => item.token !== token)
    save()
    return null
  }
  return session
}

export async function readActor(authorization: string | null) {
  const db = await getDb()
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : null
  const session = findSession(token)
  if (authorization?.startsWith('Bearer ') && !session) {
    throw new MockError(401, 'SESSION_EXPIRED', 'Sua sessão expirou. Entre novamente para continuar.')
  }
  const user = session ? db.users.find((item) => item.id === session.userId) : undefined
  return { db, user: user ? publicUser(user) : null, userId: user?.id ?? null, token }
}

function requireUser(userId: string | null) {
  if (!userId) throw new MockError(401, 'UNAUTHENTICATED', 'Entre para continuar.')
  if (getScenario() === 'unauthorized') {
    throw new MockError(403, 'FORBIDDEN', 'Esta conta não tem permissão para a operação.')
  }
  return userId
}

function nftOrThrow(db: Database, nftId: string) {
  const nft = db.nfts.find((item) => item.id === nftId)
  if (!nft) throw new MockError(404, 'NFT_NOT_FOUND', 'NFT não encontrado.')
  return nft
}

function editionOf(nft: Nft, editionId: string) {
  const edition = nft.editions.find((item) => item.id === editionId)
  if (!edition) throw new MockError(404, 'EDITION_NOT_FOUND', 'Edição não encontrada.')
  return edition
}

function cartFor(db: Database, ownerKey: string) {
  let cart = db.carts.find((item) => item.ownerKey === ownerKey)
  if (!cart) {
    cart = { ownerKey, items: [], couponCode: null }
    db.carts.push(cart)
  }
  return cart
}

function couponOf(code: string | null) {
  if (!code) return null
  const coupon = COUPONS.find((item) => item.code.toLowerCase() === code.toLowerCase())
  if (!coupon) throw new MockError(422, 'COUPON_INVALID', 'Cupom inválido.', { fieldErrors: { code: 'Cupom inválido.' } })
  if (new Date(coupon.expiresAt).getTime() <= Date.now()) {
    throw new MockError(422, 'COUPON_EXPIRED', 'Este cupom expirou.', { fieldErrors: { code: 'Cupom expirado.' } })
  }
  return coupon
}

function presentCart(db: Database, cart: CartRecord, network: Network | null): Cart & { network: Network | null; changes: QuoteChange[]; quoteVersion: string } {
  const lines = cart.items.flatMap((item) => {
    const nft = db.nfts.find((entry) => entry.id === item.nftId)
    if (!nft) return []
    const edition = nft.editions.find((entry) => entry.id === item.editionId)
    if (!edition) return []
    return [
      {
        id: item.id,
        nftId: nft.id,
        name: nft.name,
        image: nft.image,
        editionId: edition.id,
        editionLabel: edition.label,
        tokenId: nft.tokenId,
        quantity: item.quantity,
        available: edition.available,
        unitPrice: nft.price,
        previousPrice: nft.previousPrice,
        network: nft.network,
        lineTotal: mulEth(nft.price, item.quantity),
      },
    ]
  })
  let coupon: { code: string; percent: number } | null = null
  try {
    const found = couponOf(cart.couponCode)
    coupon = found ? { code: found.code, percent: found.percent } : null
  } catch {
    cart.couponCode = null
  }
  const pricing = computePricing(lines, coupon?.percent ?? 0, network)
  const quoteVersion = fingerprint([
    cart.ownerKey,
    ...lines.map((line) => `${line.nftId}:${line.editionId}:${line.quantity}:${line.unitPrice}:${line.available}`),
    coupon?.code ?? '',
    network ?? '',
    pricing.total,
  ])
  return {
    ownerKey: cart.ownerKey,
    items: lines,
    coupon,
    pricing,
    version: quoteVersion,
    network,
    changes: db.changes,
    quoteVersion,
  }
}

function publishNft(nft: Nft, reason: string) {
  realtimeBus.publish({
    event: 'nft.updated',
    userId: null,
    envelope: {
      id: crypto.randomUUID(),
      type: 'nft.updated',
      resource: { type: 'nft', id: nft.id },
      version: nft.version,
      occurredAt: new Date().toISOString(),
      userId: null,
      payload: {
        nftId: nft.id,
        price: nft.price,
        previousPrice: nft.previousPrice,
        editions: nft.editions,
        reason,
      },
    },
  })
}

function publishOrder(order: Order) {
  const userId = userIdOfOrder(order.id)
  realtimeBus.publish({
    event: 'order.updated',
    userId,
    envelope: {
      id: crypto.randomUUID(),
      type: 'order.updated',
      resource: { type: 'order', id: order.id },
      version: order.status === 'pending' ? 1 : 2,
      occurredAt: order.updatedAt,
      userId,
      payload: {
        orderId: order.id,
        status: order.status,
        transactionHash: order.transactionHash,
        declineReason: order.declineReason,
        order,
      },
    },
  })
}

function userIdOfOrder(orderId: string) {
  const order = memory?.orders.find((item) => item.id === orderId)
  if (!order) return null
  return memory?.users.find((user) => user.email === order.email)?.id ?? null
}

export async function registerAccount(input: { displayName: string; username: string; email: string; password: string }) {
  const db = await getDb()
  const email = input.email.trim().toLowerCase()
  const username = input.username.trim().toLowerCase()
  if (db.users.some((user) => user.email === email)) {
    throw new MockError(409, 'EMAIL_TAKEN', 'Este e-mail já está em uso.', { fieldErrors: { email: 'E-mail já cadastrado.' } })
  }
  if (db.users.some((user) => user.username === username)) {
    throw new MockError(409, 'USERNAME_TAKEN', 'Este usuário já está em uso.', { fieldErrors: { username: 'Usuário já cadastrado.' } })
  }
  const user: UserRecord = {
    id: `user_${crypto.randomUUID()}`,
    email,
    username,
    displayName: input.displayName.trim(),
    bio: '',
    avatarUrl: null,
    ensName: null,
    passwordHash: await sha256(input.password),
  }
  db.users.push(user)
  return openSession(user)
}

export async function loginAccount(email: string, password: string) {
  const db = await getDb()
  const user = db.users.find((item) => item.email === email.trim().toLowerCase())
  const hash = await sha256(password)
  if (!user || user.passwordHash !== hash) {
    throw new MockError(401, 'INVALID_CREDENTIALS', 'E-mail ou senha inválidos.', {
      fieldErrors: { email: 'Credenciais inválidas.', password: 'Credenciais inválidas.' },
    })
  }
  return openSession(user)
}

function openSession(user: UserRecord) {
  const db = requireDb()
  const token = crypto.randomUUID()
  const expiresAt = sessionTtl()
  db.sessions.push({ token, userId: user.id, expiresAt })
  save()
  return { token, expiresAt, user: publicUser(user) }
}

export async function currentSession(authorization: string | null) {
  const actor = await readActor(authorization)
  if (!actor.user || !actor.token) throw new MockError(401, 'SESSION_EXPIRED', 'Sessão inválida.')
  const db = actor.db
  const session = db.sessions.find((item) => item.token === actor.token)
  if (!session) throw new MockError(401, 'SESSION_EXPIRED', 'Sessão inválida.')
  session.expiresAt = sessionTtl()
  save()
  return { token: session.token, expiresAt: session.expiresAt, user: actor.user }
}

export async function logoutAccount(authorization: string | null) {
  const actor = await readActor(authorization)
  if (actor.token) {
    actor.db.sessions = actor.db.sessions.filter((item) => item.token !== actor.token)
    save()
  }
}

export async function listNfts(url: string) {
  const db = await getDb()
  const scenario = getScenario()
  if (scenario === 'server-error' && db.serverErrorsLeft > 0) {
    db.serverErrorsLeft -= 1
    save()
    throw new MockError(503, 'SERVICE_UNAVAILABLE', 'O catálogo está temporariamente indisponível.', { details: { retryable: true } })
  }
  if (scenario === 'empty-catalog') {
    return { items: [], total: 0, page: 1, pageSize: 9, facets: facets(db) }
  }
  const params = new URL(url, 'http://kurio.local').searchParams
  const q = (params.get('q') ?? '').trim().toLowerCase()
  const categories = (params.get('categories') ?? '').split(',').filter(Boolean)
  const networks = (params.get('networks') ?? '').split(',').filter(Boolean)
  const priceMin = params.get('priceMin') ?? ''
  const priceMax = params.get('priceMax') ?? ''
  const sort = params.get('sort') ?? 'recent'
  const tab = params.get('tab') ?? 'all'
  const page = Math.max(1, Number(params.get('page') ?? '1') || 1)
  const pageSize = Math.min(24, Math.max(1, Number(params.get('pageSize') ?? '9') || 9))

  let items = db.nfts.filter((nft) => {
    if (tab === 'new' && !nft.isNew) return false
    if (tab === 'trending' && !nft.trending) return false
    if (categories.length && !categories.includes(nft.categoryId)) return false
    if (networks.length && !networks.includes(nft.network)) return false
    if (priceMin && cmpEth(nft.price, priceMin) < 0) return false
    if (priceMax && cmpEth(nft.price, priceMax) > 0) return false
    if (!q) return true
    const haystack = `${nft.name} ${nft.collection} ${nft.creator} ${nft.attributes.join(' ')}`.toLowerCase()
    return haystack.includes(q)
  })

  items = [...items].sort((a, b) => {
    if (sort === 'price-asc') return cmpEth(a.price, b.price)
    if (sort === 'price-desc') return cmpEth(b.price, a.price)
    if (sort === 'name') return a.name.localeCompare(b.name, 'pt-BR')
    return b.createdAt.localeCompare(a.createdAt)
  })

  const total = items.length
  const start = (page - 1) * pageSize
  return { items: items.slice(start, start + pageSize), total, page, pageSize, facets: facets(db) }
}

function facets(db: Database) {
  const prices = db.nfts.map((nft) => nft.price)
  const priceMin = prices.reduce((min, price) => (cmpEth(price, min) < 0 ? price : min), prices[0] ?? '0')
  const priceMax = prices.reduce((max, price) => (cmpEth(price, max) > 0 ? price : max), prices[0] ?? '0')
  return {
    categories: CATEGORY_FACETS,
    networks: (['ethereum', 'polygon', 'solana'] as const).map((id) => ({
      id,
      label: id === 'ethereum' ? 'Ethereum' : id === 'polygon' ? 'Polygon' : 'Solana',
      count: db.nfts.filter((nft) => nft.network === id).length,
    })),
    priceMin,
    priceMax,
  }
}

export async function featuredNfts() {
  const db = await getDb()
  return { items: db.nfts.filter((nft) => nft.rare).slice(0, 3) }
}

export async function getNft(id: string) {
  const db = await getDb()
  if (getScenario() === 'server-error' && db.serverErrorsLeft > 0) {
    db.serverErrorsLeft -= 1
    save()
    throw new MockError(503, 'SERVICE_UNAVAILABLE', 'O detalhe está temporariamente indisponível.')
  }
  return nftOrThrow(db, id)
}

export async function listFavorites(authorization: string | null) {
  const actor = await readActor(authorization)
  const userId = requireUser(actor.userId)
  const items = actor.db.favorites
    .filter((favorite) => favorite.userId === userId)
    .map((favorite) => actor.db.nfts.find((nft) => nft.id === favorite.nftId))
    .filter((nft): nft is Nft => Boolean(nft))
  return { items }
}

export async function addFavorite(authorization: string | null, nftId: string) {
  const actor = await readActor(authorization)
  const userId = requireUser(actor.userId)
  nftOrThrow(actor.db, nftId)
  if (!actor.db.favorites.some((favorite) => favorite.userId === userId && favorite.nftId === nftId)) {
    actor.db.favorites.push({ userId, nftId })
    save()
  }
}

export async function removeFavorite(authorization: string | null, nftId: string) {
  const actor = await readActor(authorization)
  const userId = requireUser(actor.userId)
  actor.db.favorites = actor.db.favorites.filter((favorite) => !(favorite.userId === userId && favorite.nftId === nftId))
  save()
}

function ownerFrom(actor: { userId: string | null }, guestId: string | null) {
  if (actor.userId) return `user:${actor.userId}`
  if (!guestId) throw new MockError(400, 'GUEST_REQUIRED', 'Identificador de visitante ausente.')
  return `guest:${guestId}`
}

export async function getCart(authorization: string | null, guestId: string | null) {
  const actor = await readActor(authorization)
  const cart = cartFor(actor.db, ownerFrom(actor, guestId))
  return presentCart(actor.db, cart, null)
}

export async function addCartItem(
  authorization: string | null,
  guestId: string | null,
  input: { nftId: string; editionId: string; quantity: number },
) {
  const actor = await readActor(authorization)
  const db = actor.db
  const nft = nftOrThrow(db, input.nftId)
  const edition = editionOf(nft, input.editionId)
  const quantity = Math.max(1, Math.floor(input.quantity))
  if (edition.available < 1) {
    throw new MockError(409, 'EDITION_UNAVAILABLE', 'Esta edição está esgotada.')
  }
  const cart = cartFor(db, ownerFrom(actor, guestId))
  const existing = cart.items.find((item) => item.nftId === nft.id && item.editionId === edition.id)
  const next = (existing?.quantity ?? 0) + quantity
  if (next > edition.available) {
    throw new MockError(409, 'QUANTITY_EXCEEDS_AVAILABILITY', `Há ${edition.available} unidade(s) disponível(is) desta edição.`, {
      details: { cart: presentCart(db, cart, null) },
    })
  }
  if (existing) existing.quantity = next
  else cart.items.push({ id: crypto.randomUUID(), nftId: nft.id, editionId: edition.id, quantity })
  save()
  return presentCart(db, cart, null)
}

export async function updateCartItem(authorization: string | null, guestId: string | null, itemId: string, quantity: number) {
  const actor = await readActor(authorization)
  const cart = cartFor(actor.db, ownerFrom(actor, guestId))
  const item = cart.items.find((entry) => entry.id === itemId)
  if (!item) throw new MockError(404, 'CART_ITEM_NOT_FOUND', 'Item não encontrado no carrinho.')
  const nft = nftOrThrow(actor.db, item.nftId)
  const edition = editionOf(nft, item.editionId)
  const next = Math.floor(quantity)
  if (next < 1) {
    cart.items = cart.items.filter((entry) => entry.id !== itemId)
  } else if (next > edition.available) {
    throw new MockError(409, 'QUANTITY_EXCEEDS_AVAILABILITY', `Há ${edition.available} unidade(s) disponível(is).`, {
      details: { cart: presentCart(actor.db, cart, null) },
    })
  } else {
    item.quantity = next
  }
  save()
  return presentCart(actor.db, cart, null)
}

export async function removeCartItem(authorization: string | null, guestId: string | null, itemId: string) {
  const actor = await readActor(authorization)
  const cart = cartFor(actor.db, ownerFrom(actor, guestId))
  cart.items = cart.items.filter((item) => item.id !== itemId)
  save()
  return presentCart(actor.db, cart, null)
}

export async function applyCoupon(authorization: string | null, guestId: string | null, code: string) {
  const actor = await readActor(authorization)
  const coupon = couponOf(code.trim())
  const cart = cartFor(actor.db, ownerFrom(actor, guestId))
  cart.couponCode = coupon?.code ?? null
  save()
  return presentCart(actor.db, cart, null)
}

export async function removeCoupon(authorization: string | null, guestId: string | null) {
  const actor = await readActor(authorization)
  const cart = cartFor(actor.db, ownerFrom(actor, guestId))
  cart.couponCode = null
  save()
  return presentCart(actor.db, cart, null)
}

export async function mergeCart(authorization: string | null, guestId: string) {
  const actor = await readActor(authorization)
  const userId = requireUser(actor.userId)
  const guest = cartFor(actor.db, `guest:${guestId}`)
  const user = cartFor(actor.db, `user:${userId}`)
  for (const item of guest.items) {
    const nft = actor.db.nfts.find((entry) => entry.id === item.nftId)
    const edition = nft?.editions.find((entry) => entry.id === item.editionId)
    if (!nft || !edition) continue
    const existing = user.items.find((entry) => entry.nftId === item.nftId && entry.editionId === item.editionId)
    const room = edition.available - (existing?.quantity ?? 0)
    const moved = Math.min(item.quantity, Math.max(room, 0))
    if (moved < 1) continue
    if (existing) existing.quantity += moved
    else user.items.push({ ...item, id: crypto.randomUUID(), quantity: moved })
  }
  if (!user.couponCode && guest.couponCode) user.couponCode = guest.couponCode
  guest.items = []
  guest.couponCode = null
  save()
  return presentCart(actor.db, user, null)
}

export async function quoteCart(authorization: string | null, guestId: string | null, input: { network?: Network | null; accept?: boolean }) {
  const actor = await readActor(authorization)
  const db = actor.db
  const cart = cartFor(db, ownerFrom(actor, guestId))
  const scenario = getScenario()
  if (scenario === 'price-change' && db.changes.length === 0 && cart.items[0]) {
    const nft = nftOrThrow(db, cart.items[0].nftId)
    nft.previousPrice = nft.price
    nft.price = nextPrice(nft.price)
    nft.version += 1
    db.changes.push({ type: 'price', nftId: nft.id, message: `O preço de ${nft.name} foi atualizado.` })
    publishNft(nft, 'price')
  }
  if (scenario === 'sold-out' && db.changes.length === 0 && cart.items[0]) {
    const nft = nftOrThrow(db, cart.items[0].nftId)
    const edition = editionOf(nft, cart.items[0].editionId)
    edition.available = 0
    nft.version += 1
    db.changes.push({ type: 'availability', nftId: nft.id, message: `A edição ${edition.label} de ${nft.name} esgotou.` })
    publishNft(nft, 'availability')
  }
  if (input.accept) {
    for (const item of [...cart.items]) {
      const nft = db.nfts.find((entry) => entry.id === item.nftId)
      const edition = nft?.editions.find((entry) => entry.id === item.editionId)
      if (!nft || !edition || edition.available < 1) {
        cart.items = cart.items.filter((entry) => entry.id !== item.id)
        continue
      }
      if (item.quantity > edition.available) item.quantity = edition.available
    }
    db.changes = []
  }
  save()
  return presentCart(db, cart, input.network ?? null)
}

function nextPrice(price: string) {
  const [whole, fraction = '00'] = price.split('.')
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0').slice(0, 2))
  const bumped = Math.round(cents * 1.1)
  return `${Math.floor(bumped / 100)}.${String(bumped % 100).padStart(2, '0')}`
}

export async function createOrder(
  authorization: string | null,
  input: {
    quoteVersion: string
    network: Network
    walletId: string
    collectorName: string
    email: string
    ensName: string | null
    idempotencyKey: string
    bodyHash: string
  },
) {
  const actor = await readActor(authorization)
  const userId = requireUser(actor.userId)
  const db = actor.db
  const existing = db.idempotency.find((record) => record.key === input.idempotencyKey && record.userId === userId)
  if (existing && existing.hash !== input.bodyHash) {
    throw new MockError(409, 'IDEMPOTENCY_KEY_REUSED', 'Esta tentativa já foi usada com outro conteúdo.')
  }
  if (existing) {
    const order = db.orders.find((item) => item.id === existing.orderId)
    if (!order) throw new MockError(404, 'ORDER_NOT_FOUND', 'Pedido não encontrado.')
    if (!existing.settlementScheduled) scheduleSettlement(order.id)
    return { order, created: false }
  }

  const connection = db.connections.find((item) => item.userId === userId)?.connection
  if (!connection || connection.status !== 'connected' || connection.walletId !== input.walletId) {
    throw new MockError(409, 'WALLET_NOT_CONNECTED', 'Conecte a carteira selecionada antes de confirmar.')
  }
  const cart = cartFor(db, `user:${userId}`)
  const quote = presentCart(db, cart, input.network)
  if (quote.items.length === 0) throw new MockError(422, 'CART_EMPTY', 'O carrinho está vazio.')
  if (db.changes.length > 0 || quote.quoteVersion !== input.quoteVersion) {
    throw new MockError(409, 'QUOTE_STALE', 'A cotação mudou. Atualize os valores antes de confirmar.', {
      details: { quote },
    })
  }
  for (const item of quote.items) {
    if (item.quantity > item.available) {
      throw new MockError(409, 'EDITION_UNAVAILABLE', 'Uma edição do carrinho não está mais disponível.', { details: { quote } })
    }
  }

  const order: Order = {
    id: `ord_${crypto.randomUUID().slice(0, 8)}`,
    status: 'pending',
    items: quote.items.map((item) => ({
      nftId: item.nftId,
      name: item.name,
      image: item.image,
      editionId: item.editionId,
      editionLabel: item.editionLabel,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      lineTotal: item.lineTotal,
    })),
    pricing: quote.pricing,
    couponCode: quote.coupon?.code ?? null,
    walletAddress: connection.address ?? '',
    network: input.network,
    collectorName: input.collectorName,
    email: input.email,
    ensName: input.ensName,
    transactionHash: null,
    declineReason: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    quoteVersion: quote.quoteVersion,
  }
  db.orders.push(order)
  db.idempotency.push({
    key: input.idempotencyKey,
    userId,
    hash: input.bodyHash,
    orderId: order.id,
    respondedOnce: false,
    settlementScheduled: false,
  })
  save()

  if (getScenario() === 'order-timeout') {
    const record = db.idempotency.find((item) => item.orderId === order.id)
    if (record && !record.respondedOnce) {
      record.respondedOnce = true
      save()
      await new Promise((resolve) => window.setTimeout(resolve, 10000))
    }
  }
  scheduleSettlement(order.id)
  return { order, created: true }
}

function scheduleSettlement(orderId: string) {
  const db = memory
  if (!db) return
  const record = db.idempotency.find((item) => item.orderId === orderId)
  if (record?.settlementScheduled) return
  if (record) record.settlementScheduled = true
  save()
  window.setTimeout(() => {
    settleOrder(orderId)
  }, 1200)
}

function settleOrder(orderId: string) {
  const db = memory
  if (!db) return
  const order = db.orders.find((item) => item.id === orderId)
  if (!order || order.status !== 'pending') return
  const declined = getScenario() === 'payment-declined'
  if (declined) {
    order.status = 'declined'
    order.declineReason = 'A rede recusou a transação simulada. Nenhum item foi debitado.'
    order.updatedAt = new Date().toISOString()
    save()
    publishOrder(order)
    return
  }
  for (const item of order.items) {
    const nft = db.nfts.find((entry) => entry.id === item.nftId)
    const edition = nft?.editions.find((entry) => entry.id === item.editionId)
    if (!nft || !edition || edition.available < item.quantity) {
      order.status = 'declined'
      order.declineReason = 'A disponibilidade mudou antes da confirmação. O carrinho foi preservado.'
      order.updatedAt = new Date().toISOString()
      save()
      publishOrder(order)
      return
    }
  }
  const user = db.users.find((entry) => entry.email === order.email)
  const cart = user ? cartFor(db, `user:${user.id}`) : null
  for (const item of order.items) {
    const nft = db.nfts.find((entry) => entry.id === item.nftId)
    const edition = nft?.editions.find((entry) => entry.id === item.editionId)
    if (!nft || !edition) continue
    edition.available -= item.quantity
    nft.version += 1
    publishNft(nft, 'sold')
    if (cart) {
      const line = cart.items.find((entry) => entry.nftId === item.nftId && entry.editionId === item.editionId)
      if (line) {
        line.quantity -= item.quantity
        if (line.quantity <= 0) cart.items = cart.items.filter((entry) => entry.id !== line.id)
      }
    }
  }
  order.status = 'confirmed'
  order.transactionHash = `0x${crypto.randomUUID().replaceAll('-', '')}${crypto.randomUUID().replaceAll('-', '').slice(0, 32)}`.slice(0, 66)
  order.updatedAt = new Date().toISOString()
  db.changes = []
  save()
  publishOrder(order)
}

export async function listOrders(authorization: string | null) {
  const actor = await readActor(authorization)
  const userId = requireUser(actor.userId)
  const user = actor.db.users.find((item) => item.id === userId)
  const items = actor.db.orders.filter((order) => order.email === user?.email)
  return { items }
}

export async function getOrder(authorization: string | null, orderId: string) {
  const actor = await readActor(authorization)
  const userId = requireUser(actor.userId)
  const user = actor.db.users.find((item) => item.id === userId)
  const order = actor.db.orders.find((item) => item.id === orderId)
  if (!order) throw new MockError(404, 'ORDER_NOT_FOUND', 'Pedido não encontrado.')
  if (order.email !== user?.email) throw new MockError(403, 'FORBIDDEN', 'Este pedido pertence a outra conta.')
  return order
}

export async function updateProfile(
  authorization: string | null,
  input: { displayName: string; username: string; email: string; bio: string; ensName: string | null },
) {
  const actor = await readActor(authorization)
  const userId = requireUser(actor.userId)
  const user = actor.db.users.find((item) => item.id === userId)
  if (!user) throw new MockError(404, 'USER_NOT_FOUND', 'Conta não encontrada.')
  const email = input.email.trim().toLowerCase()
  const username = input.username.trim().toLowerCase()
  if (actor.db.users.some((item) => item.email === email && item.id !== userId)) {
    throw new MockError(409, 'EMAIL_TAKEN', 'Este e-mail já está em uso.', { fieldErrors: { email: 'E-mail já cadastrado.' } })
  }
  if (actor.db.users.some((item) => item.username === username && item.id !== userId)) {
    throw new MockError(409, 'USERNAME_TAKEN', 'Este usuário já está em uso.', { fieldErrors: { username: 'Usuário já cadastrado.' } })
  }
  user.displayName = input.displayName.trim()
  user.username = username
  user.email = email
  user.bio = input.bio
  user.ensName = input.ensName
  save()
  return publicUser(user)
}

export async function updateAvatar(authorization: string | null, avatarUrl: string | null) {
  const actor = await readActor(authorization)
  const userId = requireUser(actor.userId)
  const user = actor.db.users.find((item) => item.id === userId)
  if (!user) throw new MockError(404, 'USER_NOT_FOUND', 'Conta não encontrada.')
  if (avatarUrl && avatarUrl.length > 700_000) {
    throw new MockError(422, 'AVATAR_TOO_LARGE', 'A imagem precisa ter no máximo 512 KB.')
  }
  user.avatarUrl = avatarUrl
  save()
  return { avatarUrl: user.avatarUrl }
}

export async function changePassword(authorization: string | null, currentPassword: string, nextPassword: string) {
  const actor = await readActor(authorization)
  const userId = requireUser(actor.userId)
  const user = actor.db.users.find((item) => item.id === userId)
  if (!user) throw new MockError(404, 'USER_NOT_FOUND', 'Conta não encontrada.')
  if (user.passwordHash !== (await sha256(currentPassword))) {
    throw new MockError(422, 'CURRENT_PASSWORD_INVALID', 'A senha atual não confere.', {
      fieldErrors: { currentPassword: 'Senha atual incorreta.' },
    })
  }
  user.passwordHash = await sha256(nextPassword)
  save()
}

export async function listWallets(authorization: string | null) {
  const actor = await readActor(authorization)
  const userId = requireUser(actor.userId)
  return { items: actor.db.wallets.filter((wallet) => wallet.userId === userId).map(stripWallet) }
}

function stripWallet(wallet: Wallet & { userId: string }): Wallet {
  return {
    id: wallet.id,
    role: wallet.role,
    provider: wallet.provider,
    label: wallet.label,
    address: wallet.address,
    network: wallet.network,
  }
}

export async function saveWallet(
  authorization: string | null,
  input: { role: Wallet['role']; provider: WalletProvider; label: string; address: string; network: Network },
) {
  const actor = await readActor(authorization)
  const userId = requireUser(actor.userId)
  const existing = actor.db.wallets.find((wallet) => wallet.userId === userId && wallet.role === input.role)
  if (existing) {
    existing.provider = input.provider
    existing.label = input.label.trim()
    existing.address = input.address
    existing.network = input.network
    save()
    return stripWallet(existing)
  }
  const wallet = { id: crypto.randomUUID(), userId, ...input, label: input.label.trim() }
  actor.db.wallets.push(wallet)
  save()
  return stripWallet(wallet)
}

export async function removeWallet(authorization: string | null, walletId: string) {
  const actor = await readActor(authorization)
  const userId = requireUser(actor.userId)
  const wallet = actor.db.wallets.find((item) => item.id === walletId && item.userId === userId)
  if (!wallet) throw new MockError(404, 'WALLET_NOT_FOUND', 'Carteira não encontrada.')
  if (wallet.role === 'primary' && actor.db.wallets.some((item) => item.userId === userId && item.role === 'secondary')) {
    throw new MockError(409, 'PRIMARY_WALLET_REQUIRED', 'Remova a carteira secundária antes da principal.')
  }
  actor.db.wallets = actor.db.wallets.filter((item) => item.id !== walletId)
  save()
}

export async function connectWallet(authorization: string | null, walletId: string, network: Network) {
  const actor = await readActor(authorization)
  const userId = requireUser(actor.userId)
  if (getScenario() === 'wallet-rejected') {
    throw new MockError(409, 'WALLET_CONNECTION_REJECTED', 'A carteira recusou a conexão simulada.')
  }
  const wallet = actor.db.wallets.find((item) => item.id === walletId && item.userId === userId)
  if (!wallet) throw new MockError(404, 'WALLET_NOT_FOUND', 'Cadastre uma carteira antes de conectar.')
  const connection: WalletConnection = {
    status: 'connected',
    walletId: wallet.id,
    address: wallet.address,
    network,
    provider: wallet.provider,
  }
  const current = actor.db.connections.find((item) => item.userId === userId)
  if (current) current.connection = connection
  else actor.db.connections.push({ userId, connection })
  save()
  return connection
}

export async function disconnectWallet(authorization: string | null) {
  const actor = await readActor(authorization)
  const userId = requireUser(actor.userId)
  const current = actor.db.connections.find((item) => item.userId === userId)
  const connection: WalletConnection = {
    status: 'disconnected',
    walletId: current?.connection.walletId ?? null,
    address: null,
    network: null,
    provider: current?.connection.provider ?? null,
  }
  if (current) current.connection = connection
  else actor.db.connections.push({ userId, connection })
  save()
  return connection
}

export async function getConnection(authorization: string | null) {
  const actor = await readActor(authorization)
  const userId = requireUser(actor.userId)
  return (
    actor.db.connections.find((item) => item.userId === userId)?.connection ?? {
      status: 'disconnected' as const,
      walletId: null,
      address: null,
      network: null,
      provider: null,
    }
  )
}

export async function bumpFirstCartPrice() {
  const db = await getDb()
  const cart = db.carts.find((item) => item.items.length > 0)
  const targetId = cart?.items[0]?.nftId ?? db.nfts[0]?.id
  if (!targetId) return null
  const nft = nftOrThrow(db, targetId)
  nft.previousPrice = nft.price
  nft.price = nextPrice(nft.price)
  nft.version += 1
  db.changes.push({ type: 'price', nftId: nft.id, message: `O preço de ${nft.name} mudou em tempo real.` })
  save()
  publishNft(nft, 'price')
  return nft
}

export async function emitDuplicateNftEvent() {
  const db = await getDb()
  const nft = db.nfts[0]
  if (!nft) return
  const envelope = {
    id: 'evt_duplicate_fixed',
    type: 'nft.updated' as const,
    resource: { type: 'nft' as const, id: nft.id },
    version: nft.version,
    occurredAt: new Date().toISOString(),
    userId: null,
    payload: { nftId: nft.id, price: nft.price, previousPrice: nft.previousPrice, editions: nft.editions, reason: 'duplicate' },
  }
  realtimeBus.publish({ event: 'nft.updated', userId: null, envelope })
  realtimeBus.publish({ event: 'nft.updated', userId: null, envelope })
}

export async function emitStaleNftEvent() {
  const db = await getDb()
  const nft = db.nfts[0]
  if (!nft) return
  realtimeBus.publish({
    event: 'nft.updated',
    userId: null,
    envelope: {
      id: crypto.randomUUID(),
      type: 'nft.updated',
      resource: { type: 'nft', id: nft.id },
      version: Math.max(0, nft.version - 5),
      occurredAt: new Date(Date.now() - 60_000).toISOString(),
      userId: null,
      payload: {
        nftId: nft.id,
        price: '0.01',
        previousPrice: nft.price,
        editions: nft.editions,
        reason: 'stale',
      },
    },
  })
}

export function resync(userId: string | null) {
  realtimeBus.publish({
    event: 'realtime.resync',
    userId,
    envelope: { reason: 'reconnected', userId },
  })
}

export function debugState() {
  const db = memory
  return {
    orders: db?.orders ?? [],
    carts: db?.carts ?? [],
    nfts: db?.nfts.map((nft) => ({ id: nft.id, price: nft.price, version: nft.version, editions: nft.editions })) ?? [],
    changes: db?.changes ?? [],
  }
}

export type { Pricing }
