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
  const when = new Date(order.createdAt).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
  const wallet = order.walletAddress.length > 12 ? `${order.walletAddress.slice(0, 6)}…${order.walletAddress.slice(-4)}` : order.walletAddress
  return (
    <article className="mx-auto grid max-w-xl gap-5 rounded-2xl border border-line bg-surface-card p-6">
      <p className="text-sm font-bold tracking-[0.16em] text-primary" data-testid="order-status">
        {order.status === 'pending' ? 'AGUARDANDO A REDE' : order.status === 'confirmed' ? 'PEDIDO CONFIRMADO' : 'PAGAMENTO RECUSADO'}
      </p>
      <h1 className="text-3xl font-bold">{order.status === 'confirmed' ? 'Recibo da compra' : 'Estado do pedido'}</h1>
      {order.status === 'confirmed' ? <p className="text-sm text-secondary">Seus NFTs agora estão na sua carteira.</p> : null}
      {order.status === 'pending' ? (
        <p role="status" className="rounded-xl bg-ink p-4 text-sm">A simulação ainda não confirmou a transação. Esta tela recupera o mesmo pedido após atualizar ou reconectar.</p>
      ) : null}
      {order.status === 'declined' ? <p role="alert" className="rounded-xl border border-danger/40 p-4 text-sm">{order.declineReason}</p> : null}
      <dl className="grid grid-cols-2 gap-3 border-y border-line py-4 text-sm sm:grid-cols-4">
        <div><dt className="text-secondary">Transação</dt><dd className="font-bold break-all">{order.transactionHash ?? order.id}</dd></div>
        <div><dt className="text-secondary">Data</dt><dd className="font-bold">{when}</dd></div>
        <div><dt className="text-secondary">Total</dt><dd className="font-bold text-primary">{formatEth(order.pricing.total)}</dd></div>
        <div><dt className="text-secondary">Carteira</dt><dd className="font-bold">{wallet}</dd></div>
      </dl>
      <ul className="grid gap-4">
        {order.items.map((item) => (
          <li key={`${item.nftId}-${item.editionId}`} className="grid grid-cols-[56px_1fr_auto] items-center gap-3">
            <img src={item.image} alt="" width={56} height={56} className="size-14 rounded-md object-cover" />
            <span>
              <span className="block font-bold">{item.name}</span>
              <span className="text-xs text-secondary">Edição {item.editionLabel} × {item.quantity}</span>
            </span>
            <span className="text-sm font-bold text-primary">{formatEth(item.lineTotal)}</span>
          </li>
        ))}
      </ul>
      <dl className="grid gap-2 border-t border-line pt-4 text-sm">
        <div className="grid grid-cols-[1fr_auto] gap-4"><dt>Subtotal</dt><dd>{formatEth(order.pricing.subtotal)}</dd></div>
        <div className="grid grid-cols-[1fr_auto] gap-4"><dt>Desconto</dt><dd>{formatEth(order.pricing.discount)}</dd></div>
        <div className="grid grid-cols-[1fr_auto] gap-4"><dt>Taxa de rede</dt><dd>{formatEth(order.pricing.networkFee)}</dd></div>
        <div className="grid grid-cols-[1fr_auto] gap-4 border-t border-line pt-2 text-base font-bold"><dt>Total</dt><dd className="text-primary">{formatEth(order.pricing.total)}</dd></div>
      </dl>
      <p className="text-sm text-secondary">Transação confirmada na {NETWORK_LABEL[order.network]}. Colecionador {order.collectorName}. Pedido {order.id}.</p>
      {order.transactionHash ? (
        <button type="button" className="h-11 rounded-md bg-primary px-5 font-bold text-ink" onClick={() => toast.message('Explorador simulado', { description: order.transactionHash ?? '' })}>
          Ver no explorador simulado
        </button>
      ) : null}
      <Link to="/" className="text-sm text-primary">Voltar ao catálogo</Link>
    </article>
  )
}
