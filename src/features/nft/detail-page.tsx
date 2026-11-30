import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { ApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/keys'
import { fetchNft, fetchNfts } from '@/shared/api/resources'
import { NftCard } from '@/features/catalog/nft-card'
import { useCartMutations } from '@/features/cart/use-cart'
import { useFavoriteToggle } from '@/features/favorites/use-favorites'
import { nftLook } from '@/shared/lib/artwork'
import { formatEth } from '@/shared/lib/money'
import { NETWORK_LABEL } from '@/shared/lib/pricing'
import { Button } from '@/shared/ui/button'
import { ErrorState, Skeleton } from '@/shared/ui/feedback'
import { cn } from '@/shared/lib/cn'
import { toast } from 'sonner'
import { LcpSlot } from '@/shared/ui/lcp-image'
import { MarketLink } from '@/shared/ui/market-link'

function DetailBreadcrumb() {
  return (
    <nav aria-label="Trilha" className="text-sm text-secondary">
      <Link to="/" className="hover:text-foreground">Início</Link>
      <span aria-hidden="true"> / </span>
      <MarketLink className="hover:text-foreground">Mercado</MarketLink>
    </nav>
  )
}

export function DetailPage() {
  const { nftId } = useParams({ from: '/nfts/$nftId' })
  const navigate = useNavigate()
  const query = useQuery({ queryKey: queryKeys.nft(nftId), queryFn: ({ signal }) => fetchNft(nftId, signal) })
  const favorites = useFavoriteToggle()
  const cart = useCartMutations()
  const [editionId, setEditionId] = useState<string | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [tab, setTab] = useState<'details' | 'reviews'>('details')

  if (query.isPending) {
    return (
      <article className="grid gap-8" aria-busy="true">
        <DetailBreadcrumb />
        <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            {nftId === 'nft_emerald_ape_042' ? (
              <LcpSlot
                src="/images/nfts/emerald-ape.jpg"
                alt="Emerald Ape #042"
                width={800}
                height={800}
                className="aspect-square w-full rounded-2xl object-cover"
              />
            ) : (
              <Skeleton className="aspect-square w-full" />
            )}
          </div>
          <div className="grid content-start gap-3">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-6 w-1/3" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>
      </article>
    )
  }

  if (query.isError) {
    const missing = query.error instanceof ApiError && query.error.status === 404
    return (
      <ErrorState
        title={missing ? 'NFT não encontrado' : 'Não foi possível abrir o NFT'}
        description={missing ? 'O identificador não existe no catálogo simulado.' : query.error.message}
        onRetry={missing ? undefined : () => void query.refetch()}
      />
    )
  }

  const nft = query.data
  const edition = nft.editions.find((item) => item.id === (editionId ?? nft.editions.find((entry) => entry.available > 0)?.id)) ?? nft.editions[0]
  const look = nftLook(nft.id, nft.image, edition?.id)
  const soldOut = !edition || edition.available < 1

  return (
    <article className="grid gap-8">
      <DetailBreadcrumb />
      <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="grid min-w-0 grid-cols-[72px_1fr] gap-3">
          <div className="grid content-start gap-3">
            {nft.editions.map((item) => {
              const thumb = nftLook(nft.id, nft.image, item.id)
              const selected = item.id === edition?.id
              return (
                <button key={item.id} type="button" aria-label={`Edição ${item.label}`} aria-pressed={selected} className={cn('overflow-hidden rounded-lg border', selected ? 'border-primary' : 'border-transparent')} onClick={() => { setEditionId(item.id); setQuantity(1) }}>
                  <img src={thumb.src} alt="" width={72} height={72} loading="lazy" className="aspect-square w-full object-cover" style={{ filter: thumb.filter }} />
                </button>
              )
            })}
          </div>
          <div>
            <div className="overflow-hidden rounded-2xl" data-edition={edition?.label}>
              {look.filter === 'none' ? (
                <LcpSlot src={look.src} alt={nft.name} width={800} height={800} className="aspect-square w-full object-cover" />
              ) : (
                <img src={look.src} alt={nft.name} width={800} height={800} className="aspect-square w-full object-cover" style={{ filter: look.filter }} />
              )}
            </div>
            <p className="mt-2 text-xs text-secondary">A arte muda conforme a edição escolhida.</p>
          </div>
        </div>
        <div>
          <h1 className="text-3xl font-bold">{nft.name}</h1>
          <p className="mt-3 text-2xl font-bold text-primary">{formatEth(nft.price)}</p>
          <p className="mt-2 text-sm text-primary" aria-label={`${Math.min(5, Math.max(1, Math.round(nft.reviewCount / 4)))} de 5 estrelas`}>
            {'★'.repeat(Math.min(5, Math.max(1, Math.round(nft.reviewCount / 4))))}
            {'☆'.repeat(5 - Math.min(5, Math.max(1, Math.round(nft.reviewCount / 4))))}
            <span className="ml-2 text-text-secondary">{nft.reviewCount} avaliações de colecionadores</span>
          </p>
          {nft.previousPrice ? (
            <p className="text-sm text-secondary">
              <span className="sr-only">Preço anterior: </span>
              {formatEth(nft.previousPrice)}
            </p>
          ) : null}
          <h2 className="mt-5 text-sm font-bold">Sobre este NFT</h2>
          <p className="mt-2 text-sm leading-6 text-text-secondary">{nft.description}</p>
          <p className="mt-4 flex flex-wrap items-center gap-3 text-sm">
            <span>Compartilhar</span>
            {['in', 'e-mail', 'x'].map((channel) => (
              <button key={channel} type="button" className="text-primary" onClick={() => toast.message('Compartilhamento simulado', { description: channel })}>
                {channel}
              </button>
            ))}
          </p>
          <fieldset className="mt-6">
            <legend className="text-sm font-bold">Edição</legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {nft.editions.map((item) => {
                const selected = item.id === edition?.id
                const disabled = item.available < 1
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={disabled}
                    aria-pressed={selected}
                    className={cn('rounded-full border px-3 py-2 text-sm', selected ? 'border-primary text-primary' : 'border-line text-secondary', disabled && 'opacity-40')}
                    onClick={() => {
                      setEditionId(item.id)
                      setQuantity(1)
                    }}
                  >
                    {item.label}
                    {disabled ? ' esgotada' : ''}
                  </button>
                )
              })}
            </div>
          </fieldset>
          <div className="mt-5 flex items-center gap-3">
            <span className="text-sm" id="qty-label">Quantidade</span>
            <div className="flex items-center gap-1" role="group" aria-labelledby="qty-label">
              <button type="button" className="grid size-10 place-items-center rounded-full border border-line disabled:cursor-not-allowed disabled:opacity-40" aria-label="Diminuir quantidade" disabled={quantity <= 1} onClick={() => setQuantity((value) => Math.max(1, value - 1))}>−</button>
              <span className="w-8 text-center" aria-live="polite">{quantity}</span>
              <button
                type="button"
                className="grid size-10 place-items-center rounded-full border border-line"
                aria-label="Aumentar quantidade"
                onClick={() => {
                  if (!edition || quantity >= edition.available) {
                    toast.message(`O limite desta edição é ${edition?.available ?? 0}.`)
                    return
                  }
                  setQuantity((value) => value + 1)
                }}
              >
                +
              </button>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              disabled={soldOut || cart.add.isPending}
              onClick={() => {
                if (!edition) return
                cart.add.mutate(
                  { nftId: nft.id, editionId: edition.id, quantity },
                  { onSuccess: () => void navigate({ to: '/cart' }), onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Não foi possível comprar.') },
                )
              }}
            >
              {soldOut ? 'Edição esgotada' : 'COMPRAR'}
            </Button>
            <Button variant="outline" aria-pressed={favorites.ids.has(nft.id)} onClick={() => favorites.toggle(nft)}>
              {favorites.ids.has(nft.id) ? 'Favorito' : 'Favoritar'}
            </Button>
          </div>
          <dl className="mt-6 grid gap-2 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-secondary">ID do token</dt><dd>{nft.tokenId}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-secondary">Coleção</dt><dd>{nft.collection}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-secondary">Rede</dt><dd>{NETWORK_LABEL[nft.network]}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-secondary">Atributos</dt><dd>{nft.attributes.join(', ')}</dd></div>
          </dl>
        </div>
      </div>
      <div>
        <div className="flex gap-4 border-b border-line" role="tablist" aria-label="Informações do NFT">
          <button type="button" role="tab" aria-selected={tab === 'details'} className={cn('inline-flex min-h-6 items-center text-sm', tab === 'details' && 'border-b-2 border-primary text-primary')} onClick={() => setTab('details')}>Detalhes do NFT</button>
          <button type="button" role="tab" aria-selected={tab === 'reviews'} className={cn('inline-flex min-h-6 items-center text-sm', tab === 'reviews' && 'border-b-2 border-primary text-primary')} onClick={() => setTab('reviews')}>Avaliações ({nft.reviewCount})</button>
        </div>
        {tab === 'details' ? (
          <div className="mt-4 grid gap-3 text-sm leading-6 text-text-secondary">
            <p>{nft.description} A propriedade inclui a arte em alta resolução e um registro permanente de procedência.</p>
            <p>Contrato: {nft.contract}. Contrato inteligente ERC-721 verificado na simulação.</p>
            <p>Direitos autorais: {nft.copyright}</p>
          </div>
        ) : (
          <ul className="mt-4 grid gap-3">
            {Array.from({ length: Math.min(3, nft.reviewCount) }, (_, index) => (
              <li key={index} className="rounded-xl bg-surface-card p-4 text-sm">
                <p className="font-bold">Colecionador {index + 1}</p>
                <p className="mt-1 text-text-secondary">Obra consistente com os metadados e a edição anunciada.</p>
              </li>
            ))}
          </ul>
        )}
      </div>
      <RelatedCollection collection={nft.collection} currentId={nft.id} />
    </article>
  )
}

function RelatedCollection({ collection, currentId }: { collection: string; currentId: string }) {
  const related = useQuery({
    queryKey: ['related', collection, currentId],
    queryFn: async ({ signal }) => {
      const base = { q: '', categories: [], networks: [], priceMin: '', priceMax: '', sort: 'recent' as const, tab: 'all' as const, page: 1 }
      const first = await fetchNfts(base, signal)
      const pages = Math.max(1, Math.ceil(first.total / first.pageSize))
      const rest = await Promise.all(
        Array.from({ length: pages - 1 }, (_, index) => fetchNfts({ ...base, page: index + 2 }, signal)),
      )
      return [first, ...rest].flatMap((page) => page.items).filter((item) => item.collection === collection && item.id !== currentId).slice(0, 5)
    },
  })
  if (!related.data?.length) return null
  return (
    <section className="grid gap-4" aria-labelledby="related-title">
      <h2 id="related-title" className="text-xl font-bold">Mais desta coleção</h2>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {related.data.map((item) => (
          <NftCard key={item.id} nft={item} />
        ))}
      </div>
    </section>
  )
}
