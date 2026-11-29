import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import type { Socket } from 'socket.io-client'
import { waitForApi } from '@/shared/api/gate'
import { yieldToMain } from '@/shared/lib/yield'
import { queryKeys } from '@/shared/api/keys'
import { eventEnvelopeSchema, orderSchema, type Nft } from '@/shared/contracts/schemas'
import { sessionStore } from '@/shared/session/store'
import { useSession } from '@/shared/session/use-session'
import { acceptEvent, realtimeStore, resetRealtimeMemory, useLastEventId, useRealtimeStatus } from '@/features/realtime/store'
import { quoteFreshness } from '@/features/checkout/freshness'
import { toast } from 'sonner'

function patchNft(queryClient: ReturnType<typeof useQueryClient>, nftId: string, patch: Partial<Nft>) {
  queryClient.setQueryData(queryKeys.nft(nftId), (current: Nft | undefined) => (current ? { ...current, ...patch } : current))
  queryClient.setQueriesData({ queryKey: ['nfts', 'list'] }, (current: { items: Nft[] } | undefined) => {
    if (!current?.items) return current
    return { ...current, items: current.items.map((item) => (item.id === nftId ? { ...item, ...patch } : item)) }
  })
  queryClient.setQueryData(queryKeys.featured, (current: { items: Nft[] } | undefined) => {
    if (!current?.items) return current
    return { items: current.items.map((item) => (item.id === nftId ? { ...item, ...patch } : item)) }
  })
  const userId = sessionStore.getUser()?.id
  if (!userId) return
  queryClient.setQueryData(queryKeys.favorites(userId), (current: { items: Nft[] } | undefined) => {
    if (!current?.items) return current
    return { items: current.items.map((item) => (item.id === nftId ? { ...item, ...patch } : item)) }
  })
}

export function RealtimeProvider() {
  const session = useSession()
  const queryClient = useQueryClient()

  useEffect(() => {
    let socket: Socket | null = null
    let disposed = false
    resetRealtimeMemory()
    realtimeStore.setStatus('connecting')

    const connect = () => {
      if (disposed) return
      void waitForApi()
        .then(() => yieldToMain())
        .then(() => import('socket.io-client'))
        .then(({ io }) => {
      if (disposed) return
      socket = io(import.meta.env.VITE_SOCKET_URL || 'wss://realtime.kurio.local', {
        transports: ['websocket'],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 8000,
        randomizationFactor: 0.5,
      })
      socket.on('connect', () => {
        realtimeStore.setStatus('connected')
        socket?.emit('session.identify', {
          token: sessionStore.getToken(),
          userId: sessionStore.getUser()?.id ?? null,
          guestId: sessionStore.getGuestId(),
        })
      })
      socket.io.on('reconnect_attempt', () => realtimeStore.setStatus('reconnecting'))
      socket.on('disconnect', () => realtimeStore.setStatus('offline'))
      socket.on('connect_error', () => realtimeStore.setStatus('reconnecting'))

      socket.on('nft.updated', (payload: unknown) => {
        const parsed = eventEnvelopeSchema.safeParse(payload)
        if (!parsed.success) return
        const envelope = parsed.data
        if (envelope.userId && envelope.userId !== sessionStore.getUser()?.id) return
        if (!acceptEvent(envelope.id, `nft:${envelope.resource.id}`, envelope.version)) return
        const body = envelope.payload as {
          nftId?: string
          price?: string
          previousPrice?: string | null
          editions?: Nft['editions']
          reason?: string
        }
        const nftId = body.nftId ?? envelope.resource.id
        const current = queryClient.getQueryData<Nft>(queryKeys.nft(nftId))
        patchNft(queryClient, nftId, {
          price: body.price ?? current?.price,
          previousPrice: body.previousPrice ?? current?.previousPrice,
          editions: body.editions ?? current?.editions,
          version: envelope.version,
        })
        realtimeStore.setLastEvent(envelope.id)
        const inCache = (prefix: 'cart' | 'quote') =>
          queryClient.getQueriesData({ queryKey: [prefix] }).some(([, data]) => {
            const items = (data as { items?: Array<{ nftId: string }> } | undefined)?.items
            return items?.some((item) => item.nftId === nftId) ?? false
          })
        if (inCache('cart') || inCache('quote')) {
          quoteFreshness.markStale()
          void queryClient.invalidateQueries({ queryKey: ['cart'] })
          void queryClient.invalidateQueries({ queryKey: ['quote'] })
          toast.message('Cotação desatualizada', {
            description: 'O preço ou a disponibilidade mudou. Atualize a cotação antes de confirmar.',
          })
        }
      })

      socket.on('order.updated', (payload: unknown) => {
        const parsed = eventEnvelopeSchema.safeParse(payload)
        if (!parsed.success) return
        const envelope = parsed.data
        const userId = sessionStore.getUser()?.id
        if (!userId || envelope.userId !== userId) return
        if (!acceptEvent(envelope.id, `order:${envelope.resource.id}`, envelope.version)) return
        const body = envelope.payload as { order?: unknown; status?: string }
        const order = orderSchema.safeParse(body.order)
        if (!order.success) return
        queryClient.setQueryData(queryKeys.order(userId, order.data.id), order.data)
        realtimeStore.setLastEvent(envelope.id)
        if (order.data.status === 'confirmed') {
          toast.success('Pagamento confirmado.')
          void queryClient.invalidateQueries({ queryKey: ['cart'] })
          void queryClient.invalidateQueries({ queryKey: ['nfts'] })
        }
        if (order.data.status === 'declined') {
          toast.error(order.data.declineReason ?? 'Pagamento recusado. O carrinho foi preservado.')
        }
      })

      socket.on('realtime.resync', () => {
        void queryClient.invalidateQueries()
        toast.message('Conexão restabelecida', { description: 'Os dados ativos foram reconciliados com a API.' })
      })
    })
    }

    const idleId = window.requestIdleCallback(connect, { timeout: 1500 })

    return () => {
      disposed = true
      window.cancelIdleCallback(idleId)
      socket?.removeAllListeners()
      socket?.disconnect()
      resetRealtimeMemory()
    }
  }, [queryClient, session?.user.id, session?.token])

  const status = useRealtimeStatus()
  const lastEventId = useLastEventId()
  return (
    <p className="sr-only" role="status" data-testid="realtime-status" data-last-event-id={lastEventId}>
      Tempo real: {status}
    </p>
  )
}
