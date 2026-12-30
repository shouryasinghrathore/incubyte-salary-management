import { startDirectoryTestApp } from './directory-test-app'

const prisma = { $queryRaw: jest.fn() }
let api: Awaited<ReturnType<typeof startDirectoryTestApp>>

beforeAll(async () => {
  api = await startDirectoryTestApp('postgresql://127.0.0.1:1/unused', prisma)
})

afterAll(async () => {
  await api?.app.close()
  jest.restoreAllMocks()
})

it.each(['summary', 'by-department', 'by-country'])('requires HR authorization for %s', async (route) => {
  const path = `/analytics/${route}`
  expect((await api.request(path, { token: '' })).status).toBe(401)
  expect((await api.request(path, { token: api.otherToken })).status).toBe(403)
  expect(prisma.$queryRaw).not.toHaveBeenCalled()
})

it.each([
  ['summary', 'departmentId=0'],
  ['summary', 'departmentId=1&departmentId=2'],
  ['summary', 'departmentId=1%20OR%201%3D1'],
  ['summary', 'countryId=1.5'],
  ['by-country', 'countryId=2147483648'],
  ['by-country', 'currencyCode=CAD'],
  ['by-department', 'currencyCode=usd'],
  ['by-department', 'includeInactive=1'],
  ['by-country', 'includeInactive=false&includeInactive=true'],
  ['by-department', 'asOf=2024-01-01'],
])('rejects invalid %s query %s before accessing PostgreSQL', async (route, query) => {
  expect((await api.request(`/analytics/${route}?${query}`)).status).toBe(400)
  expect(prisma.$queryRaw).not.toHaveBeenCalled()
})
