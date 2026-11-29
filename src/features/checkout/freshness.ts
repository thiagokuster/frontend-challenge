import { useSyncExternalStore } from 'react'

let stale = false
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

export const quoteFreshness = {
  markStale() {
    stale = true
    emit()
  },
  clear() {
    stale = false
    emit()
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  getSnapshot() {
    return stale
  },
}

export function useQuoteStale() {
  return useSyncExternalStore(quoteFreshness.subscribe, quoteFreshness.getSnapshot, () => false)
}
