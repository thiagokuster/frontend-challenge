import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { queryKeys } from '@/shared/api/keys'
import { addCartItem, applyCoupon, fetchCart, removeCartItem, removeCoupon, updateCartItem } from '@/shared/api/resources'
import { ApiError } from '@/shared/api/errors'
import { mulEth } from '@/shared/lib/money'
import { computePricing } from '@/shared/lib/pricing'
import { sessionStore } from '@/shared/session/store'
import { useSession } from '@/shared/session/use-session'
import type { Cart } from '@/shared/contracts/schemas'

export function useCartQuery() {
  const session = useSession()
  const ownerKey = session ? `user:${session.user.id}` : `guest:${typeof window === 'undefined' ? 'ssr' : sessionStore.getGuestId()}`
  return useQuery({
    queryKey: queryKeys.cart(ownerKey),
    queryFn: ({ signal }) => fetchCart(signal),
    staleTime: 0,
  })
}

export function useCartMutations() {
  const queryClient = useQueryClient()
  const session = useSession()
  const ownerKey = session ? `user:${session.user.id}` : `guest:${sessionStore.getGuestId()}`
  const key = queryKeys.cart(ownerKey)

  const update = useMutation({
    mutationFn: ({ itemId, quantity }: { itemId: string; quantity: number }) => updateCartItem(itemId, quantity),
    onMutate: async ({ itemId, quantity }) => {
      await queryClient.cancelQueries({ queryKey: key })
      const previous = queryClient.getQueryData<Cart>(key)
      if (previous) {
        const items = previous.items
          .map((item) => (item.id === itemId ? { ...item, quantity, lineTotal: mulEth(item.unitPrice, quantity) } : item))
          .filter((item) => item.quantity > 0)
        const pricing = computePricing(items, previous.coupon?.percent ?? 0, null)
        queryClient.setQueryData<Cart>(key, { ...previous, items, pricing })
      }
      return { previous }
    },
    onError: (error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous)
      toast.error(error instanceof ApiError ? error.message : 'Não foi possível atualizar o carrinho.')
    },
    onSuccess: (cart) => queryClient.setQueryData(key, cart),
  })

  const remove = useMutation({
    mutationFn: (itemId: string) => removeCartItem(itemId),
    onSuccess: (cart) => {
      queryClient.setQueryData(key, cart)
      toast.success('Item removido do carrinho.')
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Não foi possível remover o item.'),
  })

  const add = useMutation({
    mutationFn: addCartItem,
    onSuccess: (cart) => {
      queryClient.setQueryData(key, cart)
      toast.success('NFT adicionado ao carrinho.')
    },
  })

  const coupon = useMutation({
    mutationFn: (code: string) => applyCoupon(code),
    onSuccess: (cart) => {
      queryClient.setQueryData(key, cart)
      toast.success('Cupom aplicado.')
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Cupom inválido.'),
  })

  const clearCoupon = useMutation({
    mutationFn: removeCoupon,
    onSuccess: (cart) => queryClient.setQueryData(key, cart),
  })

  return { update, remove, add, coupon, clearCoupon }
}
