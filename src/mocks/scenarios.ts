export const SCENARIOS = [
  'default',
  'slow-network',
  'server-error',
  'offline',
  'session-expired',
  'payment-declined',
  'order-timeout',
  'wallet-rejected',
  'empty-catalog',
  'out-of-order',
  'unauthorized',
  'price-change',
  'sold-out',
] as const

export type Scenario = (typeof SCENARIOS)[number]

const SCENARIO_KEY = 'kurio.scenario'

export function getScenario(): Scenario {
  const stored = localStorage.getItem(SCENARIO_KEY)
  if (SCENARIOS.includes(stored as Scenario)) return stored as Scenario
  const fallback = import.meta.env.VITE_DEFAULT_SCENARIO
  if (SCENARIOS.includes(fallback as Scenario)) return fallback as Scenario
  return 'default'
}

export function setScenario(scenario: Scenario) {
  localStorage.setItem(SCENARIO_KEY, scenario)
}

export async function waitForScenario(requestUrl: string) {
  const scenario = getScenario()
  if (scenario === 'slow-network') {
    await delay(1600)
    return
  }
  if (scenario === 'out-of-order') {
    const page = Number(new URL(requestUrl, 'http://kurio.local').searchParams.get('page') ?? '1')
    await delay(page <= 1 ? 900 : 60)
    return
  }
  await delay(30)
}

function delay(ms: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}
