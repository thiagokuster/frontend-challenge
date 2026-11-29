import { Link } from '@tanstack/react-router'
import { NftCard } from '@/features/catalog/nft-card'
import { useFavoriteToggle } from '@/features/favorites/use-favorites'
import { EmptyState, ErrorState } from '@/shared/ui/feedback'

export function FavoritesPage() {
  const favorites = useFavoriteToggle()
  if (favorites.isError) {
    return <ErrorState title="Não foi possível carregar os favoritos" description="Tente novamente." onRetry={favorites.refetch} />
  }
  if (favorites.items.length === 0) {
    return (
      <EmptyState
        title="Nenhum favorito ainda"
        description="Os favoritos ficam salvos na sua conta."
        action={<Link to="/" className="inline-flex h-11 items-center rounded-md bg-primary px-5 font-bold text-ink">Explorar</Link>}
      />
    )
  }
  return (
    <section>
      <h1 className="text-3xl font-bold">Favoritos</h1>
      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {favorites.items.map((nft) => (
          <NftCard key={nft.id} nft={nft} favorited onFavorite={(item) => favorites.toggle(item)} />
        ))}
      </div>
    </section>
  )
}
