export class MockError extends Error {
  readonly status: number
  readonly code: string
  readonly fieldErrors?: Record<string, string>
  readonly details?: unknown

  constructor(
    status: number,
    code: string,
    message: string,
    extras?: { fieldErrors?: Record<string, string>; details?: unknown },
  ) {
    super(message)
    this.name = 'MockError'
    this.status = status
    this.code = code
    this.fieldErrors = extras?.fieldErrors
    this.details = extras?.details
  }
}
