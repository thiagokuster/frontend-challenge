import { Link, useNavigate } from '@tanstack/react-router'
import type { MouseEvent, ReactNode } from 'react'

export function scrollCatalogIntoView() {
  let tries = 0
  const tick = () => {
    const target = document.getElementById('catalog')
    if (!target || window.location.pathname !== '/') {
      if (tries++ < 24) window.setTimeout(tick, 50)
      return
    }
    if (target.getBoundingClientRect().top > 120) {
      target.scrollIntoView({ block: 'start', behavior: 'smooth' })
    }
    if (tries++ < 8 && target.getBoundingClientRect().top > 120) window.setTimeout(tick, 120)
  }
  tick()
}

export function MarketLink({
  className,
  activeClassName,
  children,
}: {
  className?: string
  activeClassName?: string
  children: ReactNode
}) {
  const navigate = useNavigate()
  return (
    <Link
      to="/"
      hash="catalog"
      activeOptions={{ exact: true, includeHash: true }}
      className={className}
      activeProps={activeClassName ? { className: activeClassName } : undefined}
      onClick={(event: MouseEvent) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
        event.preventDefault()
        void navigate({ to: '/', hash: 'catalog', resetScroll: false }).finally(() => {
          scrollCatalogIntoView()
        })
      }}
    >
      {children}
    </Link>
  )
}
