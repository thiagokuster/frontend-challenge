import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useCartMutations, useCartQuery } from '@/features/cart/use-cart'
import { NftCard } from '@/features/catalog/nft-card'
import { fetchNfts } from '@/shared/api/resources'
import { nftLook } from '@/shared/lib/artwork'
import { formatEth } from '@/shared/lib/money'
import { Button } from '@/shared/ui/button'
import { EmptyState, ErrorState, Skeleton } from '@/shared/ui/feedback'
import { MarketLink } from '@/shared/ui/market-link'
import { ApiError } from '@/shared/api/errors'

const cartColumns = 'grid grid-cols-[minmax(180px,1.6fr)_96px_168px_88px_44px] items-center gap-3'

export function CartPage() {
  const cart = useCartQuery()
  const mutations = useCartMutations()
  const [coupon, setCoupon] = useState('')

  if (cart.isPending) {
    return (
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]" aria-busy="true">
        <Skeleton className="h-40" />
        <Skeleton className="h-56" />
      </div>
    )
  }
  if (cart.isError) {
    return <ErrorState title="Não foi possível carregar o carrinho" description={cart.error instanceof ApiError ? cart.error.message : 'Tente novamente.'} onRetry={() => void cart.refetch()} />
  }
  if (cart.data.items.length === 0) {
    return (
      <EmptyState
        title="Seu carrinho está vazio"
        description="Escolha uma edição no catálogo para começar a compra."
        action={<MarketLink className="inline-flex h-11 items-center rounded-md bg-primary px-5 font-bold text-ink">Ir ao catálogo</MarketLink>}
      />
    )
  }

  const pricing = cart.data.pricing
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <section className="min-w-0">
        <h1 className="text-3xl font-bold">Carrinho</h1>
        <div className="mt-6 grid grid-cols-[minmax(0,1fr)]">
          <div className="overflow-x-auto">
            <div role="table" className="min-w-[680px] text-left text-sm">
              <div role="row" className={`${cartColumns} pb-3 text-secondary`}>
                <span role="columnheader">NFTs</span>
                <span role="columnheader">Preço</span>
                <span role="columnheader">Edições</span>
                <span role="columnheader">Total</span>
                <span role="columnheader" className="sr-only">Remover</span>
              </div>
              {cart.data.items.map((item) => {
                const look = nftLook(item.nftId, item.image, item.editionId)
                return (
                  <div key={item.id} role="row" className={`${cartColumns} border-t border-line py-4`}>
                    <div role="cell" className="flex items-center gap-3">
                      <img src={look.src} alt="" width={64} height={64} className="size-16 rounded-lg object-cover" style={{ filter: look.filter }} />
                      <span>
                        <h2 className="font-bold">{item.name}</h2>
                        <span className="text-xs text-secondary">ID do token: {item.tokenId}</span>
                      </span>
                    </div>
                    <div role="cell" className="text-primary">{formatEth(item.unitPrice)}</div>
                    <div role="cell">
                      <span className="flex items-center gap-2">
                        <button type="button" aria-label={`Diminuir ${item.name}`} className="grid size-9 place-items-center rounded-full border border-line disabled:cursor-not-allowed disabled:opacity-40" disabled={item.quantity <= 1} onClick={() => mutations.update.mutate({ itemId: item.id, quantity: item.quantity - 1 })}>−</button>
                        <span aria-live="polite">{item.quantity}</span>
                        <button type="button" aria-label={`Aumentar ${item.name}`} className="grid size-9 place-items-center rounded-full border border-line" onClick={() => mutations.update.mutate({ itemId: item.id, quantity: item.quantity + 1 })}>+</button>
                      </span>
                      <span className="mt-1 block text-xs text-secondary">Edição {item.editionLabel}</span>
                      {item.quantity > item.available ? <span className="mt-1 block text-xs text-danger">Disponibilidade atual: {item.available}</span> : null}
                    </div>
                    <div role="cell" className="font-bold">{formatEth(item.lineTotal)}</div>
                    <div role="cell">
                      <button type="button" aria-label={`Remover ${item.name}`} className="grid size-9 place-items-center rounded-full border border-line text-danger" onClick={() => mutations.remove.mutate(item.id)}>
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>
      <aside className="h-fit rounded-2xl bg-surface-card p-5" data-testid="cart-summary">
        <h2 className="text-lg font-bold">Resumo</h2>
        <form
          className="mt-4 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            mutations.coupon.mutate(coupon)
          }}
        >
          <label htmlFor="coupon" className="sr-only">Cupom</label>
          <input id="coupon" value={coupon} onChange={(event) => setCoupon(event.target.value)} placeholder="Cupom" className="h-11 min-w-0 flex-1 rounded-md border border-line bg-ink px-3 text-sm" />
          <Button type="submit" size="sm" disabled={mutations.coupon.isPending}>Aplicar</Button>
        </form>
        {cart.data.coupon ? (
          <p className="mt-2 text-sm text-success">
            {cart.data.coupon.code} ({cart.data.coupon.percent}%){' '}
            <button type="button" className="text-secondary underline" onClick={() => mutations.clearCoupon.mutate()}>Remover</button>
          </p>
        ) : null}
        <dl className="mt-5 grid gap-2 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatEth(pricing.subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Desconto</dt><dd>{formatEth(pricing.discount)}</dd></div>
          <div className="grid grid-cols-[1fr_auto] gap-3"><dt>Taxa de rede</dt><dd className="text-right">No pagamento</dd></div>
          <div className="mt-2 flex justify-between border-t border-line pt-3 text-base font-bold"><dt>Total parcial</dt><dd>{formatEth(pricing.total)}</dd></div>
        </dl>
        <Link to="/checkout" className="mt-5 flex h-12 items-center justify-center rounded-md bg-primary font-bold text-ink">Conectar e finalizar</Link>
        <MarketLink className="mt-3 block text-center text-sm text-secondary hover:text-foreground">Continuar explorando</MarketLink>
      </aside>
      <AlsoViewed exclude={cart.data.items.map((item) => item.nftId)} />
    </div>
  )
}

function AlsoViewed({ exclude }: { exclude: string[] }) {
  const excluded = exclude.join(',')
  const related = useQuery({
    queryKey: ['also-viewed', excluded],
    queryFn: async ({ signal }) => {
      const base = { q: '', categories: [], networks: [], priceMin: '', priceMax: '', sort: 'recent' as const, tab: 'all' as const, page: 1 }
      const first = await fetchNfts(base, signal)
      const pages = Math.max(1, Math.ceil(first.total / first.pageSize))
      const rest = await Promise.all(Array.from({ length: Math.min(pages, 4) - 1 }, (_, index) => fetchNfts({ ...base, page: index + 2 }, signal)))
      const skip = new Set(excluded.split(','))
      return [first, ...rest].flatMap((page) => page.items).filter((item) => !skip.has(item.id)).slice(0, 5)
    },
  })
  if (!related.data?.length) return null
  return (
    <section className="min-w-0 lg:col-span-2" aria-labelledby="also-viewed-title">
      <h2 id="also-viewed-title" className="text-xl font-bold">Colecionadores também viram</h2>
      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {related.data.map((nft) => (
          <NftCard key={nft.id} nft={nft} />
        ))}
      </div>
    </section>
  )
}
