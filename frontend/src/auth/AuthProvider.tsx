import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ApiError, apiRequest, login } from '../api/client'
import type { LoginCredentials, ResponseDecoder } from '../api/client'

interface Session {
  email: string
  expiresAt: number
}

interface ActiveSession extends Session {
  token: string
  requests: AbortController
}

interface AuthContextValue {
  session: Session | null
  sessionEnded: boolean
  signIn: (credentials: LoginCredentials) => Promise<void>
  signOut: () => void
  request: <T>(path: `/${string}`, init?: RequestInit, decode?: ResponseDecoder<T>) => Promise<T>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [session, setSession] = useState<Session | null>(null)
  const [sessionEnded, setSessionEnded] = useState(false)
  const active = useRef<ActiveSession | null>(null)
  const attempt = useRef<AbortController | null>(null)

  const endSession = useCallback((expired = false) => {
    const previous = active.current
    active.current = null
    attempt.current?.abort()
    attempt.current = null
    previous?.requests.abort()
    queryClient.clear()
    setSession(null)
    setSessionEnded(expired)
  }, [queryClient])

  useEffect(() => {
    if (!session) return

    function checkExpiry() {
      if (active.current && Date.now() >= active.current.expiresAt) endSession(true)
    }

    const timer = window.setTimeout(checkExpiry, Math.max(0, session.expiresAt - Date.now()))
    document.addEventListener('visibilitychange', checkExpiry)
    window.addEventListener('pageshow', checkExpiry)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', checkExpiry)
      window.removeEventListener('pageshow', checkExpiry)
    }
  }, [session, endSession])

  useEffect(() => () => {
    attempt.current?.abort()
    active.current?.requests.abort()
  }, [])

  async function signIn(credentials: LoginCredentials) {
    attempt.current?.abort()
    const controller = new AbortController()
    attempt.current = controller
    const startedAt = Date.now()
    const email = credentials.email.trim().toLowerCase()

    try {
      const { accessToken, expiresIn } = await login({ email, password: credentials.password }, controller.signal)
      controller.signal.throwIfAborted()
      const next = { email, expiresAt: startedAt + expiresIn * 1000 }
      if (next.expiresAt <= Date.now()) throw new Error('Login response has expired')

      active.current?.requests.abort()
      queryClient.clear()
      active.current = { ...next, token: accessToken, requests: new AbortController() }
      setSession(next)
      setSessionEnded(false)
    } finally {
      if (attempt.current === controller) attempt.current = null
    }
  }

  async function request<T>(path: `/${string}`, init: RequestInit = {}, decode?: ResponseDecoder<T>) {
    const current = active.current
    if (!current) throw new ApiError(401)
    if (Date.now() >= current.expiresAt) {
      endSession(true)
      throw new ApiError(401)
    }

    const headers = new Headers(init.headers)
    headers.set('Authorization', `Bearer ${current.token}`)
    const sessionSignal = current.requests.signal
    const signal = init.signal ? AbortSignal.any([init.signal, sessionSignal]) : sessionSignal

    try {
      const result = await apiRequest<T>(path, { ...init, headers, signal }, decode)
      signal.throwIfAborted()
      if (Date.now() >= current.expiresAt) throw new ApiError(401)
      return result
    } catch (error) {
      if (error instanceof ApiError && error.status === 401 && active.current === current) {
        endSession(true)
      }
      throw error
    }
  }

  return (
    <AuthContext.Provider value={{ session, sessionEnded, signIn, signOut: () => endSession(), request }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('AuthProvider is required')
  return auth
}
