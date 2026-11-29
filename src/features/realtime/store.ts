import { useSyncExternalStore } from 'react'

export type RealtimeStatus = 'connecting' | 'connected' | 'reconnecting' | 'offline'

let status: RealtimeStatus = 'connecting'
let lastEventId = ''
const listeners = new Set<() => void>()

function emit() {
  for (const listener of listeners) listener()
}

export const realtimeStore = {
  setStatus(next: RealtimeStatus) {
    status = next
    emit()
  },
  setLastEvent(id: string) {
    lastEventId = id
    emit()
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  getStatus: () => status,
  getLastEvent: () => lastEventId,
}

const versions = new Map<string, number>()
const seen = new Set<string>()

export function acceptEvent(id: string, resourceKey: string, version: number) {
  if (seen.has(id)) return false
  if (seen.size > 500) {
    const oldest = seen.values().next().value
    if (oldest) seen.delete(oldest)
  }
  const current = versions.get(resourceKey) ?? 0
  if (version < current) return false
  seen.add(id)
  versions.set(resourceKey, version)
  return true
}

export function resetRealtimeMemory() {
  versions.clear()
  seen.clear()
}

export function useRealtimeStatus() {
  return useSyncExternalStore(realtimeStore.subscribe, realtimeStore.getStatus, () => 'connecting' as const)
}

export function useLastEventId() {
  return useSyncExternalStore(realtimeStore.subscribe, realtimeStore.getLastEvent, () => '')
}
