import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { useQuoteStale, quoteFreshness } from '@/features/checkout/freshness'
import { ApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/keys'
import { connectWallet, createOrder, disconnectWallet, fetchConnection, fetchWallets, quoteCart } from '@/shared/api/resources'
import { checkoutSchema, type Network, type Quote } from '@/shared/contracts/schemas'
import { nftLook } from '@/shared/lib/artwork'
import { formatEth } from '@/shared/lib/money'
import { NETWORK_LABEL, NETWORKS } from '@/shared/lib/pricing'
import { orderAttemptKey } from '@/shared/session/store'
import { useSession } from '@/shared/session/use-session'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent } from '@/shared/ui/dialog'
import { Field, Input } from '@/shared/ui/field'
import { EmptyState, ErrorState, Skeleton } from '@/shared/ui/feedback'
import type { z } from 'zod'

type CheckoutValues = z.infer<typeof checkoutSchema>

type Attempt = { key: string; body: CheckoutBody }
type CheckoutBody = {
  quoteVersion: string
  network: Network
  walletId: string
  collectorName: string
  email: string
  ensName: string | null
}

export function CheckoutPage() {
  const session = useSession()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const stale = useQuoteStale()
  const [reviewOpen, setReviewOpen] = useState(false)
  const [username, setUsername] = useState('')
  const [referral, setReferral] = useState('')
  const [note, setNote] = useState('')
  const [pendingBody, setPendingBody] = useState<CheckoutBody | null>(null)
  const [attemptStamp, setAttemptStamp] = useState(0)
  const userId = session?.user.id ?? ''

  const wallets = useQuery({
    queryKey: queryKeys.wallets(userId),
    queryFn: ({ signal }) => fetchWallets(signal),
    enabled: Boolean(userId),
  })
  const connection = useQuery({
    queryKey: queryKeys.connection(userId),
    queryFn: ({ signal }) => fetchConnection(signal),
    enabled: Boolean(userId),
  })

  const form = useForm<CheckoutValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      collectorName: session?.user.displayName ?? '',
      email: session?.user.email ?? '',
      ensName: session?.user.ensName ?? '',
      walletId: '',
      network: 'ethereum',
    },
  })

  const network = form.watch('network')
  const walletId = form.watch('walletId')

  const quote = useQuery({
    queryKey: queryKeys.quote(session ? `user:${userId}` : 'none', network, walletId, String(stale)),
    queryFn: () => quoteCart({ network, accept: false }),
    enabled: Boolean(userId),
    staleTime: 0,
  })

  useEffect(() => {
    const first = wallets.data?.items.find((item) => item.role === 'primary') ?? wallets.data?.items[0]
    if (first && !form.getValues('walletId')) form.setValue('walletId', first.id)
  }, [form, wallets.data])

  const connect = useMutation({
    mutationFn: () => connectWallet(walletId, network),
    onSuccess: async () => {
      toast.success('Carteira conectada na simulação.')
      await queryClient.invalidateQueries({ queryKey: queryKeys.connection(userId) })
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : 'A conexão foi recusada.'),
  })
  const disconnect = useMutation({
    mutationFn: () => disconnectWallet(walletId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.connection(userId) })
    },
  })
  const refreshQuote = useMutation({
    mutationFn: () => quoteCart({ network, accept: true }),
    onSuccess: () => {
      quoteFreshness.clear()
      void queryClient.invalidateQueries({ queryKey: ['quote'] })
      toast.success('Cotação atualizada.')
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Não foi possível atualizar a cotação.'),
  })

  const submit = useMutation({
    mutationFn: async (body: CheckoutBody) => {
      const storageKey = orderAttemptKey(userId)
      const saved = readAttempt(storageKey)
      const key = saved?.key ?? crypto.randomUUID()
      localStorage.setItem(storageKey, JSON.stringify({ key, body }))
      setAttemptStamp((value) => value + 1)
      return createOrder(body, key)
    },
    onSuccess: (order) => {
      localStorage.removeItem(orderAttemptKey(userId))
      setAttemptStamp((value) => value + 1)
      setReviewOpen(false)
      void navigate({ to: '/orders/$orderId', params: { orderId: order.id } })
    },
    onError: (error) => {
      setReviewOpen(false)
      if (error instanceof ApiError && error.code === 'QUOTE_STALE') quoteFreshness.markStale()
      toast.error(error instanceof ApiError ? error.message : 'Não foi possível enviar o pedido.')
    },
  })

  if (!session) return null
  if (wallets.isPending || quote.isPending) {
    return (
      <div className="grid gap-4" aria-busy="true">
        <Skeleton className="h-12 w-48" />
        <Skeleton className="h-64" />
      </div>
    )
  }
  if (wallets.isError || quote.isError) {
    return <ErrorState title="Não foi possível preparar o pagamento" description="Recarregue a cotação e tente de novo." onRetry={() => void quote.refetch()} />
  }

  const data = (refreshQuote.data ?? quote.data) as Quote
  if (data.items.length === 0) {
    return (
      <EmptyState
        title="Não há cotação para pagar"
        description="O carrinho está vazio. Escolha um NFT antes de abrir o pagamento direto."
        action={
          <Link to="/" className="inline-flex h-11 items-center rounded-md bg-primary px-5 font-bold text-ink">
            Ver o catálogo
          </Link>
        }
      />
    )
  }
  const blocked = stale || data.changes.length > 0
  const connected = connection.data?.status === 'connected' && connection.data.walletId === walletId && connection.data.network === network

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <section>
        <h1 className="text-3xl font-bold">Pagamento</h1>
        <h2 className="mt-6 text-lg font-bold">Perfil do colecionador</h2>
        <form
          className="mt-4 grid gap-4 sm:grid-cols-2"
          onSubmit={form.handleSubmit((values) => {
            if (blocked) {
              toast.message('Atualize a cotação antes de continuar.')
              return
            }
            if (!connected) {
              toast.message('Conecte a carteira selecionada.')
              return
            }
            setPendingBody({
              quoteVersion: data.quoteVersion,
              network: values.network,
              walletId: values.walletId,
              collectorName: values.collectorName,
              email: values.email,
              ensName: values.network === 'ethereum' ? values.ensName || null : null,
            })
            setReviewOpen(true)
          })}
          noValidate
        >
          <Field id="collector" label="Nome de exibição" error={form.formState.errors.collectorName?.message}>
            {(props) => <Input {...props} {...form.register('collectorName')} />}
          </Field>
          <Field id="username" label="Nome de usuário">
            {(props) => <Input {...props} value={username} onChange={(event) => setUsername(event.target.value)} />}
          </Field>
          <Field id="email" label="E-mail" error={form.formState.errors.email?.message}>
            {(props) => <Input {...props} type="email" autoComplete="email" {...form.register('email')} />}
          </Field>
          <Field id="address" label="Endereço da carteira">
            {(props) => <Input {...props} readOnly value={wallets.data.items.find((item) => item.id === walletId)?.address ?? ''} placeholder="0x" />}
          </Field>
          {network === 'ethereum' ? (
            <Field id="ens" label="Nome ENS" hint="Só na Ethereum. O sufixo .eth é fixo." error={form.formState.errors.ensName?.message}>
              {(props) => (
                <div className="flex items-center gap-2">
                  <Input className="min-w-0 flex-1" {...props} {...form.register('ensName')} />
                  <span className="text-sm text-secondary">.eth</span>
                </div>
              )}
            </Field>
          ) : null}
          <Field id="referral" label="Código de indicação">
            {(props) => <Input {...props} value={referral} onChange={(event) => setReferral(event.target.value)} />}
          </Field>
          <div className="sm:col-span-2">
            <label htmlFor="note" className="text-sm text-text-secondary">Observação do colecionador (opcional)</label>
            <textarea id="note" value={note} onChange={(event) => setNote(event.target.value)} className="mt-2 h-24 w-full rounded-md border border-line bg-ink px-3 py-2 text-sm" />
          </div>
          <fieldset className="sm:col-span-2">
            <legend className="text-sm text-text-secondary">Carteira e rede</legend>
            <div className="mt-3 grid gap-2">
              {wallets.data.items.map((wallet) => (
                <label key={wallet.id} className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 text-sm has-[:checked]:border-primary">
                  <input type="radio" value={wallet.id} {...form.register('walletId')} />
                  <span>
                    <span className="block font-bold">{WALLET_BRAND[wallet.provider]}</span>
                    <span className="text-secondary">{wallet.address.slice(0, 6)}…{wallet.address.slice(-4)} · {wallet.label}</span>
                  </span>
                </label>
              ))}
            </div>
            {form.formState.errors.walletId ? <p className="mt-2 text-sm text-danger">{form.formState.errors.walletId.message}</p> : null}
          </fieldset>
          {wallets.data.items.length === 0 ? (
            <p className="text-sm text-secondary">
              Nenhuma carteira cadastrada. <a className="text-primary" href="/account/wallets">Cadastrar carteira</a>
            </p>
          ) : null}
          <fieldset className="sm:col-span-2">
            <legend className="text-sm text-text-secondary">Rede</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {NETWORKS.map((item) => (
                <label key={item} className="flex items-center gap-2 rounded-full border border-line px-3 py-2 text-sm">
                  <input type="radio" value={item} {...form.register('network')} />
                  {NETWORK_LABEL[item]}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap gap-3 sm:col-span-2">
            <Button type="button" variant="outline" disabled={!walletId || connect.isPending} onClick={() => connect.mutate()}>
              {connected ? 'Conectada' : 'Conectar carteira'}
            </Button>
            {connected ? (
              <Button type="button" variant="ghost" onClick={() => disconnect.mutate()}>
                Desconectar
              </Button>
            ) : null}
          </div>
          {connection.data?.status === 'connected' ? (
            <p className="text-sm text-success" role="status">
              Conectada em {connection.data.address}
            </p>
          ) : null}
          {blocked ? (
            <div className="rounded-xl border border-amber/40 bg-amber/10 p-4 sm:col-span-2" role="alert">
              <p className="font-bold">A cotação mudou</p>
              <ul className="mt-2 grid gap-1 text-sm text-text-secondary">
                {data.changes.map((change) => (
                  <li key={`${change.type}-${change.nftId}`}>{change.message}</li>
                ))}
                {data.changes.length === 0 ? <li>O preço ou a disponibilidade foi atualizado em tempo real.</li> : null}
              </ul>
              <Button className="mt-3" type="button" onClick={() => refreshQuote.mutate()} disabled={refreshQuote.isPending}>
                Atualizar cotação
              </Button>
            </div>
          ) : null}
          <div className="sm:col-span-2">
            <Button type="submit" disabled={blocked || submit.isPending}>Revisar pedido</Button>
          </div>
          <SavedAttempt stamp={attemptStamp} userId={userId} onResend={(body) => submit.mutate(body)} pending={submit.isPending} />
        </form>
      </section>
      <QuoteSummary quote={data} />
      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <DialogContent title="Revisar pedido" description="A confirmação só acontece depois da resposta da simulação.">
          {pendingBody ? (
            <div className="grid gap-3 text-sm">
              <p>{pendingBody.collectorName} · {pendingBody.email}</p>
              <p>Rede {NETWORK_LABEL[pendingBody.network]}</p>
              <p className="text-lg font-bold text-primary">{formatEth(data.pricing.total)}</p>
              <Button disabled={submit.isPending} onClick={() => submit.mutate(pendingBody)}>
                {submit.isPending ? 'Enviando…' : 'Confirmar compra'}
              </Button>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}

const WALLET_BRAND = { metamask: 'MetaMask', walletconnect: 'WalletConnect', coinbase: 'Coinbase' } as const

function QuoteSummary({ quote }: { quote: Quote }) {
  return (
    <aside className="h-fit rounded-2xl bg-surface-card p-5" data-testid="quote-summary">
      <h2 className="text-lg font-bold">Seus NFTs</h2>
      <ul className="mt-4 grid gap-3">
        {quote.items.map((item) => {
          const look = nftLook(item.nftId, item.image, item.editionId)
          return (
          <li key={item.id} className="grid grid-cols-[64px_1fr_auto] items-center gap-3 text-sm">
            <img src={look.src} alt="" width={64} height={64} className="size-16 rounded-lg object-cover" style={{ filter: look.filter }} />
            <span>
              {item.name}
              <span className="mt-1 block text-secondary">ID do token: {item.tokenId}</span>
              <span className="block text-secondary">{item.editionLabel} × {item.quantity}</span>
            </span>
            <span className="font-bold">{formatEth(item.lineTotal)}</span>
          </li>
          )
        })}
      </ul>
      <dl className="mt-4 grid gap-2 text-sm">
        <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatEth(quote.pricing.subtotal)}</dd></div>
        <div className="flex justify-between"><dt>Desconto</dt><dd>{formatEth(quote.pricing.discount)}</dd></div>
        <div className="flex justify-between"><dt>Taxa de rede</dt><dd>{formatEth(quote.pricing.networkFee)}</dd></div>
        <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><dt>Total</dt><dd>{formatEth(quote.pricing.total)}</dd></div>
      </dl>
    </aside>
  )
}

function SavedAttempt({ stamp, userId, onResend, pending }: { stamp: number; userId: string; onResend: (body: CheckoutBody) => void; pending: boolean }) {
  const raw = typeof window === 'undefined' || stamp < 0 ? null : localStorage.getItem(orderAttemptKey(userId))
  if (!raw) return null
  const attempt = JSON.parse(raw) as Attempt
  return (
    <div className="rounded-xl border border-line p-4" role="status">
      <p className="text-sm">Existe uma tentativa de pedido pendente. Reenviar usa a mesma chave de idempotência.</p>
      <div className="mt-3 flex gap-2">
        <Button type="button" size="sm" disabled={pending} onClick={() => onResend(attempt.body)}>Reenviar pedido</Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => {
            localStorage.removeItem(orderAttemptKey(userId))
            toast.message('Tentativa descartada. A próxima compra usa uma chave nova.')
          }}
        >
          Nova tentativa
        </Button>
      </div>
    </div>
  )
}

function readAttempt(key: string): Attempt | null {
  const raw = localStorage.getItem(key)
  if (!raw) return null
  try {
    return JSON.parse(raw) as Attempt
  } catch {
    return null
  }
}
