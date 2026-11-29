import { Link } from '@tanstack/react-router'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useCartMutations, useCartQuery } from '@/features/cart/use-cart'
import { nftLook } from '@/shared/lib/artwork'
import { formatEth } from '@/shared/lib/money'
import { Button } from '@/shared/ui/button'
import { EmptyState, ErrorState, Skeleton } from '@/shared/ui/feedback'
import { MarketLink } from '@/shared/ui/market-link'
import { ApiError } from '@/shared/api/errors'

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
      <section>
        <h1 className="text-3xl font-bold">Carrinho</h1>
        <ul className="mt-6 grid gap-4">
          {cart.data.items.map((item) => {
            const look = nftLook(item.nftId, item.image, item.editionId)
            return (
            <li key={item.id} className="grid grid-cols-[88px_1fr] gap-4 rounded-2xl bg-surface-card p-4 sm:grid-cols-[104px_1fr_auto]">
              <img src={look.src} alt="" width={104} height={104} className="size-[88px] rounded-lg object-cover sm:size-[104px]" style={{ filter: look.filter }} />
              <div>
                <h2 className="font-bold">{item.name}</h2>
                <p className="mt-1 text-sm text-secondary">ID do token: {item.tokenId}</p>
                <p className="text-sm text-secondary">Edição {item.editionLabel}</p>
                <p className="mt-2 text-sm text-primary">{formatEth(item.unitPrice)}</p>
                <div className="mt-3 flex items-center gap-2">
                  <button type="button" aria-label={`Diminuir ${item.name}`} className="grid size-9 place-items-center rounded-full border border-line disabled:cursor-not-allowed disabled:opacity-40" disabled={item.quantity <= 1} onClick={() => mutations.update.mutate({ itemId: item.id, quantity: item.quantity - 1 })}>−</button>
                  <span aria-live="polite">{item.quantity}</span>
                  <button type="button" aria-label={`Aumentar ${item.name}`} className="grid size-9 place-items-center rounded-full border border-line" onClick={() => mutations.update.mutate({ itemId: item.id, quantity: item.quantity + 1 })}>+</button>
                  <button type="button" aria-label={`Remover ${item.name}`} className="ml-1 grid size-9 place-items-center rounded-full border border-line text-danger" onClick={() => mutations.remove.mutate(item.id)}>
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
                {item.quantity > item.available ? <p className="mt-2 text-xs text-danger">Disponibilidade atual: {item.available}</p> : null}
              </div>
              <p className="text-sm font-bold sm:text-right">{formatEth(item.lineTotal)}</p>
            </li>
            )
          })}
        </ul>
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
          <div className="flex justify-between"><dt>Taxa de rede</dt><dd>Calculada no pagamento</dd></div>
          <div className="mt-2 flex justify-between border-t border-line pt-3 text-base font-bold"><dt>Total parcial</dt><dd>{formatEth(pricing.total)}</dd></div>
        </dl>
        <Link to="/checkout" className="mt-5 flex h-12 items-center justify-center rounded-md bg-primary font-bold text-ink">Ir para pagamento</Link>
      </aside>
    </div>
  )
}
