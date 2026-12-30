import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from '../App'

const summary = {
  asOf: '2026-12-31', employeeCount: 3, salariedCount: 2, unsalariedCount: 1,
  byCurrency: [
    { currencyCode: 'USD', salariedCount: 1, total: '9999999999999.99', average: '9999999999999.99', min: '9999999999999.99', max: '9999999999999.99' },
    { currencyCode: 'INR', salariedCount: 1, total: '1500.01', average: '1500.01', min: '1500.01', max: '1500.01' },
  ],
}

function setup(path: string, respond: (url: URL, init?: RequestInit) => Response, client = new QueryClient()) {
  const fetch = vi.fn(async (path: string, init?: RequestInit) => {
    const url = new URL(path, 'http://local.test')
    if (url.pathname === '/api/auth/login') return Response.json({ accessToken: 'test-token', tokenType: 'Bearer', expiresIn: 900 })
    if (url.pathname === '/api/departments') return Response.json([{ id: 2, name: 'Engineering' }])
    if (url.pathname === '/api/countries') return Response.json([{ id: 1, name: 'India', code: 'IN' }])
    return respond(url, init)
  })
  vi.stubGlobal('fetch', fetch)
  render(<MemoryRouter initialEntries={[path]}><App queryClient={client} /></MemoryRouter>)
  fireEvent.change(screen.getByLabelText(/^Work email/), { target: { value: 'hr@example.test' } })
  fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'synthetic-password' } })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  return fetch
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

it('shows separate exact currency totals and sends combined analytics filters to every report', async () => {
  const fetch = setup('/analytics', (url) => {
    if (!url.pathname.endsWith('/summary')) return Response.json({
      asOf: summary.asOf, items: [{ ...summary, id: 1, name: 'Engineering', byCurrency: url.search ? [summary.byCurrency[0]] : summary.byCurrency }],
    })
    return Response.json(url.search ? { ...summary, employeeCount: 1, salariedCount: 1, unsalariedCount: 0, byCurrency: [summary.byCurrency[0]] } : summary)
  })
  const table = within(await screen.findByRole('table', { name: 'Annual salary by currency' }))
  expect(table.getByRole('row', { name: /USD.*9,999,999,999,999\.99/ })).toBeTruthy()
  expect(table.getByRole('row', { name: /INR.*1,500\.01/ })).toBeTruthy()
  await screen.findByLabelText('Chart currency for department')
  expect(screen.getAllByRole('heading', { name: 'Average annual salary (INR)' })).toHaveLength(2)
  fireEvent.change(screen.getByLabelText('Chart currency for department'), { target: { value: 'USD' } })
  expect(screen.getByRole('heading', { name: 'Average annual salary (USD)' })).toBeTruthy()
  await screen.findByRole('option', { name: 'Engineering' })
  fireEvent.change(screen.getByLabelText('Department'), { target: { value: '2' } })
  fireEvent.change(screen.getByLabelText('Country'), { target: { value: '1' } })
  fireEvent.change(screen.getByLabelText('Currency'), { target: { value: 'USD' } })
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }))
  await screen.findByText('Headcounts include only employees with a current salary in USD.')
  await waitFor(() => {
    for (const endpoint of ['summary', 'by-department', 'by-country']) {
      expect(fetch.mock.calls.some(([path]) => path === `/api/analytics/${endpoint}?departmentId=2&countryId=1&currencyCode=USD`)).toBe(true)
    }
    expect(screen.getAllByRole('heading', { name: 'Average annual salary (USD)' })).toHaveLength(2)
    expect(screen.queryByRole('heading', { name: 'Average annual salary (INR)' })).toBeNull()
    expect(within(screen.getByRole('table', { name: 'Annual salary by currency' })).queryByRole('row', { name: /INR/ })).toBeNull()
  })
})

it('shows file and commit row errors and requires a fresh preview after a rejected commit', async () => {
  let previewCount = 0
  const fetch = setup('/csv', (url) => {
    const errors = [{ row: 2, field: 'employeeCode', message: 'Employee code already exists' }]
    if (url.pathname.endsWith('/preview')) {
      previewCount++
      return Response.json(previewCount === 1 ? { errors } : { rowCount: 1, validRowCount: 1, errors: [] }, { status: previewCount === 1 ? 400 : 200 })
    }
    return Response.json({ rowCount: 1, validRowCount: 0, errors }, { status: 400 })
  })
  const file = new File(['csv contents'], 'employees.csv', { type: 'text/csv' })
  const input = await screen.findByLabelText('CSV file')
  fireEvent.change(input, { target: { files: [file] } })
  fireEvent.click(screen.getByRole('button', { name: 'Preview file' }))
  await screen.findByText('Employee code already exists')
  expect(screen.queryByRole('button', { name: 'Review import' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Preview file' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Review import' }))
  expect(fetch.mock.calls.some(([path]) => path.endsWith('/commit'))).toBe(false)
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm import' }))
  await screen.findByText('Employee code already exists')
  expect(screen.queryByRole('button', { name: 'Review import' })).toBeNull()
  expect(fetch.mock.calls.find(([path]) => path.endsWith('/commit'))?.[1]?.body).toBe(file)
})

it('invalidates directory and analytics after import and downloads a filtered CSV', async () => {
  const client = new QueryClient()
  const invalidate = vi.spyOn(client, 'invalidateQueries')
  const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test')
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  const fetch = setup('/csv', (url) => {
    if (url.pathname.endsWith('/preview')) return Response.json({ rowCount: 1, validRowCount: 1, errors: [] })
    if (url.pathname.endsWith('/commit')) return Response.json({ importedCount: 1 }, { status: 201 })
    return new Response('employeeCode\r\n', { headers: { 'Content-Type': 'text/csv' } })
  }, client)
  fireEvent.change(await screen.findByLabelText('CSV file'), { target: { files: [new File(['csv'], 'employees.csv')] } })
  fireEvent.click(screen.getByRole('button', { name: 'Preview file' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Review import' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm import' }))
  await screen.findByText('Imported 1 employee.')
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['employees', 'directory'] })
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['analytics'] })
  fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'ACTIVE' } })
  fireEvent.change(screen.getByLabelText('Currency'), { target: { value: 'USD' } })
  fireEvent.click(screen.getByRole('button', { name: 'Download export' }))
  await waitFor(() => expect(create).toHaveBeenCalled())
  expect(fetch.mock.calls.some(([path]) => path === '/api/csv/export?currencyCode=USD&status=ACTIVE')).toBe(true)
})
