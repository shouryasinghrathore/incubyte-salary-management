import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { AuthProvider, useAuth } from './auth/AuthProvider'

const token = 'synthetic-access-token'
const credentials = { email: 'hr@example.test', password: 'synthetic-password' }
const loginResponse = (expiresIn = 60) => Response.json({ accessToken: token, tokenType: 'Bearer', expiresIn })

function setup(path = '/', queryClient = new QueryClient()) {
  render(<MemoryRouter initialEntries={[path]}><App queryClient={queryClient} /></MemoryRouter>)
  return queryClient
}

function submitLogin() {
  fireEvent.change(screen.getByLabelText(/^Work email/), { target: { value: credentials.email } })
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: credentials.password } })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('guards a deep link, announces pending login, and returns to the requested page', async () => {
  let resolveLogin!: (response: Response) => void
  const fetch = vi.fn((path: string) => path.endsWith('/auth/login')
    ? new Promise<Response>((resolve) => { resolveLogin = resolve })
    : Promise.resolve(Response.json(path.includes('/analytics/summary')
      ? { asOf: '2026-12-31', employeeCount: 0, salariedCount: 0, unsalariedCount: 0, byCurrency: [] }
      : path.includes('/analytics') ? { asOf: '2026-12-31', items: [] } : [])))
  vi.stubGlobal('fetch', fetch)
  setup('/analytics')

  expect(screen.getByRole('heading', { name: 'Sign in' })).toBeTruthy()
  expect(screen.queryByRole('navigation', { name: 'Workspace' })).toBeNull()
  submitLogin()

  await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Signing in'))
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Signing in…' }).disabled).toBe(true)
  expect(fetch).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({
    method: 'POST',
    body: JSON.stringify(credentials),
  }))

  resolveLogin(loginResponse())
  expect(await screen.findByRole('heading', { name: 'Analytics' })).toBeTruthy()
  expect(await screen.findByText('No active employees match these filters.')).toBeTruthy()
  expect(localStorage.length).toBe(0)
  expect(sessionStorage.length).toBe(0)
})

it.each([
  [401, 'The email or password is incorrect.'],
  [429, 'Too many sign-in attempts. Try again in a minute.'],
  [503, 'The sign-in service is unavailable. Try again.'],
])('announces an accessible error and permits retry after HTTP %s', async (status, message) => {
  vi.stubGlobal('fetch', vi.fn()
    .mockResolvedValueOnce(Response.json({ message: 'internal detail' }, { status }))
    .mockResolvedValueOnce(loginResponse()))
  setup()
  submitLogin()

  expect((await screen.findByRole('alert')).textContent).toContain(message)
  await waitFor(() => expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy())
  submitLogin()

  expect(await screen.findByRole('heading', { name: 'Compensation workspace' })).toBeTruthy()
})

it('rejects a malformed success response without opening the workspace', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
    Response.json({ accessToken: token, tokenType: 'Bearer', expiresIn: '60' }),
  ))
  setup()
  submitLogin()

  expect((await screen.findByRole('alert')).textContent).toContain('The sign-in service is unavailable.')
  expect(screen.getByRole('heading', { name: 'Sign in' })).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Compensation workspace' })).toBeNull()
})

it('groups navigation in the mobile drawer and removes cached HR data on logout', async () => {
  vi.stubGlobal('fetch', vi.fn(async (path: string) => path.endsWith('/auth/login') ? loginResponse() : Response.json(path.includes('/analytics/summary') ? { asOf: '2026-12-31', employeeCount: 0, salariedCount: 0, unsalariedCount: 0, byCurrency: [] } : [])))
  const queryClient = setup()
  submitLogin()
  await screen.findByRole('heading', { name: 'Compensation workspace' })

  fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }))
  const nav = await screen.findByRole('navigation', { name: 'Workspace' })
  expect(nav).toBeTruthy()
  fireEvent.click(screen.getByRole('link', { name: 'CSV workflows' }))
  expect(await screen.findByRole('heading', { name: 'CSV workflows' })).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole('navigation', { name: 'Workspace' })).toBeNull())

  queryClient.setQueryData(['protected', 'example'], 'synthetic HR data')
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy()
  expect(queryClient.getQueryData(['protected', 'example'])).toBeUndefined()
})

it('ends the session and clears the query cache at the access token deadline', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-31T00:00:00Z'))
  vi.stubGlobal('fetch', vi.fn(async (path: string) => path.endsWith('/auth/login') ? loginResponse() : Response.json(path.includes('/analytics/summary') ? { asOf: '2026-12-31', employeeCount: 0, salariedCount: 0, unsalariedCount: 0, byCurrency: [] } : [])))
  const queryClient = setup()
  submitLogin()
  await act(() => vi.advanceTimersByTimeAsync(0))
  expect(screen.getByRole('heading', { name: 'Compensation workspace' })).toBeTruthy()
  queryClient.setQueryData(['protected', 'example'], 'synthetic HR data')

  await act(() => vi.advanceTimersByTimeAsync(60_000))

  expect(screen.getByRole('heading', { name: 'Sign in' })).toBeTruthy()
  expect(screen.getByRole('alert').textContent).toContain('Your session ended.')
  expect(queryClient.getQueryData(['protected', 'example'])).toBeUndefined()
})

function ProtectedRequest() {
  const { session, signIn, request } = useAuth()
  useQuery({
    queryKey: ['protected', 'example'],
    enabled: Boolean(session),
    queryFn: ({ signal }) => request('/departments', { signal }),
    retry: false,
  })

  return session
    ? <p>Signed in</p>
    : <button onClick={() => void signIn(credentials)}>Start session</button>
}

it('sends the bearer token on protected requests and clears the session on a protected 401', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(loginResponse())
    .mockResolvedValueOnce(Response.json({}, { status: 401 }))
  vi.stubGlobal('fetch', fetch)
  const queryClient = new QueryClient()
  queryClient.setQueryData(['protected', 'other'], 'synthetic HR data')
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider><ProtectedRequest /></AuthProvider>
    </QueryClientProvider>,
  )

  fireEvent.click(screen.getByRole('button', { name: 'Start session' }))
  await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2))
  expect((fetch.mock.calls[1][1].headers as Headers).get('Authorization')).toBe(`Bearer ${token}`)
  await screen.findByRole('button', { name: 'Start session' })
  expect(queryClient.getQueryData(['protected', 'other'])).toBeUndefined()
})
