import { Link, useParams } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/keys'
import { fetchOrder } from '@/shared/api/resources'
import { formatEth } from '@/shared/lib/money'
import { NETWORK_LABEL } from '@/shared/lib/pricing'
import { useSession } from '@/shared/session/use-session'
import { ErrorState, Skeleton } from '@/shared/ui/feedback'
import { useRealtimeStatus } from '@/features/realtime/store'
import { toast } from 'sonner'

export function OrderPage() {
  const { orderId } = useParams({ from: '/orders/$orderId' })
  const session = useSession()
  const userId = session?.user.id ?? ''
  const realtime = useRealtimeStatus()
  const query = useQuery({
    queryKey: queryKeys.order(userId, orderId),
    queryFn: ({ signal }) => fetchOrder(orderId, signal),
    enabled: Boolean(userId),
    refetchInterval: (current) => (realtime === 'connected' || current.state.data?.status !== 'pending' ? false : 5000),
  })

  if (query.isPending) return <Skeleton className="h-64" />
  if (query.isError) {
    const missing = query.error instanceof ApiError && (query.error.status === 404 || query.error.status === 403)
    return <ErrorState title={missing ? 'Pedido indisponível' : 'Não foi possível carregar o pedido'} description={query.error.message} onRetry={() => void query.refetch()} />
  }

  const order = query.data
  return (
    <article className="mx-auto grid max-w-3xl gap-6">
      <p className="text-sm font-bold tracking-[0.16em] text-primary" data-testid="order-status">
        {order.status === 'pending' ? 'AGUARDANDO A REDE' : order.status === 'confirmed' ? 'PEDIDO CONFIRMADO' : 'PAGAMENTO RECUSADO'}
      </p>
      <h1 className="text-3xl font-bold">{order.status === 'confirmed' ? 'Recibo da compra' : 'Estado do pedido'}</h1>
      <p className="text-sm text-secondary">Pedido {order.id}</p>
      {order.status === 'pending' ? (
        <p role="status" className="rounded-xl bg-surface-card p-4 text-sm">A simulação ainda não confirmou a transação. Esta tela recupera o mesmo pedido após atualizar ou reconectar.</p>
      ) : null}
      {order.status === 'declined' ? <p role="alert" className="rounded-xl border border-danger/40 p-4 text-sm">{order.declineReason}</p> : null}
      {order.transactionHash ? (
        <p className="text-sm">
          Transação <span className="font-bold">{order.transactionHash}</span>
          <button type="button" className="ml-3 text-primary" onClick={() => toast.message('Explorador simulado', { description: order.transactionHash ?? '' })}>
            Ver no explorador simulado
          </button>
        </p>
      ) : null}
      <ul className="grid gap-3">
        {order.items.map((item) => (
          <li key={`${item.nftId}-${item.editionId}`} className="flex items-center justify-between gap-3 rounded-xl bg-surface-card p-3">
            <span className="flex items-center gap-3">
              <img src={item.image} alt="" width={56} height={56} className="size-14 rounded-md object-cover" />
              <span>
                <span className="block font-bold">{item.name}</span>
                <span className="text-xs text-secondary">{item.editionLabel} × {item.quantity} · {formatEth(item.unitPrice)}</span>
              </span>
            </span>
            <span className="text-sm font-bold">{formatEth(item.lineTotal)}</span>
          </li>
        ))}
      </ul>
      <dl className="grid gap-2 rounded-2xl bg-surface-card p-5 text-sm">
        <div className="flex justify-between"><dt>Colecionador</dt><dd>{order.collectorName}</dd></div>
        <div className="flex justify-between"><dt>Rede</dt><dd>{NETWORK_LABEL[order.network]}</dd></div>
        <div className="flex justify-between"><dt>Carteira</dt><dd>{order.walletAddress}</dd></div>
        <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatEth(order.pricing.subtotal)}</dd></div>
        <div className="flex justify-between"><dt>Desconto</dt><dd>{formatEth(order.pricing.discount)}</dd></div>
        <div className="flex justify-between"><dt>Taxa de rede</dt><dd>{formatEth(order.pricing.networkFee)}</dd></div>
        <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><dt>Total</dt><dd>{formatEth(order.pricing.total)}</dd></div>
      </dl>
      <Link to="/" className="text-sm text-primary">Voltar ao catálogo</Link>
    </article>
  )
}
