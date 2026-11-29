import { useSyncExternalStore } from 'react'
import { sessionStore } from '@/shared/session/store'

export function useSession() {
  return useSyncExternalStore(sessionStore.subscribe, sessionStore.getSnapshot, () => null)
}
