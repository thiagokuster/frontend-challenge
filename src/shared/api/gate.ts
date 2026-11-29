let pending: Promise<void> = Promise.resolve()
let starter: (() => void) | null = null
let started = false

export function setApiGate(promise: Promise<void>) {
  pending = promise
}

export function setApiStarter(start: () => void) {
  starter = start
}

export function startApiWhenIdle() {
  if (started) return
  started = true
  const run = () => starter?.()
  requestIdleCallback(run, { timeout: 1500 })
}

export function waitForApi() {
  return pending
}
