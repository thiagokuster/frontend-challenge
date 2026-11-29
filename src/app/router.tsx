import { createRootRoute, createRoute, createRouter, lazyRouteComponent, redirect } from '@tanstack/react-router'
import { AppShell } from '@/app/shell'
import { HomePage } from '@/features/catalog/home-page'
import { DetailPage } from '@/features/nft/detail-page'
import { parseCatalogSearch } from '@/shared/lib/catalog-search'
import { sessionStore } from '@/shared/session/store'

function safeRedirect(value: unknown) {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : '/'
}

function requireAuth(pathname: string, searchStr: string) {
  sessionStore.boot()
  if (!sessionStore.getToken()) {
    throw redirect({
      to: '/login',
      search: { redirect: `${pathname}${searchStr}` },
    })
  }
}

const rootRoute = createRootRoute({
  component: AppShell,
  notFoundComponent: () => (
    <div className="py-20 text-center">
      <h1 className="text-3xl font-bold">Página não encontrada</h1>
      <p className="mt-2 text-sm text-secondary">Esse endereço não faz parte do marketplace.</p>
    </div>
  ),
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  validateSearch: (search: Record<string, unknown>) => parseCatalogSearch(search),
  component: HomePage,
})

const nftRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/nfts/$nftId',
  component: DetailPage,
})

const cartRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/cart',
  component: lazyRouteComponent(() => import('@/features/cart/cart-page'), 'CartPage'),
})

const checkoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/checkout',
  beforeLoad: ({ location }) => requireAuth(location.pathname, location.searchStr),
  component: lazyRouteComponent(() => import('@/features/checkout/checkout-page'), 'CheckoutPage'),
})

const orderRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/orders/$orderId',
  beforeLoad: ({ location }) => requireAuth(location.pathname, location.searchStr),
  component: lazyRouteComponent(() => import('@/features/orders/order-page'), 'OrderPage'),
})

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  validateSearch: (search: Record<string, unknown>) => ({ redirect: safeRedirect(search.redirect) }),
  component: lazyRouteComponent(() => import('@/features/auth/auth-pages'), 'LoginPage'),
})

const registerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/register',
  validateSearch: (search: Record<string, unknown>) => ({ redirect: safeRedirect(search.redirect) }),
  component: lazyRouteComponent(() => import('@/features/auth/auth-pages'), 'RegisterPage'),
})

const profileRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/account/profile',
  beforeLoad: ({ location }) => requireAuth(location.pathname, location.searchStr),
  component: lazyRouteComponent(() => import('@/features/profile/profile-page'), 'ProfilePage'),
})

const walletsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/account/wallets',
  beforeLoad: ({ location }) => requireAuth(location.pathname, location.searchStr),
  component: lazyRouteComponent(() => import('@/features/wallets/wallets-page'), 'WalletsPage'),
})

const favoritesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/favorites',
  beforeLoad: ({ location }) => requireAuth(location.pathname, location.searchStr),
  component: lazyRouteComponent(() => import('@/features/favorites/favorites-page'), 'FavoritesPage'),
})

const routeTree = rootRoute.addChildren([
  indexRoute,
  nftRoute,
  cartRoute,
  checkoutRoute,
  orderRoute,
  loginRoute,
  registerRoute,
  profileRoute,
  walletsRoute,
  favoritesRoute,
])

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  scrollRestoration: true,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
