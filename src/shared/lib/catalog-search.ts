export const SORTS = ['recent', 'price-asc', 'price-desc', 'name'] as const
export const TABS = ['all', 'new', 'trending'] as const

export type SortKey = (typeof SORTS)[number]
export type CatalogTab = (typeof TABS)[number]

export type CatalogParams = {
  q: string
  categories: string[]
  networks: string[]
  priceMin: string
  priceMax: string
  sort: SortKey
  tab: CatalogTab
  page: number
}

export type CatalogRouteSearch = {
  q?: string
  categories?: string[]
  networks?: string[]
  priceMin?: string
  priceMax?: string
  sort?: SortKey
  tab?: CatalogTab
  page?: number
}

function asString(value: unknown) {
  return typeof value === 'string' ? value : ''
}

function asList(value: unknown) {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === 'string' && item.length > 0)
  return asString(value)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export function catalogFromSearch(search: CatalogRouteSearch): CatalogParams {
  return {
    q: search.q ?? '',
    categories: search.categories ?? [],
    networks: search.networks ?? [],
    priceMin: search.priceMin ?? '',
    priceMax: search.priceMax ?? '',
    sort: search.sort ?? 'recent',
    tab: search.tab ?? 'all',
    page: search.page && search.page > 0 ? search.page : 1,
  }
}

export function parseCatalogSearch(raw: Record<string, unknown>): CatalogRouteSearch {
  const sort = SORTS.find((item) => item === raw.sort)
  const tab = TABS.find((item) => item === raw.tab)
  const page = Number(raw.page)
  const categories = asList(raw.categories)
  const networks = asList(raw.networks)
  const q = asString(raw.q)
  const priceMin = asString(raw.priceMin)
  const priceMax = asString(raw.priceMax)
  return {
    q: q || undefined,
    categories: categories.length ? categories : undefined,
    networks: networks.length ? networks : undefined,
    priceMin: priceMin || undefined,
    priceMax: priceMax || undefined,
    sort,
    tab,
    page: Number.isInteger(page) && page > 1 ? page : undefined,
  }
}

export function catalogSearchToQuery(params: CatalogParams): CatalogRouteSearch {
  return {
    q: params.q || undefined,
    categories: params.categories.length ? params.categories : undefined,
    networks: params.networks.length ? params.networks : undefined,
    priceMin: params.priceMin || undefined,
    priceMax: params.priceMax || undefined,
    sort: params.sort === 'recent' ? undefined : params.sort,
    tab: params.tab === 'all' ? undefined : params.tab,
    page: params.page > 1 ? params.page : undefined,
  }
}

export function toApiParams(params: CatalogParams): Record<string, string | number> {
  return {
    q: params.q,
    categories: params.categories.join(','),
    networks: params.networks.join(','),
    priceMin: params.priceMin,
    priceMax: params.priceMax,
    sort: params.sort,
    tab: params.tab,
    page: params.page,
    pageSize: 9,
  }
}
