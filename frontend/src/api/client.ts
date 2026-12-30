const baseUrl = (import.meta.env.VITE_API_BASE_URL?.trim() || '/api').replace(/\/+$/, '')

export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`API request failed with HTTP ${status}`)
  }
}

export interface LoginCredentials {
  email: string
  password: string
}

interface LoginResponse {
  accessToken: string
  tokenType: 'Bearer'
  expiresIn: number
}

export async function apiRequest<T>(path: `/${string}`, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')

  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers,
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
  })
  if (!response.ok) throw new ApiError(response.status)

  return response.status === 204 ? undefined as T : response.json() as Promise<T>
}

function isLoginResponse(value: unknown): value is LoginResponse {
  return typeof value === 'object' && value !== null &&
    'accessToken' in value && typeof value.accessToken === 'string' && /^\S+$/.test(value.accessToken) &&
    'tokenType' in value && value.tokenType === 'Bearer' &&
    'expiresIn' in value && typeof value.expiresIn === 'number' &&
    Number.isInteger(value.expiresIn) && value.expiresIn > 0 && value.expiresIn <= 900
}

export async function login(credentials: LoginCredentials, signal: AbortSignal) {
  const response = await apiRequest<unknown>('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
    signal,
  })

  if (!isLoginResponse(response)) throw new Error('Invalid login response')
  return response
}
