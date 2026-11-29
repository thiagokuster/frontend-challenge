import { z } from 'zod'

export const networkSchema = z.enum(['ethereum', 'polygon', 'solana'])
export const walletProviderSchema = z.enum(['metamask', 'walletconnect', 'coinbase'])
export const walletRoleSchema = z.enum(['primary', 'secondary'])
export const orderStatusSchema = z.enum(['pending', 'confirmed', 'declined'])

export const userSchema = z.object({
  id: z.string(),
  email: z.string(),
  username: z.string(),
  displayName: z.string(),
  bio: z.string(),
  avatarUrl: z.string().nullable(),
  ensName: z.string().nullable(),
})

export const authResponseSchema = z.object({
  token: z.string(),
  expiresAt: z.string(),
  user: userSchema,
})

export const editionSchema = z.object({
  id: z.string(),
  label: z.string(),
  total: z.number().int(),
  available: z.number().int(),
})

export const nftSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  image: z.string(),
  categoryId: z.string(),
  categoryLabel: z.string(),
  network: networkSchema,
  price: z.string(),
  previousPrice: z.string().nullable(),
  creator: z.string(),
  collection: z.string(),
  tokenId: z.string(),
  rare: z.boolean(),
  isNew: z.boolean(),
  trending: z.boolean(),
  rating: z.number(),
  reviewCount: z.number().int(),
  attributes: z.array(z.string()),
  editions: z.array(editionSchema),
  contract: z.string(),
  copyright: z.string(),
  version: z.number().int(),
  createdAt: z.string(),
})

export const facetSchema = z.object({
  id: z.string(),
  label: z.string(),
  count: z.number().int(),
})

export const nftListSchema = z.object({
  items: z.array(nftSchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
  facets: z.object({
    categories: z.array(facetSchema),
    networks: z.array(facetSchema),
    priceMin: z.string(),
    priceMax: z.string(),
  }),
})

export const featuredSchema = z.object({
  items: z.array(nftSchema),
})

export const pricingSchema = z.object({
  subtotal: z.string(),
  discount: z.string(),
  networkFee: z.string(),
  total: z.string(),
})

export const cartItemSchema = z.object({
  id: z.string(),
  nftId: z.string(),
  name: z.string(),
  image: z.string(),
  editionId: z.string(),
  editionLabel: z.string(),
  tokenId: z.string(),
  quantity: z.number().int(),
  available: z.number().int(),
  unitPrice: z.string(),
  previousPrice: z.string().nullable(),
  network: networkSchema,
  lineTotal: z.string(),
})

export const couponSchema = z.object({
  code: z.string(),
  percent: z.number(),
})

export const cartSchema = z.object({
  ownerKey: z.string(),
  items: z.array(cartItemSchema),
  coupon: couponSchema.nullable(),
  pricing: pricingSchema,
  version: z.string(),
})

export const quoteChangeSchema = z.object({
  type: z.enum(['price', 'availability', 'coupon']),
  nftId: z.string().nullable(),
  message: z.string(),
})

export const quoteSchema = cartSchema.extend({
  network: networkSchema.nullable(),
  changes: z.array(quoteChangeSchema),
  quoteVersion: z.string(),
})

export const orderItemSchema = z.object({
  nftId: z.string(),
  name: z.string(),
  image: z.string(),
  editionId: z.string(),
  editionLabel: z.string(),
  quantity: z.number().int(),
  unitPrice: z.string(),
  lineTotal: z.string(),
})

export const orderSchema = z.object({
  id: z.string(),
  status: orderStatusSchema,
  items: z.array(orderItemSchema),
  pricing: pricingSchema,
  couponCode: z.string().nullable(),
  walletAddress: z.string(),
  network: networkSchema,
  collectorName: z.string(),
  email: z.string(),
  ensName: z.string().nullable(),
  transactionHash: z.string().nullable(),
  declineReason: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  quoteVersion: z.string(),
})

export const walletSchema = z.object({
  id: z.string(),
  role: walletRoleSchema,
  provider: walletProviderSchema,
  label: z.string(),
  address: z.string(),
  network: networkSchema,
})

export const connectionSchema = z.object({
  status: z.enum(['connected', 'disconnected']),
  walletId: z.string().nullable(),
  address: z.string().nullable(),
  network: networkSchema.nullable(),
  provider: walletProviderSchema.nullable(),
})

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    fieldErrors: z.record(z.string(), z.string()).optional(),
    details: z.unknown().optional(),
    retryable: z.boolean().optional(),
  }),
})

export const loginSchema = z.object({
  email: z.email('Informe um e-mail válido.'),
  password: z.string().min(1, 'Informe a senha.'),
})

export const registerSchema = z
  .object({
    displayName: z.string().trim().min(2, 'Informe o nome do colecionador.'),
    username: z
      .string()
      .trim()
      .min(3, 'O usuário precisa ter ao menos 3 caracteres.')
      .regex(/^[a-z0-9_]+$/, 'Use apenas letras minúsculas, números e _.'),
    email: z.email('Informe um e-mail válido.'),
    password: z
      .string()
      .min(8, 'A senha precisa ter ao menos 8 caracteres.')
      .regex(/[a-z]/, 'Inclua uma letra minúscula.')
      .regex(/[A-Z]/, 'Inclua uma letra maiúscula.')
      .regex(/[0-9]/, 'Inclua um número.'),
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ['confirmPassword'],
    message: 'As senhas não coincidem.',
  })

export const profileSchema = z.object({
  displayName: z.string().trim().min(2, 'Informe o nome.'),
  username: z
    .string()
    .trim()
    .min(3, 'O usuário precisa ter ao menos 3 caracteres.')
    .regex(/^[a-z0-9_]+$/, 'Use apenas letras minúsculas, números e _.'),
  email: z.email('Informe um e-mail válido.'),
  bio: z.string().max(280, 'A bio pode ter no máximo 280 caracteres.'),
  ensName: z
    .string()
    .trim()
    .refine((value) => value === '' || /^[a-z0-9-]{3,32}$/.test(value), 'Use 3 a 32 caracteres: letras, números e hífen.'),
})

export const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Informe a senha atual.'),
    nextPassword: z
      .string()
      .min(8, 'A senha precisa ter ao menos 8 caracteres.')
      .regex(/[a-z]/, 'Inclua uma letra minúscula.')
      .regex(/[A-Z]/, 'Inclua uma letra maiúscula.')
      .regex(/[0-9]/, 'Inclua um número.'),
    confirmPassword: z.string(),
  })
  .refine((value) => value.nextPassword === value.confirmPassword, {
    path: ['confirmPassword'],
    message: 'As senhas não coincidem.',
  })

export const walletFormSchema = z.object({
  role: walletRoleSchema,
  provider: walletProviderSchema,
  label: z.string().trim().min(2, 'Dê um nome à carteira.'),
  address: z.string().trim().regex(/^0x[a-fA-F0-9]{40}$/, 'Informe um endereço 0x com 40 caracteres hexadecimais.'),
  network: networkSchema,
})

export const checkoutSchema = z.object({
  collectorName: z.string().trim().min(2, 'Informe o nome do colecionador.'),
  email: z.email('Informe um e-mail válido.'),
  ensName: z
    .string()
    .trim()
    .refine((value) => value === '' || /^[a-z0-9-]{3,32}$/.test(value), 'Nome ENS inválido.'),
  walletId: z.string().min(1, 'Selecione uma carteira.'),
  network: networkSchema,
})

export const eventEnvelopeSchema = z.object({
  id: z.string(),
  type: z.enum(['nft.updated', 'order.updated']),
  resource: z.object({
    type: z.enum(['nft', 'order']),
    id: z.string(),
  }),
  version: z.number().int(),
  occurredAt: z.string(),
  userId: z.string().nullable(),
  payload: z.unknown(),
})

export type User = z.infer<typeof userSchema>
export type AuthResponse = z.infer<typeof authResponseSchema>
export type Nft = z.infer<typeof nftSchema>
export type NftEdition = z.infer<typeof editionSchema>
export type NftList = z.infer<typeof nftListSchema>
export type Cart = z.infer<typeof cartSchema>
export type CartItem = z.infer<typeof cartItemSchema>
export type Quote = z.infer<typeof quoteSchema>
export type QuoteChange = z.infer<typeof quoteChangeSchema>
export type Order = z.infer<typeof orderSchema>
export type Wallet = z.infer<typeof walletSchema>
export type WalletConnection = z.infer<typeof connectionSchema>
export type Pricing = z.infer<typeof pricingSchema>
export type EventEnvelope = z.infer<typeof eventEnvelopeSchema>
export type Network = z.infer<typeof networkSchema>
export type WalletProvider = z.infer<typeof walletProviderSchema>
