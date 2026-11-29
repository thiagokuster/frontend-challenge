export type BusEvent = {
  event: 'nft.updated' | 'order.updated' | 'realtime.resync'
  envelope: unknown
  userId: string | null
}

type Listener = (event: BusEvent) => void

const listeners = new Set<Listener>()

export const realtimeBus = {
  subscribe(listener: Listener) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  publish(event: BusEvent) {
    for (const listener of listeners) listener(event)
  },
}
