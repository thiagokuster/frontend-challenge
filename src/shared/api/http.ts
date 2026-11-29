import axios from 'axios'
import { normalizeError } from '@/shared/api/errors'
import { waitForApi } from '@/shared/api/gate'
import { sessionStore } from '@/shared/session/store'

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 8000,
  headers: { 'Content-Type': 'application/json' },
})

http.interceptors.request.use(async (config) => {
  await waitForApi()
  const token = sessionStore.getToken()
  const preset = config.headers.get('Authorization')
  config.headers.set('X-Guest-Id', sessionStore.getGuestId())
  if (token) config.headers.set('Authorization', `Bearer ${token}`)
  const sent =
    token ?? (typeof preset === 'string' && preset.startsWith('Bearer ') ? preset.slice('Bearer '.length) : null)
  ;(config as { kurioToken?: string | null }).kurioToken = sent
  return config
})

http.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const sent = axios.isAxiosError(error) ? (error.config as { kurioToken?: string | null } | undefined)?.kurioToken : null
    const apiError = normalizeError(error)
    if (apiError.status === 401 && apiError.code !== 'INVALID_CREDENTIALS' && sent && sent === sessionStore.getToken()) {
      sessionStore.expire()
    }
    return Promise.reject(apiError)
  },
)
