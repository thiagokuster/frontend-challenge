import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '@/shared/api/errors'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => error instanceof ApiError && error.retryable && error.code !== 'CANCELED' && failureCount < 1,
    },
    mutations: { retry: false },
  },
})
