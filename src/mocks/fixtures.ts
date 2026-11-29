import type { Nft, Wallet } from '@/shared/contracts/schemas'

const ARTS = [
  '/images/nfts/emerald-ape.jpg',
  '/images/nfts/sage-nomad.jpg',
  '/images/nfts/violet-nomad.jpg',
  '/images/nfts/golden-beat.jpg',
] as const

const CATEGORIES = [
  { id: 'arte-digital', label: 'Arte digital', count: 5 },
  { id: 'fotografia', label: 'Fotografia', count: 4 },
  { id: 'musica', label: 'Música', count: 6 },
  { id: 'arte-3d', label: 'Arte 3D', count: 4 },
  { id: 'colecionaveis', label: 'Colecionáveis', count: 4 },
  { id: 'generativa', label: 'Generativa', count: 4 },
  { id: 'jogos', label: 'Jogos', count: 3 },
  { id: 'assinaturas', label: 'Assinaturas', count: 3 },
  { id: 'utilidade', label: 'Utilidade', count: 3 },
] as const

const NAMES = [
  'Emerald Ape #042',
  'Sage Nomad #009',
  'Neon Vessel #552',
  'Cosmic Bloom #118',
  'Violet Nomad #314',
  'Ivory Baron #088',
  'Golden Beat #207',
  'Golden Frequency #071',
  'Golden Signal #160',
  'Amber Drift #203',
  'Jade Monarch #019',
  'Crimson Ape #233',
  'Emerald Scout #311',
  'Tidal Ape #150',
  'Aurora Ape #500',
  'Canopy Ape #271',
  'Marble Oracle #014',
  'Solar Drum #088',
  'Pixel Relic #404',
  'Night Market #017',
  'Copper Lens #256',
  'Velvet Circuit #090',
  'Harbor Echo #333',
  'Lumen Grove #012',
  'Obsidian Beat #441',
  'Saffron Ape #077',
  'Iris Signal #128',
  'Bronze Relic #019',
  'Opal Current #260',
  'Cedar Nomad #305',
  'Quartz Ape #018',
  'Indigo Vessel #090',
  'Moss Baron #222',
  'Pearl Frequency #011',
  'Ruby Scout #404',
  'Cobalt Bloom #073',
]

const CREATORS = ['Nova Sato', 'Leo Braga', 'Mina Costa', 'Caio Neri']
const COLLECTIONS = ['Kurio Apes', 'Diário da Cunhagem', 'Genesis Atelier', 'Rede Lenta']

function categoryAt(index: number) {
  let cursor = 0
  for (const category of CATEGORIES) {
    cursor += category.count
    if (index < cursor) return category
  }
  return CATEGORIES[0]
}

function networkAt(index: number): Nft['network'] {
  if (index < 15) return 'ethereum'
  if (index < 26) return 'polygon'
  return 'solana'
}

function priceAt(index: number): string {
  const prices = ['1.19', '1.69', '1.99', '1.29', '1.39', '1.79', '0.99', '0.59', '0.39', '0.45', '3.15', '0.75']
  return prices[index % prices.length] ?? '0.80'
}

export function createCatalog(): Nft[] {
  return NAMES.map((name, index) => {
    const category = categoryAt(index)
    const id = `nft_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')}`
    const scarce = index === 19
    const price = priceAt(index)
    return {
      id,
      name,
      description: `${name} é uma obra digital da coleção ${COLLECTIONS[index % COLLECTIONS.length]}. Cada atributo fica nos metadados do token, com procedência verificada e arte desbloqueável para colecionadores.`,
      image: ARTS[index % ARTS.length] ?? ARTS[0],
      categoryId: category.id,
      categoryLabel: category.label,
      network: networkAt(index),
      price,
      previousPrice: index % 5 === 2 ? (Number(price) + 0.3).toFixed(2) : null,
      creator: CREATORS[index % CREATORS.length] ?? 'Nova Sato',
      collection: COLLECTIONS[index % COLLECTIONS.length] ?? 'Kurio Apes',
      tokenId: `#${String(index + 1).padStart(4, '0')}`,
      rare: index % 3 === 0,
      isNew: index < 8,
      trending: index % 4 === 1,
      rating: 4 + (index % 2) * 0.5,
      reviewCount: 8 + (index % 12),
      attributes: [category.label, index % 2 === 0 ? 'Óculos' : 'Retrato', index % 3 === 0 ? 'Raro' : 'Aberto'],
      editions: [
        { id: `${id}-1`, label: '1/1', total: 1, available: scarce ? 0 : 1 },
        { id: `${id}-10`, label: '1/10', total: 10, available: scarce ? 0 : 4 + (index % 5) },
        { id: `${id}-50`, label: '1/50', total: 50, available: 10 + (index % 15) },
      ],
      contract: '0x7A42c19E8b04d1a6f0c2e55b91d0a44e19c8a1d2',
      copyright: `${CREATORS[index % CREATORS.length]} recebe 5% de direitos autorais nas vendas secundárias.`,
      version: 1,
      createdAt: new Date(Date.UTC(2026, 8, 28 - index, 12, 0, 0)).toISOString(),
    }
  })
}

export const CATEGORY_FACETS = CATEGORIES.map((category) => ({
  id: category.id,
  label: category.label,
  count: category.count,
}))

export function createAnaWallets(): Wallet[] {
  return [
    {
      id: 'wallet_ana_primary',
      role: 'primary',
      provider: 'metamask',
      label: 'Carteira principal',
      address: '0x7A42c19E8b04d1a6f0c2e55b91d0a44e19c8a1d2',
      network: 'ethereum',
    },
    {
      id: 'wallet_ana_secondary',
      role: 'secondary',
      provider: 'walletconnect',
      label: 'Carteira secundária',
      address: '0x91d0a44e19c8a1d27A42c19E8b04d1a6f0c2e55b',
      network: 'polygon',
    },
  ]
}

export const COUPONS = [
  { code: 'KURIO10', percent: 10, expiresAt: '2027-12-31T00:00:00.000Z' },
  { code: 'LANCAMENTO5', percent: 5, expiresAt: '2027-12-31T00:00:00.000Z' },
  { code: 'EXPIRADO20', percent: 20, expiresAt: '2024-01-01T00:00:00.000Z' },
]
