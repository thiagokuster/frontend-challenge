import { useLayoutEffect, useRef } from 'react'

const LCP_ID = 'kurio-lcp'

function staticImage() {
  return document.getElementById(LCP_ID) as HTMLImageElement | null
}

function artwork(value: string) {
  return value.split('?')[0].replace('-hero.jpg', '.jpg')
}

function sameSource(img: HTMLImageElement, src: string) {
  if (!src) return false
  const current = artwork(img.getAttribute('src') ?? img.src)
  return current.endsWith(artwork(src))
}

export function LcpSlot({
  src,
  alt,
  className,
  width,
  height,
}: {
  src: string
  alt: string
  className: string
  width: number
  height: number
}) {
  const slotRef = useRef<HTMLDivElement>(null)
  const img = typeof document === 'undefined' ? null : staticImage()
  const hasStatic = Boolean(img && sameSource(img, src))

  useLayoutEffect(() => {
    const node = staticImage()
    const slot = slotRef.current
    if (!node || !slot) return
    const mine = sameSource(node, src)
    node.hidden = !mine
    if (!mine) return
    node.alt = alt
    if (src && !sameSource(node, src)) node.src = src

    const place = () => {
      const rect = slot.getBoundingClientRect()
      if (rect.width < 1 || rect.height < 1) return
      node.style.top = `${rect.top + window.scrollY}px`
      node.style.left = `${rect.left + window.scrollX}px`
      node.style.width = `${rect.width}px`
      node.style.height = `${rect.height}px`
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(slot)
    window.addEventListener('resize', place)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', place)
      if (sameSource(node, src)) node.hidden = true
    }
  }, [alt, src])

  if (hasStatic) {
    return <div ref={slotRef} className={className} style={{ aspectRatio: `${width} / ${height}` }} aria-hidden="true" />
  }

  if (!src) return <div className={className} aria-hidden="true" />

  return <img src={src} alt={alt} width={width} height={height} className={className} fetchPriority="high" />
}
