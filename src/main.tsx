import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/app/app'
import { setApiGate, setApiStarter } from '@/shared/api/gate'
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

function startMocks() {
  if (import.meta.env.VITE_ENABLE_MOCKS === 'false') return Promise.resolve()
  return import('@/mocks/browser')
    .then(({ worker }) =>
      worker.start({
        onUnhandledRequest: 'bypass',
        serviceWorker: { url: '/mockServiceWorker.js' },
        quiet: true,
      }),
    )
    .then(() => import('@/mocks/control'))
    .then(({ installControl }) => installControl())
}

function boot() {
  applyControls()
  setApiGate(
    new Promise((resolve, reject) => {
      setApiStarter(() => {
        startMocks().then(resolve, reject)
      })
    }),
  )
  const root = document.getElementById('root')
  if (!root) return
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

boot()
