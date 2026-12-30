import { QueryClient } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from '../App'

const employee = {
  id: 'employee-1', employeeCode: 'EMP-01', firstName: 'Mira', lastName: 'Kelly',
  email: 'mira@example.test', department: { id: 1, name: 'Engineering' },
  country: { id: 2, name: 'India', code: 'IN' }, status: 'ACTIVE',
}
const current = { id: 'salary-1', amount: '12345.67', currencyCode: 'INR', effectiveFrom: '2000-01-01' }
const future = { id: 'salary-2', amount: '9999999999999.99', currencyCode: 'USD', effectiveFrom: '2099-01-01' }
const history = { id: 'salary-0', amount: '100.00', currencyCode: 'INR', effectiveFrom: '1999-01-01' }
const page = (items: unknown[], total = items.length) => ({ items, total, page: 1, pageSize: 25 })

function setup(path: string, queryClient?: QueryClient) {
  let profile = employee
  const fetch = vi.fn(async (url: string, init?: RequestInit) => {
    const { pathname } = new URL(url, 'http://local.test')
    switch (pathname) {
      case '/api/auth/login': return Response.json({ accessToken: 'test-token', tokenType: 'Bearer', expiresIn: 900 })
      case '/api/departments': return Response.json([employee.department])
      case '/api/countries': return Response.json([employee.country])
      case '/api/employees': return Response.json(init?.method === 'POST' ? employee : page([employee], 26))
      case '/api/employees/employee-1':
        if (init?.body) profile = { ...profile, ...JSON.parse(String(init.body)) }
        return Response.json(profile)
      case '/api/employees/employee-1/status':
        profile = { ...profile, ...JSON.parse(String(init?.body)) }
        return Response.json(profile)
      case '/api/employees/employee-1/salary/current': return Response.json(current)
      case '/api/employees/employee-1/salary':
        return Response.json(init?.method === 'POST' ? future : page([future, current, history]))
      default: throw new Error('Unexpected route')
    }
  })
  vi.stubGlobal('fetch', fetch)
  render(<MemoryRouter initialEntries={[path]}><App queryClient={queryClient} /></MemoryRouter>)
  fireEvent.change(screen.getByLabelText(/^Work email/), { target: { value: 'hr@example.test' } })
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'synthetic-password' } })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  return Object.assign(fetch, {
    updateProfile(changes: Partial<typeof employee>) { profile = { ...profile, ...changes } },
  })
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('debounces search and sends directory pagination and sort to the server', async () => {
  const fetch = setup('/employees')
  await screen.findByRole('link', { name: 'Mira Kelly' })
  const search = screen.getByRole('searchbox', { name: 'Search employees' })
  fireEvent.change(search, { target: { value: 'Mi' } })
  fireEvent.change(search, { target: { value: 'Mira' } })
  expect(fetch.mock.calls.some(([url]) => url.includes('search=Mi'))).toBe(false)
  await waitFor(() => expect(fetch.mock.calls.some(([url]) => url.includes('search=Mira'))).toBe(true))
  fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'lastName' } })
  await waitFor(() => expect(fetch.mock.calls.some(([url]) => url.includes('sortBy=lastName'))).toBe(true))
  fireEvent.click(screen.getByRole('button', { name: 'Next employees page' }))
  await waitFor(() => expect(fetch.mock.calls.some(([url]) => url.includes('page=2') && url.includes('search=Mira'))).toBe(true))
})

it('classifies history and sends the exact amount and UTC calendar date', async () => {
  const fetch = setup('/employees/employee-1')
  await screen.findByText('Future')
  expect(screen.getByText('Historical')).toBeTruthy()
  expect(screen.getByText('Current', { exact: true })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Add salary revision' }))
  fireEvent.change(screen.getByLabelText(/^Annual amount/), { target: { value: '9999999999999.99' } })
  fireEvent.change(screen.getByLabelText(/^Effective date/), { target: { value: '2099-01-01' } })
  fireEvent.change(screen.getByLabelText(/^Currency/), { target: { value: 'USD' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save revision' }))
  await waitFor(() => expect(fetch.mock.calls.some(([, init]) =>
    init?.body === JSON.stringify({ amount: '9999999999999.99', currencyCode: 'USD', effectiveFrom: '2099-01-01' }),
  )).toBe(true))
  await screen.findByText('Salary revision saved.')
})

it('requires a currency for salary bounds and applies combined filters with exact values', async () => {
  const fetch = setup('/employees')
  await screen.findByRole('link', { name: 'Mira Kelly' })
  await screen.findByRole('option', { name: 'Engineering' })
  fireEvent.change(screen.getByLabelText('Department'), { target: { value: '1' } })
  fireEvent.change(screen.getByLabelText('Country'), { target: { value: '2' } })
  fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'ACTIVE' } })
  fireEvent.change(screen.getByLabelText('Minimum annual salary'), { target: { value: '90000.01' } })
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }))
  expect(screen.getByRole('alert').textContent).toContain('Choose a currency')
  fireEvent.change(screen.getByLabelText('Salary currency'), { target: { value: 'USD' } })
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }))
  await waitFor(() => {
    const params = new URL(fetch.mock.calls.at(-1)![0], 'http://local.test').searchParams
    expect(Object.fromEntries(params)).toMatchObject({
      departmentId: '1', countryId: '2', status: 'ACTIVE', salaryCurrency: 'USD', minSalary: '90000.01', page: '1',
    })
  })
})

it('creates a profile, edits it, and confirms both status transitions', async () => {
  const fetch = setup('/employees')
  await screen.findByRole('link', { name: 'Mira Kelly' })
  fireEvent.click(screen.getByRole('button', { name: 'Add employee' }))
  const add = within(screen.getByRole('dialog', { name: 'Add employee' }))
  await add.findByRole('option', { name: 'Engineering' })
  for (const [label, value] of [
    [/^Employee code/, employee.employeeCode], [/^First name/, employee.firstName],
    [/^Last name/, employee.lastName], [/^Work email/, employee.email],
    [/^Department/, '1'], [/^Country/, '2'],
  ] as const) fireEvent.change(add.getByLabelText(label), { target: { value } })
  fireEvent.click(add.getByRole('button', { name: 'Save employee' }))
  await screen.findByRole('heading', { name: 'Mira Kelly' })
  expect(fetch.mock.calls.some(([url, init]) => url === '/api/employees' && init?.method === 'POST')).toBe(true)

  fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }))
  const edit = within(screen.getByRole('dialog', { name: 'Edit profile' }))
  fireEvent.change(edit.getByLabelText(/^Last name/), { target: { value: 'Patel' } })
  fireEvent.click(edit.getByRole('button', { name: 'Save employee' }))
  await screen.findByRole('heading', { name: 'Mira Patel' })

  fireEvent.click(screen.getByRole('button', { name: 'Deactivate' }))
  const confirm = within(screen.getByRole('dialog', { name: 'Deactivate employee?' }))
  expect(fetch.mock.calls.some(([url]) => url.endsWith('/status'))).toBe(false)
  fireEvent.click(confirm.getByRole('button', { name: 'Deactivate' }))
  await screen.findByText('Employee deactivated.')
  expect(screen.queryByRole('button', { name: 'Add salary revision' })).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: 'Reactivate' }))
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Reactivate employee?' })).getByRole('button', { name: 'Reactivate' }))
  await screen.findByText('Employee reactivated.')
  expect(screen.getByRole('button', { name: 'Add salary revision' })).toBeTruthy()
})

it('saves only edited fields when another HR user updates the profile while editing', async () => {
  const client = new QueryClient()
  const fetch = setup('/employees/employee-1', client)
  await screen.findByRole('heading', { name: 'Mira Kelly' })
  fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }))
  const edit = within(screen.getByRole('dialog', { name: 'Edit profile' }))
  fireEvent.change(edit.getByLabelText(/^Last name/), { target: { value: 'Patel' } })

  // Another session saves a different field and this profile refetches while the dialog stays open.
  fetch.updateProfile({ firstName: 'Meera' })
  await act(async () => {
    await client.refetchQueries({ predicate: (query) => query.queryKey.includes('employee-1') })
  })
  expect((edit.getByLabelText(/^First name/) as HTMLInputElement).value).toBe('Mira')
  fireEvent.click(edit.getByRole('button', { name: 'Save employee' }))

  await waitFor(() => {
    const patch = fetch.mock.calls.find(([url, init]) => url.endsWith('/employee-1') && init?.method === 'PATCH')
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ lastName: 'Patel' })
  })
  await screen.findByRole('heading', { name: 'Meera Patel' })
})
