import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import { bumpFirstCartPrice, debugState, emitDuplicateNftEvent, emitStaleNftEvent, resetDatabase } from '@/mocks/database'
import { disconnectSockets } from '@/mocks/socket'
import { SCENARIOS, setScenario, type Scenario } from '@/mocks/scenarios'

export function installControl() {
  window.__kurio = {
    reset() {
      resetDatabase()
      localStorage.removeItem('kurio.session')
      window.location.assign('/?reset=1')
    },
    setScenario(name: string) {
      setScenario(name as Scenario)
      const url = new URL(window.location.href)
      url.searchParams.set('scenario', name)
      window.location.assign(url.toString())
    },
    bumpPrice: () => bumpFirstCartPrice(),
    emitDuplicate: () => emitDuplicateNftEvent(),
    emitStale: () => emitStaleNftEvent(),
    disconnect: () => disconnectSockets(),
    getState: () => debugState(),
  }
  const host = document.createElement('div')
  document.body.appendChild(host)
  createRoot(host).render(<ScenarioDock />)
}

function ScenarioDock() {
  const [open, setOpen] = useState(false)
  return (
    <div className="fixed bottom-20 left-3 z-50 text-xs lg:bottom-4">
      <button type="button" className="rounded-full bg-surface-raised px-3 py-2 text-text-secondary" onClick={() => setOpen((value) => !value)}>
        Cenários
      </button>
      {open ? (
        <div className="mt-2 grid w-56 gap-2 rounded-xl border border-line bg-ink p-3">
          <label>
            Cenário
            <select
              className="mt-1 h-9 w-full rounded-md border border-line bg-surface-card px-2"
              defaultValue={localStorage.getItem('kurio.scenario') ?? 'default'}
              onChange={(event) => window.__kurio?.setScenario(event.target.value)}
            >
              {SCENARIOS.map((scenario) => (
                <option key={scenario} value={scenario}>
                  {scenario}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="text-left text-primary" onClick={() => void window.__kurio?.bumpPrice()}>
            Preço +10%
          </button>
          <button type="button" className="text-left text-primary" onClick={() => void window.__kurio?.emitDuplicate()}>
            Evento duplicado
          </button>
          <button type="button" className="text-left text-primary" onClick={() => void window.__kurio?.emitStale()}>
            Evento antigo
          </button>
          <button type="button" className="text-left text-primary" onClick={() => window.__kurio?.disconnect()}>
            Desconectar socket
          </button>
          <button type="button" className="text-left text-danger" onClick={() => window.__kurio?.reset()}>
            Resetar dados
          </button>
        </div>
      ) : null}
    </div>
  )
}

declare global {
  interface Window {
    __kurio?: {
      reset: () => void
      setScenario: (name: string) => void
      bumpPrice: () => Promise<unknown>
      emitDuplicate: () => Promise<void>
      emitStale: () => Promise<void>
      disconnect: () => void
      getState: () => unknown
    }
  }
}
