import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { ApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/keys'
import { fetchWallets, saveWallet } from '@/shared/api/resources'
import { walletFormSchema, type Wallet } from '@/shared/contracts/schemas'
import { NETWORK_LABEL, NETWORKS } from '@/shared/lib/pricing'
import { useSession } from '@/shared/session/use-session'
import { Button } from '@/shared/ui/button'
import { Field, Input } from '@/shared/ui/field'
import { Skeleton } from '@/shared/ui/feedback'
import type { z } from 'zod'

export function WalletsPage() {
  const session = useSession()
  const query = useQuery({
    queryKey: queryKeys.wallets(session?.user.id ?? ''),
    queryFn: ({ signal }) => fetchWallets(signal),
    enabled: Boolean(session),
  })
  if (query.isPending) return <Skeleton className="h-64" />
  const primary = query.data?.items.find((item) => item.role === 'primary')
  const secondary = query.data?.items.find((item) => item.role === 'secondary')
  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <h1 className="text-3xl font-bold">Carteiras</h1>
      <p className="text-sm text-text-secondary">A conexão é simulada. Nenhum provedor externo é chamado.</p>
      <WalletForm role="primary" wallet={primary} />
      <WalletForm role="secondary" wallet={secondary} />
    </div>
  )
}

function WalletForm({ role, wallet }: { role: Wallet['role']; wallet?: Wallet }) {
  const session = useSession()
  const client = useQueryClient()
  const form = useForm<z.infer<typeof walletFormSchema>>({
    resolver: zodResolver(walletFormSchema),
    values: {
      role,
      provider: wallet?.provider ?? 'metamask',
      label: wallet?.label ?? (role === 'primary' ? 'Carteira principal' : 'Carteira secundária'),
      address: wallet?.address ?? '',
      network: wallet?.network ?? 'ethereum',
    },
  })
  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof walletFormSchema>) => saveWallet(values),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: queryKeys.wallets(session?.user.id ?? '') })
      toast.success(role === 'primary' ? 'Carteira principal salva.' : 'Carteira secundária salva.')
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Não foi possível salvar a carteira.'),
  })
  return (
    <form className="grid gap-4 rounded-2xl bg-surface-card p-5" noValidate onSubmit={form.handleSubmit((values) => mutation.mutate(values))}>
      <h2 className="text-lg font-bold">{role === 'primary' ? 'Principal' : 'Secundária'}</h2>
      <Field id={`${role}-label`} label="Nome" error={form.formState.errors.label?.message}>
        {(props) => <Input {...props} {...form.register('label')} />}
      </Field>
      <Field id={`${role}-address`} label="Endereço" error={form.formState.errors.address?.message}>
        {(props) => <Input {...props} {...form.register('address')} placeholder="0x…" />}
      </Field>
      <Field id={`${role}-provider`} label="Provedor" error={form.formState.errors.provider?.message}>
        {(props) => (
          <select {...props} className="h-11 rounded-md border border-line bg-ink px-3" {...form.register('provider')}>
            <option value="metamask">MetaMask</option>
            <option value="walletconnect">WalletConnect</option>
            <option value="coinbase">Coinbase Wallet</option>
          </select>
        )}
      </Field>
      <Field id={`${role}-network`} label="Rede padrão" error={form.formState.errors.network?.message}>
        {(props) => (
          <select {...props} className="h-11 rounded-md border border-line bg-ink px-3" {...form.register('network')}>
            {NETWORKS.map((network) => (
              <option key={network} value={network}>{NETWORK_LABEL[network]}</option>
            ))}
          </select>
        )}
      </Field>
      <input type="hidden" {...form.register('role')} />
      <Button type="submit" disabled={mutation.isPending}>Salvar carteira</Button>
    </form>
  )
}
