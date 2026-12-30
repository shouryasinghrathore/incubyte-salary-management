import { startDirectoryTestApp } from './directory-test-app'

const employeeId = '2af3cce1-fbae-4c2b-96b0-f15ee2d01b20'
const salaryPath = `/employees/${employeeId}/salary`
const valid = { amount: '100.01', currencyCode: 'USD', effectiveFrom: '2024-02-29' }
const prisma = { $transaction: jest.fn() }
let api: Awaited<ReturnType<typeof startDirectoryTestApp>>

beforeAll(async () => {
  api = await startDirectoryTestApp('postgresql://127.0.0.1:1/unused', prisma)
})

afterAll(async () => {
  await api?.app.close()
  jest.restoreAllMocks()
})

it.each([
  ['POST', salaryPath],
  ['GET', salaryPath],
  ['GET', `${salaryPath}/current`],
  ['GET', '/employees?salaryCurrency=USD&minSalary=1'],
])('requires HR authorization for %s %s', async (method, path) => {
  expect((await api.request(path, { method, token: '' })).status).toBe(401)
  expect((await api.request(path, { method, token: api.otherToken })).status).toBe(403)
})

it.each([
  0, 1.01, '0', '0.00', '-1.01', '+2', '1.005', '10000000000000.00',
  '1e2', '1.', '.5', '1\n', ' 1', null,
])('rejects invalid amount %p before writing', async (amount) => {
  expect((await api.request(salaryPath, { method: 'POST', body: { ...valid, amount } })).status).toBe(400)
  expect(prisma.$transaction).not.toHaveBeenCalled()
})

it.each([
  { currencyCode: 'CAD' }, { currencyCode: 'usd' }, { effectiveFrom: '2023-02-29' },
  { effectiveFrom: '2024-04-31' }, { effectiveFrom: '2024-1-02' },
  { effectiveFrom: '0000-01-01' }, { effectiveFrom: '2024-02-29T00:00:00Z' },
  { createdBy: employeeId },
])('rejects invalid salary fields %p before writing', async (fields) => {
  expect((await api.request(salaryPath, { method: 'POST', body: { ...valid, ...fields } })).status).toBe(400)
  expect(prisma.$transaction).not.toHaveBeenCalled()
})

it.each(['?page=0', '?pageSize=101', '?page=1&page=2'])('rejects invalid history pagination %s', async (query) => {
  expect((await api.request(salaryPath + query)).status).toBe(400)
  expect(prisma.$transaction).not.toHaveBeenCalled()
})

it.each([
  'minSalary=1', 'maxSalary=1', 'salaryCurrency=CAD', 'salaryCurrency=USD&minSalary=1.005',
  'salaryCurrency=USD&minSalary=2&maxSalary=1', 'salaryCurrency=USD&maxSalary=10000000000000',
])('rejects invalid directory salary filters %s', async (query) => {
  expect((await api.request('/employees?' + query)).status).toBe(400)
  expect(prisma.$transaction).not.toHaveBeenCalled()
})
