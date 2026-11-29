import { Link, Outlet, useRouterState } from '@tanstack/react-router'
import { Bell, Heart, House, Search, Shield, ShoppingBag, UserRound, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { RealtimeProvider } from '@/features/realtime/provider'
import { useCartQuery } from '@/features/cart/use-cart'
import { Dialog, DialogContent } from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/field'
import { cn } from '@/shared/lib/cn'
import { useSession } from '@/shared/session/use-session'
import { useNavigate } from '@tanstack/react-router'
import { MarketLink } from '@/shared/ui/market-link'

function outOfScope(label: string) {
  toast.message(`${label} não faz parte desta demonstração.`, {
    description: 'O desafio cobre descoberta, compra e conta do colecionador.',
  })
}

export function AppShell() {
  const session = useSession()
  const cart = useCartQuery()
  const count = cart.data?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const hideFooter = pathname.startsWith('/login') || pathname.startsWith('/register')
  useEffect(() => {
    const image = document.getElementById('kurio-lcp')
    if (!image) return
    const visible = pathname === '/' || pathname.includes('nft_emerald_ape_042')
    image.hidden = !visible
  }, [pathname])

  return (
    <div className="min-h-screen">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-ink">
        Pular para o conteúdo
      </a>
      <header className="sticky top-0 z-40 border-b border-primary/30 bg-ink/95 backdrop-blur">
        <div className="mx-auto flex h-[72px] max-w-[1200px] items-center gap-6 px-4 sm:px-6">
          <Link to="/" className="text-sm font-bold tracking-[0.22em] text-text-primary">
            KURIO
          </Link>
          <nav aria-label="Principal" className="mx-auto flex items-center gap-3 sm:gap-6 lg:gap-8">
            <Link
              to="/"
              activeOptions={{ exact: true, includeHash: true }}
              className="text-xs text-text-secondary sm:text-sm"
              activeProps={{ className: 'text-primary border-b-2 border-primary pb-1' }}
              onClick={() => {
                if (window.location.pathname === '/') window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
            >
              Início
            </Link>
            <MarketLink className="text-xs text-text-secondary hover:text-foreground sm:text-sm" activeClassName="text-primary border-b-2 border-primary pb-1">
              Mercado
            </MarketLink>
            <button type="button" className="hidden text-sm text-text-secondary hover:text-foreground lg:inline" onClick={() => outOfScope('Criadores')}>
              Criadores
            </button>
            <button type="button" className="hidden text-sm text-text-secondary hover:text-foreground lg:inline" onClick={() => outOfScope('Aprenda')}>
              Aprenda
            </button>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <SearchDialog />
            <Link to="/cart" aria-label={`Carrinho, ${count} itens`} className="relative grid size-10 place-items-center rounded-md hover:bg-surface-raised">
              <ShoppingBag className="size-5" />
              {count > 0 ? (
                <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-ink">
                  {count}
                </span>
              ) : null}
            </Link>
            {session ? (
              <>
                <Link to="/favorites" className="hidden text-sm text-text-secondary hover:text-foreground sm:inline">
                  Favoritos
                </Link>
                <Link to="/account/profile" aria-label="Perfil" className="grid size-10 place-items-center overflow-hidden rounded-full border border-line">
                {session.user.avatarUrl ? (
                  <img src={session.user.avatarUrl} alt="" className="size-full object-cover" />
                ) : (
                  <UserRound className="size-5" />
                )}
                </Link>
              </>
            ) : (
              <Link to="/login" search={{ redirect: pathname }} className="hidden text-sm font-bold text-primary sm:inline">
                Entrar
              </Link>
            )}
          </div>
        </div>
      </header>
      <RealtimeProvider />
      <main id="conteudo" className="mx-auto w-full max-w-[1200px] px-4 pt-6 pb-28 sm:px-6 lg:pb-16">
        <Outlet />
      </main>
      {hideFooter ? null : (
        <>
          <SiteHighlights />
          <SiteFooter />
        </>
      )}
      <MobileTabBar pathname={pathname} signedIn={Boolean(session)} />
    </div>
  )
}

function SearchDialog() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <button type="button" className="grid size-10 place-items-center rounded-md hover:bg-surface-raised" aria-label="Buscar NFTs" onClick={() => setOpen(true)}>
        <Search className="size-5" />
      </button>
      <DialogContent title="Buscar coleções" description="A busca atualiza o catálogo e fica na URL.">
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            setOpen(false)
            void navigate({ to: '/', search: { q: value, page: 1 } })
          }}
        >
          <label htmlFor="global-search" className="sr-only">
            Termo da busca
          </label>
          <Input id="global-search" value={value} onChange={(event) => setValue(event.target.value)} placeholder="Nome, coleção ou atributo" autoFocus />
          <button className="h-11 rounded-md bg-primary font-bold text-ink" type="submit">
            Buscar
          </button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function SiteHighlights() {
  const items = [
    {
      icon: Shield,
      title: 'Segurança da carteira',
      text: 'Proteja sua carteira e colecione arte digital verificada com confiança.',
    },
    {
      icon: Users,
      title: 'Criadores em destaque',
      text: 'Conheça artistas, estúdios e comunidades que moldam a cultura digital na rede.',
    },
    {
      icon: Bell,
      title: 'Alertas de lançamentos',
      text: 'Receba calendários de cunhagem, novidades de listas de acesso e análises do mercado.',
    },
  ]
  return (
    <section className="border-t border-primary/25 bg-ink" aria-label="Destaques da plataforma">
      <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-10 sm:px-6 lg:grid-cols-4">
        {items.map((item) => (
          <article key={item.title} className="grid content-start gap-3">
            <span className="grid size-14 place-items-center rounded-full bg-primary text-white" aria-hidden="true">
              <item.icon className="size-6" strokeWidth={2.25} />
            </span>
            <h2 className="text-sm font-bold">{item.title}</h2>
            <p className="text-sm leading-6 text-text-secondary">{item.text}</p>
          </article>
        ))}
        <LaunchNotice />
      </div>
    </section>
  )
}

function LaunchNotice() {
  const [email, setEmail] = useState('')
  const [done, setDone] = useState('')
  const [error, setError] = useState('')
  return (
    <form
      className="grid content-start gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        const value = email.trim()
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          setError('Informe um e-mail válido.')
          setDone('')
          return
        }
        setError('')
        setDone(value)
      }}
    >
      <h2 className="text-sm font-bold">Antecipe-se ao próximo lançamento</h2>
      <p className="text-sm leading-6 text-text-secondary">Receba lançamentos selecionados, histórias de criadores e novidades do mercado.</p>
      {done ? (
        <p className="text-sm text-success" role="status">Inscrição registrada para {done}.</p>
      ) : (
        <div className="flex gap-2">
          <label htmlFor="launch-email" className="sr-only">E-mail para lançamentos</label>
          <input
            id="launch-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Digite seu e-mail..."
            aria-invalid={error ? true : undefined}
            className="h-11 min-w-0 flex-1 rounded-md border border-line bg-ink px-3 text-sm"
          />
          <button type="submit" className="h-11 rounded-md bg-primary px-4 text-sm font-bold text-ink">
            Enviar
          </button>
        </div>
      )}
      {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
    </form>
  )
}

function SiteFooter() {
  return (
    <footer className="border-t border-primary/25 bg-surface-dark">
      <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-10 sm:px-6 md:grid-cols-4">
        <div>
          <p className="text-sm font-bold tracking-[0.18em]">KURIO</p>
          <p className="mt-3 text-sm text-text-secondary">Feito para colecionadores, criadores e cultura.</p>
          <p className="mt-4 text-sm">contato@email.com</p>
          <p className="text-sm text-text-secondary">+55 11 4002 8922</p>
        </div>
        <FooterColumn title="Meu perfil" items={['Meu perfil', 'Minha coleção', 'Atividade']} />
        <FooterColumn title="Central de ajuda" items={['Como comprar NFTs', 'Carteira e segurança', 'Política do mercado']} />
        <FooterColumn title="Coleções" items={['Arte digital', 'Fotografia', 'Música', 'Arte 3D']} />
      </div>
      <div className="border-t border-line px-4 py-4 text-center text-xs text-secondary">© 2026 Kurio. Propriedade digital para colecionadores.</div>
    </footer>
  )
}

function FooterColumn({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h2 className="text-sm font-bold">{title}</h2>
      <ul className="mt-3 grid gap-2">
        {items.map((item) => (
          <li key={item}>
            <button type="button" className="text-sm text-text-secondary hover:text-foreground" onClick={() => outOfScope(item)}>
              {item}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function MobileTabBar({ pathname, signedIn }: { pathname: string; signedIn: boolean }) {
  const item = (active: boolean, children: ReactNode, label: string) => (
    <span className={cn('grid place-items-center gap-1 text-[10px]', active ? 'text-primary' : 'text-secondary')}>
      {children}
      <span>{label}</span>
    </span>
  )
  return (
    <nav aria-label="Navegação móvel" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line bg-surface-card px-2 py-2 lg:hidden">
      <Link to="/" aria-label="Início">
        {item(pathname === '/', <House className="size-5" />, 'Início')}
      </Link>
      <Link to="/favorites" aria-label="Favoritos">
        {item(pathname.startsWith('/favorites'), <Heart className="size-5" />, 'Favoritos')}
      </Link>
      <Link to="/cart" aria-label="Carrinho">
        {item(pathname.startsWith('/cart'), <ShoppingBag className="size-5" />, 'Carrinho')}
      </Link>
      {signedIn ? (
        <Link to="/account/profile" aria-label="Conta">
          {item(pathname.startsWith('/account'), <UserRound className="size-5" />, 'Conta')}
        </Link>
      ) : (
        <Link to="/login" search={{ redirect: pathname }} aria-label="Entrar">
          {item(pathname.startsWith('/login'), <UserRound className="size-5" />, 'Entrar')}
        </Link>
      )}
    </nav>
  )
}
