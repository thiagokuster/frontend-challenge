import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { toast } from 'sonner'
import { ApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/keys'
import { addFavorite, fetchFavorites, removeFavorite } from '@/shared/api/resources'
import type { Nft } from '@/shared/contracts/schemas'
import { useSession } from '@/shared/session/use-session'

export function useFavoriteToggle() {
  const session = useSession()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const userId = session?.user.id
  const query = useQuery({
    queryKey: userId ? queryKeys.favorites(userId) : ['favorites', 'anonymous'],
    queryFn: ({ signal }) => fetchFavorites(signal),
    enabled: Boolean(userId),
  })
  const ids = new Set(query.data?.items.map((item) => item.id) ?? [])

  const mutation = useMutation({
    mutationFn: async ({ nft, remove }: { nft: Nft; remove: boolean }) => {
      if (remove) await removeFavorite(nft.id)
      else await addFavorite(nft.id)
      return nft.id
    },
    onMutate: async ({ nft, remove }) => {
      if (!userId) return
      const key = queryKeys.favorites(userId)
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<{ items: Nft[] }>(key)
      const items = previous?.items ?? []
      const next = remove ? items.filter((item) => item.id !== nft.id) : items.some((item) => item.id === nft.id) ? items : [...items, nft]
      queryClient.setQueryData(key, { items: next })
      return { previous }
    },
    onError: (error, _nftId, context) => {
      if (userId && context?.previous) queryClient.setQueryData(queryKeys.favorites(userId), context.previous)
      toast.error(error instanceof ApiError ? error.message : 'Não foi possível atualizar os favoritos.')
    },
    onSettled: async () => {
      if (userId) await queryClient.invalidateQueries({ queryKey: queryKeys.favorites(userId) })
    },
  })

  return {
    ids,
    items: query.data?.items ?? [],
    isPending: query.isPending && Boolean(userId),
    isError: query.isError,
    refetch: () => void query.refetch(),
    toggle(nft: Nft) {
      if (!session) {
        void navigate({ to: '/login', search: { redirect: window.location.pathname } })
        return
      }
      mutation.mutate({ nft, remove: ids.has(nft.id) })
    },
  }
}
