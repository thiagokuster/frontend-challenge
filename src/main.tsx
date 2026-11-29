import { setApiGate, setApiStarter } from '@/shared/api/gate'
import { yieldToMain } from '@/shared/lib/yield'
import '@/styles/globals.css'

function applyControls() {
  const params = new URLSearchParams(window.location.search)
  if (params.get('reset') === '1') {
    localStorage.removeItem('kurio.db.v1')
    localStorage.removeItem('kurio.session')
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('kurio.order-attempt.') || key.startsWith('kurio.checkout.')) localStorage.removeItem(key)
    }
  }
  const scenario = params.get('scenario')
  if (scenario) localStorage.setItem('kurio.scenario', scenario)
}

async function startMocks() {
  if (import.meta.env.VITE_ENABLE_MOCKS === 'false') return
  await yieldToMain()
  const { worker } = await import('@/mocks/browser')
  await yieldToMain()
  await worker.start({
    onUnhandledRequest: 'bypass',
    serviceWorker: { url: '/mockServiceWorker.js' },
    quiet: true,
  })
  await yieldToMain()
  const { socketHandlers } = await import('@/mocks/socket')
  worker.use(...socketHandlers)
  requestIdleCallback(() => {
    void import('@/mocks/control').then(({ installControl }) => installControl())
  }, { timeout: 2500 })
}

async function boot() {
  applyControls()
  setApiGate(
    new Promise((resolve, reject) => {
      setApiStarter(() => {
        startMocks().then(resolve, reject)
      })
    }),
  )
  await yieldToMain()
  const { createRoot } = await import('react-dom/client')
  await yieldToMain()
  const { StrictMode } = await import('react')
  await yieldToMain()
  const { App } = await import('@/app/app')
  const root = document.getElementById('root')
  if (!root) return
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

void boot()
