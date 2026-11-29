const ARTS = [
  '/images/nfts/emerald-ape.jpg',
  '/images/nfts/sage-nomad.jpg',
  '/images/nfts/violet-nomad.jpg',
  '/images/nfts/golden-beat.jpg',
] as const

const PRIMARY = new Set([
  'nft_emerald_ape_042',
  'nft_sage_nomad_009',
  'nft_neon_vessel_552',
  'nft_cosmic_bloom_118',
])

export function editionIndexFromId(editionId: string) {
  if (editionId.endsWith('-10')) return 1
  if (editionId.endsWith('-50')) return 2
  return 0
}

function artFilter(seed: string) {
  let hash = 0
  for (let index = 0; index < seed.length; index += 1) hash = (hash * 33 + seed.charCodeAt(index)) >>> 0
  const hue = hash % 280
  const saturate = 95 + (hash % 45)
  return `hue-rotate(${hue}deg) saturate(${saturate}%)`
}

function editionArt(image: string, editionIndex: number) {
  const base = Math.max(0, ARTS.indexOf(image as (typeof ARTS)[number]))
  return ARTS[(base + editionIndex) % ARTS.length] ?? image
}

export function nftLook(nftId: string, image: string, editionId?: string) {
  const editionIndex = editionId ? editionIndexFromId(editionId) : 0
  if (editionIndex === 0 && PRIMARY.has(nftId)) return { src: image, filter: 'none' }
  return {
    src: editionArt(image, editionIndex),
    filter: artFilter(editionIndex === 0 ? nftId : editionId ?? nftId),
  }
}
