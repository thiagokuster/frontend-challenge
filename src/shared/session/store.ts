import type { User } from '@/shared/contracts/schemas'

const SESSION_KEY = 'kurio.session'
const GUEST_KEY = 'kurio.guest'

export type ClientSession = {
  token: string
  expiresAt: string
  user: User
}

type ExpireHandler = () => void

let snapshot: ClientSession | null = null
let booted = false
const listeners = new Set<() => void>()
let onExpire: ExpireHandler | null = null

function read(): ClientSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as ClientSession
    if (!parsed.token || !parsed.user || !parsed.expiresAt) return null
    if (new Date(parsed.expiresAt).getTime() <= Date.now()) {
      localStorage.removeItem(SESSION_KEY)
      return null
    }
    return parsed
  } catch {
    localStorage.removeItem(SESSION_KEY)
    return null
  }
}

function emit() {
  for (const listener of listeners) listener()
}

export const sessionStore = {
  boot() {
    if (booted) return
    snapshot = read()
    booted = true
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  getSnapshot(): ClientSession | null {
    return snapshot
  },
  getToken() {
    return snapshot?.token ?? null
  },
  getUser() {
    return snapshot?.user ?? null
  },
  ownerKey() {
    if (snapshot?.user) return `user:${snapshot.user.id}`
    return `guest:${this.getGuestId()}`
  },
  getGuestId() {
    let id = localStorage.getItem(GUEST_KEY)
    if (!id) {
      id = crypto.randomUUID()
      localStorage.setItem(GUEST_KEY, id)
    }
    return id
  },
  setSession(session: ClientSession) {
    snapshot = session
    localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    emit()
  },
  updateUser(user: User) {
    if (!snapshot) return
    snapshot = { ...snapshot, user }
    localStorage.setItem(SESSION_KEY, JSON.stringify(snapshot))
    emit()
  },
  clear() {
    snapshot = null
    localStorage.removeItem(SESSION_KEY)
    localStorage.removeItem(checkoutDraftKey())
    emit()
  },
  expire() {
    this.clear()
    onExpire?.()
  },
  setExpireHandler(handler: ExpireHandler) {
    onExpire = handler
  },
}

export function checkoutDraftKey(userId = snapshot?.user.id) {
  return userId ? `kurio.checkout.${userId}` : 'kurio.checkout.guest'
}

export function orderAttemptKey(userId = snapshot?.user.id) {
  return userId ? `kurio.order-attempt.${userId}` : 'kurio.order-attempt.guest'
}

export function useSessionSnapshot() {
  return snapshot
}
