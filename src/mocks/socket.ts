import { toSocketIo } from '@mswjs/socket.io-binding'
import { ws } from 'msw'
import { realtimeBus } from '@/mocks/bus'
import { resync } from '@/mocks/database'

type LiveSocket = {
  id: string
  userId: string | null
  close: () => void
  emit: (event: string, payload: unknown) => void
}

const sockets = new Set<LiveSocket>()
const generations = new Map<string, number>()

export function disconnectSockets() {
  for (const socket of sockets) socket.close()
}

export const realtime = ws.link('wss://realtime.kurio.local')
const realtimeSocketIo = ws.link('wss://realtime.kurio.local/socket.io/')

realtimeBus.subscribe((event) => {
  for (const socket of sockets) {
    if (event.userId && socket.userId !== event.userId) continue
    socket.emit(event.event, event.envelope)
  }
})

function onConnection(connection: Parameters<Parameters<typeof realtime.addEventListener>[1]>[0]) {
    const io = toSocketIo(connection)
    const live: LiveSocket = {
      id: crypto.randomUUID(),
      userId: null,
      close: () => connection.client.close(),
      emit: (event, payload) => io.client.emit(event, payload),
    }
    sockets.add(live)

    connection.client.addEventListener('message', (message) => {
      if (message.data === '2') connection.client.send('3')
    })

    io.client.on('session.identify', (_message, payload: { userId?: string | null; guestId?: string | null }) => {
      const identity = payload.userId || payload.guestId || 'anonymous'
      const generation = (generations.get(identity) ?? 0) + 1
      generations.set(identity, generation)
      live.userId = payload.userId ?? null
      if (generation > 1) resync(live.userId)
    })

    connection.client.addEventListener('close', () => {
      sockets.delete(live)
    })
}

export const socketHandlers = [
  realtime.addEventListener('connection', onConnection),
  realtimeSocketIo.addEventListener('connection', onConnection),
]
