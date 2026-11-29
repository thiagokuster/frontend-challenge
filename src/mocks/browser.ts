import { setupWorker } from 'msw/browser'
import { restHandlers } from '@/mocks/handlers'
import { socketHandlers } from '@/mocks/socket'

export const worker = setupWorker(...restHandlers, ...socketHandlers)
