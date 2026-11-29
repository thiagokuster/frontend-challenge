import axios from 'axios'
import { apiErrorSchema } from '@/shared/contracts/schemas'

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fieldErrors: Record<string, string>
  readonly details: unknown
  readonly retryable: boolean
  readonly isNetwork: boolean

  constructor(options: {
    message: string
    status?: number
    code?: string
    fieldErrors?: Record<string, string>
    details?: unknown
    retryable?: boolean
    isNetwork?: boolean
  }) {
    super(options.message)
    this.name = 'ApiError'
    this.status = options.status ?? 0
    this.code = options.code ?? 'UNKNOWN'
    this.fieldErrors = options.fieldErrors ?? {}
    this.details = options.details
    this.retryable = options.retryable ?? false
    this.isNetwork = options.isNetwork ?? false
  }
}

export function normalizeError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  if (axios.isAxiosError(error)) {
    if (error.code === 'ERR_CANCELED') {
      return new ApiError({ message: 'Consulta cancelada.', code: 'CANCELED', status: 0 })
    }
    const parsed = apiErrorSchema.safeParse(error.response?.data)
    if (parsed.success) {
      const status = error.response?.status ?? 0
      return new ApiError({
        message: parsed.data.error.message,
        status,
        code: parsed.data.error.code,
        fieldErrors: parsed.data.error.fieldErrors,
        details: parsed.data.error.details,
        retryable: parsed.data.error.retryable ?? status >= 500,
      })
    }
    if (!error.response) {
      const timeout = error.code === 'ECONNABORTED'
      return new ApiError({
        message: timeout
          ? 'A simulação não respondeu a tempo. A tentativa pode ser reenviada com segurança.'
          : 'Sem conexão com a API simulada.',
        code: timeout ? 'TIMEOUT' : 'NETWORK',
        retryable: true,
        isNetwork: true,
      })
    }
    return new ApiError({
      message: 'Não foi possível concluir a operação.',
      status: error.response.status,
      code: 'HTTP_ERROR',
      retryable: error.response.status >= 500,
    })
  }
  return new ApiError({ message: 'Erro inesperado.' })
}
