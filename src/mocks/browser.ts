import { setupWorker } from 'msw/browser'
import { restHandlers } from '@/mocks/handlers'

export const worker = setupWorker(...restHandlers)
