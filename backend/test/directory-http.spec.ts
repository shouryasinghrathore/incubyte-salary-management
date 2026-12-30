import { startDirectoryTestApp } from './directory-test-app'

const employeeId = '2af3cce1-fbae-4c2b-96b0-f15ee2d01b20'
const validProfile = {
  employeeCode: 'EMP-100',
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.test',
  departmentId: 1,
  countryId: 1,
}
const department = { id: 1, name: 'Directory Engineering' }
const country = { id: 1, name: 'New Zealand', code: 'NZ' }
const prisma = {
  department: { findMany: jest.fn().mockResolvedValue([department]) },
  country: { findMany: jest.fn().mockResolvedValue([country]) },
  employee: { create: jest.fn(), update: jest.fn(), findUnique: jest.fn() },
  $transaction: jest.fn(),
}
let api: Awaited<ReturnType<typeof startDirectoryTestApp>>

beforeAll(async () => {
  api = await startDirectoryTestApp('postgresql://127.0.0.1:1/unused', prisma)
})

afterAll(async () => {
  await api?.app.close()
  jest.restoreAllMocks()
})

it.each([
  ['GET', '/departments'],
  ['GET', '/countries'],
  ['GET', '/employees'],
  ['POST', '/employees'],
  ['GET', `/employees/${employeeId}`],
  ['PATCH', `/employees/${employeeId}`],
  ['PATCH', `/employees/${employeeId}/status`],
])('requires HR authorization for %s %s', async (method, path) => {
  expect((await api.request(path, { method, token: '' })).status).toBe(401)
  expect((await api.request(path, { method, token: api.otherToken })).status).toBe(403)
})

it('returns department and country lookups to an HR manager', async () => {
  const departments = await api.request('/departments')
  const countries = await api.request('/countries')

  expect(departments.status).toBe(200)
  expect(await departments.json()).toEqual([department])
  expect(countries.status).toBe(200)
  expect(await countries.json()).toEqual([country])
})

it.each([
  '?sortBy=salary',
  '?sortOrder=sideways',
  '?page=0',
  '?page=1e2',
  '?page=1&page=2',
  '?pageSize=101',
  '?departmentId=2147483648',
  '?countryId=1.5',
  '?status=DELETED',
  '?unexpected=true',
])('rejects invalid directory arguments %s before querying', async (query) => {
  const response = await api.request('/employees' + query)
  expect(response.status).toBe(400)
  expect(prisma.$transaction).not.toHaveBeenCalled()
})

it.each([
  null,
  [],
  { ...validProfile, email: 'invalid' },
  { ...validProfile, firstName: '  ' },
  { ...validProfile, countryId: 0 },
  { ...validProfile, departmentId: '1' },
  { ...validProfile, countryId: 2147483648 },
  { ...validProfile, status: 'INACTIVE' },
  { ...validProfile, employeeCode: 'E\0MP' },
])('rejects invalid create payload %# before writing', async (body) => {
  expect((await api.request('/employees', { method: 'POST', body })).status).toBe(400)
  expect(prisma.employee.create).not.toHaveBeenCalled()
})

it.each([
  ['/employees/invalid', 'GET', undefined],
  [`/employees/${employeeId}`, 'PATCH', {}],
  [`/employees/${employeeId}`, 'PATCH', [{ firstName: 'Unexpected' }]],
  [`/employees/${employeeId}`, 'PATCH', { email: null }],
  [`/employees/${employeeId}`, 'PATCH', { status: 'INACTIVE' }],
  [`/employees/${employeeId}/status`, 'PATCH', { status: 'DELETED' }],
  [`/employees/${employeeId}/status`, 'PATCH', { status: 'ACTIVE', departmentId: 1 }],
])('rejects invalid employee parameters for %s (%s)', async (path, method, body) => {
  expect((await api.request(path, { method, body })).status).toBe(400)
  expect(prisma.employee.update).not.toHaveBeenCalled()
  expect(prisma.employee.findUnique).not.toHaveBeenCalled()
})
