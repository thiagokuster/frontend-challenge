import { Link } from '@tanstack/react-router'
import { Heart } from 'lucide-react'
import type { Nft } from '@/shared/contracts/schemas'
import { nftLook } from '@/shared/lib/artwork'
import { formatEth } from '@/shared/lib/money'
import { cn } from '@/shared/lib/cn'

export function NftCard({
  nft,
  favorited,
  onFavorite,
}: {
  nft: Nft
  favorited?: boolean
  onFavorite?: (nft: Nft) => void
}) {
  const look = nftLook(nft.id, nft.image)
  return (
    <article className="group min-w-0">
      <div className="relative overflow-hidden rounded-xl bg-[#efe7dc]">
        {nft.rare ? (
          <span className="absolute top-3 left-3 z-10 rounded-sm bg-primary px-2 py-1 text-[11px] font-bold text-ink">RARO</span>
        ) : null}
        {onFavorite ? (
          <button
            type="button"
            className="absolute top-3 right-3 z-10 grid size-9 place-items-center rounded-full bg-ink/70 text-foreground"
            aria-pressed={Boolean(favorited)}
            aria-label={favorited ? `Remover ${nft.name} dos favoritos` : `Favoritar ${nft.name}`}
            onClick={() => onFavorite(nft)}
          >
            <Heart className={cn('size-4', favorited && 'fill-coral text-coral')} />
          </button>
        ) : null}
        <Link to="/nfts/$nftId" params={{ nftId: nft.id }} className="block" aria-label={`Ver arte de ${nft.name}`}>
          <img
            src={look.src}
            alt=""
            width={640}
            height={640}
            className="aspect-square w-full object-cover transition duration-300 group-hover:scale-[1.03]"
            style={{ filter: look.filter }}
            loading="lazy"
          />
        </Link>
      </div>
      <div className="mt-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-medium">
            <Link to="/nfts/$nftId" params={{ nftId: nft.id }}>
              {nft.name}
            </Link>
          </h3>
          <p className="mt-1 text-xs text-secondary">{nft.collection}</p>
        </div>
        <div className="text-right">
          <p className="text-sm font-bold text-primary">{formatEth(nft.price)}</p>
          {nft.previousPrice ? (
            <p className="text-xs text-secondary">
              <span className="sr-only">Preço anterior: </span>
              {formatEth(nft.previousPrice)}
            </p>
          ) : null}
        </div>
      </div>
    </article>
  )
}

export function NftCardSkeleton() {
  return (
    <div>
      <div className="skeleton aspect-square w-full rounded-xl" />
      <div className="skeleton mt-3 h-4 w-2/3" />
      <div className="skeleton mt-2 h-4 w-1/3" />
    </div>
  )
}
