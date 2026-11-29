import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Toaster, toast } from 'sonner'
import { queryClient } from '@/app/query-client'
import { router } from '@/app/router'
import { startApiWhenIdle } from '@/shared/api/gate'
import { fetchSession } from '@/shared/api/resources'
import { sessionStore } from '@/shared/session/store'

export function App() {
  const [ready, setReady] = useState(() => {
    sessionStore.boot()
    return !sessionStore.getToken()
  })

  useEffect(() => {
    startApiWhenIdle()
    sessionStore.boot()
    sessionStore.setExpireHandler(() => {
      queryClient.clear()
      toast.error('Sua sessão expirou. Entre novamente para continuar.')
      const next = `${window.location.pathname}${window.location.search}`
      void router.navigate({ to: '/login', search: { redirect: next } })
    })
    const timer = window.setInterval(() => {
      const session = sessionStore.getSnapshot()
      if (session && new Date(session.expiresAt).getTime() <= Date.now()) sessionStore.expire()
    }, 5000)
    const token = sessionStore.getToken()
    if (!token) {
      setReady(true)
      return () => window.clearInterval(timer)
    }
    void fetchSession()
      .then((session) => sessionStore.setSession(session))
      .catch(() => sessionStore.clear())
      .finally(() => setReady(true))
    return () => window.clearInterval(timer)
  }, [])

  if (!ready) {
    return <div className="grid min-h-screen place-items-center text-sm text-secondary">Carregando a Kurio…</div>
  }

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster theme="dark" richColors position="top-center" closeButton />
    </QueryClientProvider>
  )
}
