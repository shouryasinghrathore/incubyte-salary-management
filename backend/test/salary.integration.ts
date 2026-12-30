import { setTimeout as delay } from 'node:timers/promises'
import { PrismaService } from '../src/database/prisma.service'
import { startDirectoryTestApp, testHrUserId } from './directory-test-app'

const missingId = '7a6b15d1-95f8-4431-8c87-3afb51d51fff'
let api: Awaited<ReturnType<typeof startDirectoryTestApp>>
let prisma: PrismaService
let departmentId: number
let countryId: number

async function employee(code: string) {
  return prisma.employee.create({
    data: {
      employeeCode: `SAL-${code}`, email: `${code}@salary.example.test`, firstName: 'Ada',
      lastName: 'Moran', departmentId, countryId,
    },
  })
}

function salaryPath(id: string) {
  return `/employees/${id}/salary`
}

function append(id: string, effectiveFrom: string, amount = '1.01', currencyCode = 'USD') {
  return api.request(salaryPath(id), { method: 'POST', body: { amount, currencyCode, effectiveFrom } })
}

function at(time: string) {
  // Keep HTTP and PostgreSQL timers real while moving the application clock.
  jest.useFakeTimers({
    now: new Date(time),
    doNotFake: [
      'hrtime', 'nextTick', 'performance', 'queueMicrotask', 'setImmediate', 'clearImmediate',
      'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
    ],
  })
}

beforeAll(async () => {
  const url = process.env.TEST_DATABASE_URL
  if (!url) throw new Error('Run the database tests with npm run test:db')
  at('2024-03-01T23:59:59.999Z')
  api = await startDirectoryTestApp(url)
  prisma = api.app.get(PrismaService)
  const [department, country] = await Promise.all([
    prisma.department.create({ data: { name: 'Salary Engineering' } }),
    prisma.country.create({ data: { name: 'Australia', code: 'AU' } }),
    prisma.user.create({
      data: { id: testHrUserId, email: 'salary-hr@example.test', name: 'Salary HR', passwordHash: 'unused-in-test', role: 'HR_MANAGER' },
    }),
  ])
  departmentId = department.id
  countryId = country.id
})

afterEach(() => {
  jest.setSystemTime(new Date('2024-03-01T23:59:59.999Z'))
})

afterAll(async () => {
  await api?.app.close()
  jest.useRealTimers()
  jest.restoreAllMocks()
})

it('appends exact amounts and selects current salary by UTC day while retaining immutable history', async () => {
  const { id } = await employee('history')
  const initial = await append(id, '2024-03-01', '9999999999999.99', 'INR')
  expect(initial.status).toBe(201)
  const original: unknown = await initial.json()
  expect(original).toMatchObject({ amount: '9999999999999.99', currencyCode: 'INR', effectiveFrom: '2024-03-01', createdBy: testHrUserId })
  expect((await append(id, '2024-03-02', '0.01', 'USD')).status).toBe(201)
  expect((await append(id, '2024-02-29', '001.2', 'GBP')).status).toBe(201)

  expect(await (await api.request(`${salaryPath(id)}/current`)).json()).toEqual(original)
  const page = await api.request(`${salaryPath(id)}?page=2&pageSize=1`)
  expect(page.status).toBe(200)
  expect(await page.json()).toEqual({ items: [original], total: 3, page: 2, pageSize: 1 })
  expect(await (await api.request(`${salaryPath(id)}?page=4&pageSize=1`)).json())
    .toEqual({ items: [], total: 3, page: 4, pageSize: 1 })
  const history: unknown = await (await api.request(salaryPath(id))).json()
  expect(history).toMatchObject({ items: [
    { amount: '0.01', currencyCode: 'USD', effectiveFrom: '2024-03-02' },
    original,
    { amount: '1.20', currencyCode: 'GBP', effectiveFrom: '2024-02-29' },
  ], total: 3 })

  jest.setSystemTime(new Date('2024-03-02T00:00:00.000Z'))
  expect(await (await api.request(`${salaryPath(id)}/current`)).json())
    .toMatchObject({ amount: '0.01', effectiveFrom: '2024-03-02' })
  expect(await prisma.salaryRecord.count({ where: { employeeId: id } })).toBe(3)
})

it('handles missing employees, empty histories, and future-only salaries explicitly', async () => {
  const { id } = await employee('empty')
  for (const path of [salaryPath(missingId), `${salaryPath(missingId)}/current`]) {
    const response = await api.request(path)
    expect(response.status).toBe(404)
    expect(await response.json()).toMatchObject({ message: 'Employee not found' })
  }
  expect((await append(missingId, '2024-01-01')).status).toBe(404)
  expect(await (await api.request(salaryPath(id))).json()).toEqual({ items: [], total: 0, page: 1, pageSize: 25 })
  expect((await api.request(`${salaryPath(id)}/current`)).status).toBe(404)
  expect((await append(id, '2024-03-02', '10', 'SGD')).status).toBe(201)
  const current = await api.request(`${salaryPath(id)}/current`)
  expect(current.status).toBe(404)
  expect(await current.json()).toMatchObject({ message: 'Employee has no current salary' })
})

it('rejects concurrent duplicate dates and prevents appends after deactivation', async () => {
  const { id } = await employee('duplicate')
  const responses = await Promise.all([append(id, '2024-01-01', '10', 'EUR'), append(id, '2024-01-01', '20', 'AUD')])
  expect(responses.map(({ status }) => status).sort()).toEqual([201, 409])
  expect(await responses.find(({ status }) => status === 409)?.json())
    .toMatchObject({ message: 'A salary record already exists for this effective date' })
  const deactivated = await api.request(`/employees/${id}/status`, { method: 'PATCH', body: { status: 'INACTIVE' } })
  expect(deactivated.status).toBe(200)
  expect((await append(id, '2024-01-02')).status).toBe(409)
  const stored: unknown = await responses.find(({ status }) => status === 201)?.json()
  expect(await (await api.request(salaryPath(id))).json()).toMatchObject({ items: [stored], total: 1 })
  expect(await (await api.request(`${salaryPath(id)}/current`)).json()).toEqual(stored)
})

async function waitForBlockedQuery(blockerPid: number) {
  const deadline = performance.now() + 3_000
  do {
    const [blocked] = await prisma.$queryRaw<{ pid: number }[]>`
      SELECT pid FROM pg_stat_activity WHERE ${blockerPid}::integer = ANY(pg_blocking_pids(pid))
    `
    if (blocked) return blocked.pid
    await delay(20)
  } while (performance.now() < deadline)
  throw new Error('Expected PostgreSQL to report a blocked request')
}

it('rejects a salary write waiting on an uncommitted deactivation', async () => {
  const { id } = await employee('deactivation-first')
  let pendingSalary: Promise<Response> | undefined

  try {
    await prisma.$transaction(async (tx) => {
      const [{ pid }] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`
      await tx.employee.update({ where: { id }, data: { status: 'INACTIVE' } })

      pendingSalary = append(id, '2024-03-01')
      await waitForBlockedQuery(pid)
    }, { timeout: 8_000 })

    const response = await pendingSalary
    expect(response?.status).toBe(409)
    expect(await response?.json()).toMatchObject({ message: 'Cannot assign or revise salary for an inactive employee' })
    expect(await prisma.salaryRecord.count({ where: { employeeId: id } })).toBe(0)
  } finally {
    await pendingSalary
  }
})

it('preserves an in-flight salary write when deactivation waits behind it', async () => {
  const { id } = await employee('salary-first')
  let pendingSalary: Promise<Response> | undefined
  let pendingDeactivation: Promise<Response> | undefined

  try {
    await prisma.$transaction(async (tx) => {
      // Pause the salary insert on its creator FK while it holds the employee row lock.
      const [{ pid }] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${testHrUserId}::uuid FOR UPDATE`

      pendingSalary = append(id, '2024-03-01')
      const salaryPid = await waitForBlockedQuery(pid)
      pendingDeactivation = api.request(`/employees/${id}/status`, { method: 'PATCH', body: { status: 'INACTIVE' } })
      await waitForBlockedQuery(salaryPid)
    }, { timeout: 10_000 })

    expect((await pendingSalary)?.status).toBe(201)
    expect((await pendingDeactivation)?.status).toBe(200)
    expect(await prisma.employee.findUnique({ where: { id } })).toMatchObject({ status: 'INACTIVE' })
    expect(await prisma.salaryRecord.count({ where: { employeeId: id } })).toBe(1)
  } finally {
    await Promise.all([pendingSalary, pendingDeactivation])
  }
})

it('filters the directory by current currency and inclusive exact ranges before pagination', async () => {
  const [a, b, c, d, e] = await Promise.all(['filter-a', 'filter-b', 'filter-c', 'filter-d', 'filter-e'].map(employee))
  const writes = await Promise.all([
    append(a.id, '2024-03-01', '100.01'),
    append(a.id, '2024-03-02', '100.01', 'EUR'),
    append(b.id, '2024-03-01', '100.02'),
    append(c.id, '2024-02-28', '100.01'),
    append(c.id, '2024-03-01', '100.01', 'EUR'),
    append(d.id, '2024-03-02', '100.01'),
    append(e.id, '2024-02-28', '100.01'),
    append(e.id, '2024-03-01', '100.03'),
  ])
  expect(writes.map(({ status }) => status)).toEqual(Array(8).fill(201))
  const filters = `search=SAL-filter&departmentId=${departmentId}&status=ACTIVE&salaryCurrency=USD`
  const range = filters + '&minSalary=100.01&maxSalary=100.02&pageSize=1&sortOrder=desc'
  expect(await (await api.request(`/employees?${range}`)).json()).toMatchObject({ items: [{ id: b.id }], total: 2, page: 1 })
  expect(await (await api.request(`/employees?${range}&page=2`)).json()).toMatchObject({ items: [{ id: a.id }], total: 2, page: 2 })
  expect(await (await api.request(`/employees?${filters}`)).json())
    .toMatchObject({ items: [{ id: a.id }, { id: b.id }, { id: e.id }], total: 3 })
})
