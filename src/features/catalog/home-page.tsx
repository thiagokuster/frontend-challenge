import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { NftCard, NftCardSkeleton } from '@/features/catalog/nft-card'
import { useFavoriteToggle } from '@/features/favorites/use-favorites'
import { ApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/keys'
import { fetchFeatured, fetchNfts } from '@/shared/api/resources'
import type { CatalogParams } from '@/shared/lib/catalog-search'
import { catalogFromSearch, catalogSearchToQuery } from '@/shared/lib/catalog-search'
import { NETWORK_LABEL, type Network } from '@/shared/lib/pricing'
import { ErrorState, EmptyState } from '@/shared/ui/feedback'
import { cn } from '@/shared/lib/cn'
import { LcpSlot } from '@/shared/ui/lcp-image'
import { IconArrow } from '@/shared/ui/icons'
import { scrollCatalogIntoView } from '@/shared/ui/market-link'

const SORT_LABEL = {
  recent: 'Listados recentemente',
  'price-asc': 'Menor preço',
  'price-desc': 'Maior preço',
  name: 'Nome',
} as const

export function HomePage() {
  const search = catalogFromSearch(useSearch({ from: '/' }))
  const navigate = useNavigate({ from: '/' })
  const [draftQuery, setDraftQuery] = useState(search.q)
  const [min, setMin] = useState(search.priceMin)
  const [max, setMax] = useState(search.priceMax)
  const [slide, setSlide] = useState(0)

  useEffect(() => setDraftQuery(search.q), [search.q])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (draftQuery === search.q) return
      void navigate({ search: catalogSearchToQuery({ ...search, q: draftQuery, page: 1 }), replace: true, resetScroll: false })
    }, 300)
    return () => window.clearTimeout(timer)
  }, [draftQuery, navigate, search.q, search])

  const list = useQuery({
    queryKey: queryKeys.nfts(search),
    queryFn: ({ signal }) => fetchNfts(search, signal),
    placeholderData: keepPreviousData,
  })
  const featured = useQuery({
    queryKey: queryKeys.featured,
    queryFn: ({ signal }) => fetchFeatured(signal),
  })
  const favorites = useFavoriteToggle()

  function update(partial: Partial<CatalogParams>, resetPage = true) {
    void navigate({
      search: catalogSearchToQuery({ ...search, ...partial, page: resetPage ? 1 : (partial.page ?? search.page) }),
      resetScroll: false,
    }).then(() => {
      document.getElementById('catalog')?.scrollIntoView({ block: 'start' })
    })
  }

  const pages = Math.max(1, Math.ceil((list.data?.total ?? 0) / (list.data?.pageSize ?? 9)))
  const slides = [
    {
      eyebrow: 'Bem-vindo à Kurio',
      title: 'SEJA DONO DO FUTURO DA ARTE DIGITAL',
      text: 'Descubra NFTs selecionados de criadores emergentes e consagrados. Colecione arte digital rara, apoie artistas e tenha uma parte da cultura da internet.',
      image: '/images/nfts/emerald-ape.jpg',
      alt: 'Colecionável Emerald Ape com jaqueta verde',
      action: 'Explorar',
    },
    {
      eyebrow: 'Lançamentos gênesis',
      title: 'EDIÇÃO LIMITADA DIRETO DOS CRIADORES',
      text: 'Colecione edições escassas antes da revelação pública e acompanhe a procedência de cada obra.',
      image: featured.data?.items[0]?.image ?? '/images/nfts/sage-nomad.jpg',
      alt: featured.data?.items[0]?.name ?? 'NFT em destaque',
      action: 'Ver NFT',
      href: featured.data?.items[0]?.id,
    },
  ]

  const current = slides[slide] ?? slides[0]

  return (
    <div className="grid gap-10">
      <section className="grid overflow-hidden rounded-[20px] bg-surface-card lg:min-h-[460px] lg:grid-cols-2" aria-roledescription="carrossel" aria-label="Destaques">
        <div className="flex flex-col p-6 sm:p-10 lg:p-12">
          <p className="text-sm text-text-secondary">{current?.eyebrow}</p>
          <h1 className="mt-4 max-w-[14ch] text-[32px] leading-tight font-bold tracking-[0.04em] text-white md:text-[43px] md:leading-[1.15]">
            {current?.title}
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-text-secondary md:text-base">{current?.text}</p>
          {current?.href ? (
            <a href={`/nfts/${current.href}`} className="mt-8 inline-flex h-11 w-fit items-center rounded-md bg-primary px-6 font-bold text-ink">
              {current.action}
            </a>
          ) : (
            <a
              href="#catalog"
              className="mt-8 inline-flex h-11 w-fit items-center rounded-md bg-primary px-6 font-bold text-ink"
              onClick={(event) => {
                event.preventDefault()
                void navigate({ search: catalogSearchToQuery(search), hash: 'catalog', resetScroll: false })
                scrollCatalogIntoView()
              }}
            >
              EXPLORAR
            </a>
          )}
          <div className="mt-auto flex w-full justify-center gap-1 pt-10" role="tablist" aria-label="Slides do destaque">
            {slides.map((item, index) => (
              <button
                key={item.eyebrow}
                type="button"
                role="tab"
                aria-label={`Slide ${index + 1}`}
                aria-selected={index === slide}
                className="grid size-8 place-items-center"
                onClick={() => setSlide(index)}
              >
                <span className={cn('size-2 rounded-full', index === slide ? 'bg-primary' : 'bg-line-soft')} />
              </button>
            ))}
          </div>
        </div>
        <LcpSlot
          src={current?.image ?? '/images/nfts/emerald-ape.jpg'}
          alt={current?.alt ?? ''}
          width={720}
          height={720}
          className="h-full min-h-[280px] w-full object-cover lg:min-h-[460px]"
        />
      </section>

      <section id="catalog" className="grid scroll-mt-20 gap-6 lg:grid-cols-[260px_1fr]">
        <aside className="h-fit rounded-2xl bg-surface-card p-5" aria-label="Filtros">
          <h2 className="text-lg font-bold">Coleções</h2>
          <ul className="mt-4 grid gap-2">
            {list.data?.facets.categories.map((category) => {
              const checked = search.categories.includes(category.id)
              return (
                <li key={category.id}>
                  <label className="flex cursor-pointer items-center justify-between gap-3 text-sm">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        className="accent-primary"
                        checked={checked}
                        onChange={() => {
                          const categories = checked
                            ? search.categories.filter((item) => item !== category.id)
                            : [...search.categories, category.id]
                          update({ categories })
                        }}
                      />
                      {category.label}
                    </span>
                    <span className="text-secondary">({category.count})</span>
                  </label>
                </li>
              )
            }) ?? <li className="skeleton h-40" />}
          </ul>
          <h3 className="mt-6 text-sm font-bold">Faixa de preço</h3>
          <label className="mt-3 block text-xs text-secondary">
            Preço: {min || list.data?.facets.priceMin || '0'} – {max || list.data?.facets.priceMax || '0'} ETH
            <input
              type="range"
              className="mt-2 w-full accent-primary"
              min={Number(list.data?.facets.priceMin || 0)}
              max={Number(list.data?.facets.priceMax || 20)}
              step="0.01"
              value={Number(max || list.data?.facets.priceMax || 0)}
              aria-label="Preço máximo"
              onChange={(event) => setMax(event.target.value)}
            />
          </label>
          <form
            className="mt-3 grid grid-cols-2 gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              update({ priceMin: min, priceMax: max })
            }}
          >
            <label className="sr-only" htmlFor="price-min">Preço mínimo</label>
            <input id="price-min" value={min} onChange={(event) => setMin(event.target.value)} placeholder="Mín." className="h-10 rounded-md border border-line bg-ink px-2 text-sm" />
            <label className="sr-only" htmlFor="price-max">Preço máximo</label>
            <input id="price-max" value={max} onChange={(event) => setMax(event.target.value)} placeholder="Máx." className="h-10 rounded-md border border-line bg-ink px-2 text-sm" />
            <button type="submit" className="col-span-2 h-10 rounded-md bg-primary/90 text-sm font-bold text-ink">Aplicar</button>
          </form>
          <h3 className="mt-6 text-sm font-bold">Rede</h3>
          <ul className="mt-3 grid gap-2">
            {(list.data?.facets.networks ?? []).map((network) => {
              const checked = search.networks.includes(network.id)
              return (
                <li key={network.id}>
                  <label className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        className="accent-primary"
                        checked={checked}
                        onChange={() => {
                          const networks = checked ? search.networks.filter((item) => item !== network.id) : [...search.networks, network.id]
                          update({ networks })
                        }}
                      />
                      {NETWORK_LABEL[network.id as Network] ?? network.label}
                    </span>
                    <span className="text-secondary">({network.count})</span>
                  </label>
                </li>
              )
            })}
          </ul>
          {featured.data?.items[0] ? (
            <Link to="/nfts/$nftId" params={{ nftId: featured.data.items[0].id }} className="mt-6 block overflow-hidden rounded-xl border border-line">
              <p className="px-3 pt-3 text-xs font-bold tracking-[0.14em]">NFT EM DESTAQUE</p>
              <p className="px-3 text-xs font-bold text-primary">OFERTA LIMITADA</p>
              <img src={featured.data.items[0].image} alt="" width={320} height={320} className="mt-3 aspect-square w-full object-cover" />
            </Link>
          ) : null}
        </aside>

        <div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex gap-4 text-sm" role="tablist" aria-label="Recortes do catálogo">
              {(
                [
                  ['all', 'Todos os NFTs'],
                  ['new', 'Novos lançamentos'],
                  ['trending', 'Em alta'],
                ] as const
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={search.tab === tab}
                  className={cn('inline-flex min-h-6 items-center', search.tab === tab ? 'border-b-2 border-primary text-primary' : 'text-text-secondary')}
                  onClick={() => update({ tab })}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="text-sm text-text-secondary">
              Ordenar por:{' '}
              <select
                aria-label="Ordenar por"
                className="bg-transparent font-bold text-foreground"
                value={search.sort}
                onChange={(event) => update({ sort: event.target.value as CatalogParams['sort'] })}
              >
                {Object.entries(SORT_LABEL).map(([value, label]) => (
                  <option key={value} value={value} className="bg-ink">
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-4">
            <label className="sr-only" htmlFor="catalog-search">Buscar no catálogo</label>
            <input
              id="catalog-search"
              value={draftQuery}
              onChange={(event) => setDraftQuery(event.target.value)}
              placeholder="Buscar NFTs"
              className="h-11 w-full rounded-md border border-line bg-surface-card px-3 text-sm lg:max-w-sm"
            />
          </div>

          <p className="mt-4 text-sm text-secondary" role="status">
            {list.isFetching && !list.data
              ? 'Carregando catálogo'
              : `${list.data?.total ?? 0} NFT${list.data?.total === 1 ? '' : 's'} encontrado${list.data?.total === 1 ? '' : 's'}`}
          </p>

          {list.isError ? (
            <div className="mt-6">
              <ErrorState
                title="Não foi possível carregar o catálogo"
                description={list.error instanceof ApiError ? list.error.message : 'Tente novamente.'}
                onRetry={() => void list.refetch()}
              />
            </div>
          ) : null}

          {list.isPending ? (
            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-live="polite">
              {Array.from({ length: 6 }, (_, index) => (
                <NftCardSkeleton key={index} />
              ))}
            </div>
          ) : null}

          {list.data && list.data.items.length === 0 ? (
            <div className="mt-6">
              <EmptyState
                title="Nenhum NFT encontrado"
                description="Ajuste a busca ou limpe os filtros para ver a coleção completa."
                action={
                  <button type="button" className="rounded-md bg-primary px-4 py-2 text-sm font-bold text-ink" onClick={() => update({ q: '', categories: [], networks: [], priceMin: '', priceMax: '', tab: 'all' })}>
                    Limpar filtros
                  </button>
                }
              />
            </div>
          ) : null}

          {list.data && list.data.items.length > 0 ? (
            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3" data-testid="catalog-grid">
              {list.data.items.map((nft) => (
                <NftCard
                  key={nft.id}
                  nft={nft}
                  favorited={favorites.ids.has(nft.id)}
                  onFavorite={(item) => favorites.toggle(item)}
                />
              ))}
            </div>
          ) : null}

          {list.data && list.data.total > list.data.pageSize ? (
            <nav className="mt-8 flex flex-wrap gap-2" aria-label="Paginação">
              {Array.from({ length: pages }, (_, index) => {
                const page = index + 1
                return (
                  <button
                    key={page}
                    type="button"
                    aria-label={`Página ${page}`}
                    aria-current={page === search.page ? 'page' : undefined}
                    className={cn('grid size-10 place-items-center rounded-md border text-sm', page === search.page ? 'border-primary text-primary' : 'border-line text-secondary')}
                    onClick={() => update({ page }, false)}
                  >
                    {page}
                  </button>
                )
              })}
              <button
                type="button"
                aria-label="Próxima página"
                className="grid size-10 place-items-center rounded-md border border-line text-secondary disabled:opacity-40"
                disabled={search.page >= pages}
                onClick={() => update({ page: search.page + 1 }, false)}
              >
                <IconArrow className="size-4 -rotate-90" />
              </button>
            </nav>
          ) : null}
        </div>
      </section>

      <Journal />
    </div>
  )
}

function Journal() {
  const posts = [
    ['12 de setembro', '6 min', 'Como funciona a propriedade de NFTs', 'Aprenda a colecionar, negociar e verificar ativos digitais.', '/images/nfts/emerald-ape.jpg'],
    ['13 de setembro', '2 min', '10 artistas digitais para acompanhar', 'Conheça criadores que moldam a cultura digital.', '/images/nfts/sage-nomad.jpg'],
    ['15 de setembro', '3 min', 'Raridade, atributos e procedência', 'Entenda raridade, procedência, direitos autorais e utilidade.', '/images/nfts/violet-nomad.jpg'],
    ['15 de setembro', '2 min', 'Como proteger sua carteira', 'Proteja sua carteira, seus ativos e sua identidade.', '/images/nfts/golden-beat.jpg'],
  ]
  return (
    <section className="grid gap-6" aria-labelledby="journal-title">
      <div className="grid gap-4 md:grid-cols-2">
        <article className="overflow-hidden rounded-2xl bg-surface-card md:flex">
          <img src="/images/nfts/sage-nomad.jpg" alt="" width={640} height={640} loading="lazy" decoding="async" fetchPriority="low" className="h-48 w-full object-cover md:h-auto md:w-40" />
          <div className="p-5">
            <h2 className="text-lg font-bold">Lançamentos gênesis de edição limitada</h2>
            <p className="mt-2 text-sm text-text-secondary">Colecione edições escassas diretamente dos criadores.</p>
            <button type="button" className="mt-4 text-sm font-bold text-primary" onClick={() => toast.message('Conteúdo editorial fora do escopo.')}>
              Explorar
            </button>
          </div>
        </article>
        <article className="overflow-hidden rounded-2xl bg-surface-card md:flex">
          <img src="/images/nfts/golden-beat.jpg" alt="" width={640} height={640} loading="lazy" decoding="async" fetchPriority="low" className="h-48 w-full object-cover md:h-auto md:w-40" />
          <div className="p-5">
            <h2 className="text-lg font-bold">Arte digital selecionada e muito mais</h2>
            <p className="mt-2 text-sm text-text-secondary">Obras que definem a cultura da coleção Kurio.</p>
            <button type="button" className="mt-4 text-sm font-bold text-primary" onClick={() => toast.message('Conteúdo editorial fora do escopo.')}>
              Explorar
            </button>
          </div>
        </article>
      </div>
      <div>
        <h2 id="journal-title" className="text-center text-2xl font-bold">Diário da Cunhagem</h2>
        <p className="mt-2 text-center text-sm text-text-secondary">Histórias, guias e insights para colecionadores.</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {posts.map(([date, minutes, title, summary, image]) => (
            <article key={title} className="rounded-2xl bg-surface-card p-4">
              <img src={image} alt="" width={640} height={640} loading="lazy" decoding="async" fetchPriority="low" className="aspect-square w-full rounded-xl object-cover" />
              <p className="mt-3 text-xs text-secondary">{date} · Leitura de {minutes}</p>
              <h3 className="mt-2 text-sm font-bold">{title}</h3>
              <p className="mt-2 text-xs leading-5 text-text-secondary">{summary}</p>
              <button type="button" className="mt-3 text-xs font-bold text-primary" onClick={() => toast.message('Artigo fora do escopo da demonstração.')}>
                Ler mais
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
