import { PrismaService } from '../src/database/prisma.service'
import { startDirectoryTestApp } from './directory-test-app'

const beforeMidnight = new Date('2024-03-01T23:59:59.999Z')
const asOf = '2024-03-01'
const usd = {
  currencyCode: 'USD', salariedCount: 2, total: '19999999999999.97', average: '9999999999999.99',
  min: '9999999999999.98', max: '9999999999999.99',
}
const eur = {
  currencyCode: 'EUR', salariedCount: 1, total: '10.05', average: '10.05', min: '10.05', max: '10.05',
}

let api: Awaited<ReturnType<typeof startDirectoryTestApp>>
let engineeringId: number
let operationsId: number
let emptyId: number
let mexicoId: number
let brazilId: number

async function report(route: string, query: string) {
  const response = await api.request(`/analytics/${route}?${query}`)
  expect(response.status).toBe(200)
  return response.json() as Promise<unknown>
}

beforeAll(async () => {
  const url = process.env.TEST_DATABASE_URL
  if (!url) throw new Error('Run the database tests with npm run test:db')
  jest.useFakeTimers({
    now: beforeMidnight,
    doNotFake: [
      'hrtime', 'nextTick', 'performance', 'queueMicrotask', 'setImmediate', 'clearImmediate',
      'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
    ],
  })
  api = await startDirectoryTestApp(url)
  const prisma = api.app.get(PrismaService)
  const [engineering, operations, empty, mexico, brazil, hr] = await Promise.all([
    prisma.department.create({ data: { name: 'Analytics Engineering' } }),
    prisma.department.create({ data: { name: 'Analytics Operations' } }),
    prisma.department.create({ data: { name: 'Analytics Empty' } }),
    prisma.country.create({ data: { name: 'Mexico', code: 'MX' } }),
    prisma.country.create({ data: { name: 'Brazil', code: 'BR' } }),
    prisma.user.create({ data: { email: 'analytics-hr@example.test', name: 'Analytics HR', passwordHash: 'unused-in-test', role: 'HR_MANAGER' } }),
  ])
  engineeringId = engineering.id
  operationsId = operations.id
  emptyId = empty.id
  mexicoId = mexico.id
  brazilId = brazil.id

  const people = await Promise.all([
    { code: 'first' },
    { code: 'second' },
    { code: 'switched' },
    { code: 'future' },
    { code: 'missing' },
    { code: 'inactive', status: 'INACTIVE' as const },
    { code: 'operations', departmentId: operationsId },
    { code: 'brazil', countryId: brazilId },
  ].map(({ code, departmentId = engineeringId, countryId = mexicoId, status }) => prisma.employee.create({
    data: {
      employeeCode: `AN-${code}`, email: `${code}@analytics.example.test`,
      firstName: 'Mira', lastName: 'Rao', departmentId, countryId, status,
    },
  })))
  const [first, second, switched, future, , inactive, otherDepartment] = people

  await prisma.salaryRecord.createMany({
    data: [
      { employeeId: first.id, amount: '9999999999999.98', currencyCode: 'USD', date: '2024-02-29' },
      { employeeId: second.id, amount: '9999999999999.99', currencyCode: 'USD', date: asOf },
      { employeeId: switched.id, amount: '40.55', currencyCode: 'USD', date: '2024-02-01' },
      { employeeId: switched.id, amount: '10.05', currencyCode: 'EUR', date: asOf },
      { employeeId: switched.id, amount: '12.05', currencyCode: 'GBP', date: '2024-03-02' },
      { employeeId: future.id, amount: '99.01', currencyCode: 'SGD', date: '2024-03-02' },
      { employeeId: inactive.id, amount: '5.01', currencyCode: 'USD', date: asOf },
      { employeeId: otherDepartment.id, amount: '7.50', currencyCode: 'USD', date: asOf },
    ].map(({ date, ...record }) => ({
      ...record, createdBy: hr.id, effectiveFrom: new Date(`${date}T00:00:00.000Z`),
    })),
  })
})

afterEach(() => {
  jest.setSystemTime(beforeMidnight)
})

afterAll(async () => {
  await api?.app.close()
  jest.useRealTimers()
  jest.restoreAllMocks()
})

it('keeps mixed currencies separate and aggregates exact amounts with half-up averages', async () => {
  expect(await report('summary', `departmentId=${engineeringId}&includeInactive=false`)).toEqual({
    asOf, employeeCount: 6, salariedCount: 3, unsalariedCount: 3, byCurrency: [eur, usd],
  })
})

it('reports counts and currency-specific metrics by department and country', async () => {
  expect(await report('by-department', `countryId=${mexicoId}`)).toEqual({
    asOf,
    items: [
      { id: engineeringId, name: 'Analytics Engineering', employeeCount: 5, salariedCount: 3, unsalariedCount: 2, byCurrency: [eur, usd] },
      {
        id: operationsId, name: 'Analytics Operations', employeeCount: 1, salariedCount: 1, unsalariedCount: 0,
        byCurrency: [{ currencyCode: 'USD', salariedCount: 1, total: '7.50', average: '7.50', min: '7.50', max: '7.50' }],
      },
    ],
  })
  expect(await report('by-country', `departmentId=${engineeringId}`)).toEqual({
    asOf,
    items: [
      { id: brazilId, name: 'Brazil', employeeCount: 1, salariedCount: 0, unsalariedCount: 1, byCurrency: [] },
      { id: mexicoId, name: 'Mexico', employeeCount: 5, salariedCount: 3, unsalariedCount: 2, byCurrency: [eur, usd] },
    ],
  })
})

it('combines employee and currency filters after finding the current salary', async () => {
  const filters = `departmentId=${engineeringId}&countryId=${mexicoId}`
  expect(await report('summary', `${filters}&currencyCode=USD`)).toEqual({
    asOf, employeeCount: 2, salariedCount: 2, unsalariedCount: 0, byCurrency: [usd],
  })
  expect(await report('by-department', `${filters}&currencyCode=EUR`)).toEqual({
    asOf,
    items: [{ id: engineeringId, name: 'Analytics Engineering', employeeCount: 1, salariedCount: 1, unsalariedCount: 0, byCurrency: [eur] }],
  })
  expect(await report('summary', `${filters}&currencyCode=USD&includeInactive=true`)).toEqual({
    asOf, employeeCount: 3, salariedCount: 3, unsalariedCount: 0,
    byCurrency: [{
      currencyCode: 'USD', salariedCount: 3, total: '20000000000004.98',
      average: '6666666666668.33', min: '5.01', max: '9999999999999.99',
    }],
  })
})

it('activates future salaries at midnight UTC and changes counts and currencies', async () => {
  jest.setSystemTime(new Date('2024-03-02T00:00:00.000Z'))
  expect(await report('summary', `departmentId=${engineeringId}`)).toEqual({
    asOf: '2024-03-02', employeeCount: 6, salariedCount: 4, unsalariedCount: 2,
    byCurrency: [
      { currencyCode: 'GBP', salariedCount: 1, total: '12.05', average: '12.05', min: '12.05', max: '12.05' },
      { currencyCode: 'SGD', salariedCount: 1, total: '99.01', average: '99.01', min: '99.01', max: '99.01' },
      usd,
    ],
  })
})

it('returns zero counts for an empty summary and empty breakdown lists for no matches', async () => {
  expect(await report('summary', `departmentId=${emptyId}`)).toEqual({
    asOf, employeeCount: 0, salariedCount: 0, unsalariedCount: 0, byCurrency: [],
  })
  expect(await report('by-department', `departmentId=${emptyId}`)).toEqual({ asOf, items: [] })
  expect(await report('by-country', `departmentId=${engineeringId}&currencyCode=AUD`)).toEqual({ asOf, items: [] })
})

it('rounds a large average just below a half-cent down without intermediate rounding', async () => {
  const prisma = api.app.get(PrismaService)
  const [department, hr] = await Promise.all([
    prisma.department.create({ data: { name: 'Analytics Rounding' } }),
    prisma.user.findUniqueOrThrow({ where: { email: 'analytics-hr@example.test' } }),
  ])
  const employees = await prisma.employee.createManyAndReturn({
    data: Array.from({ length: 101 }, (_, index) => ({
      employeeCode: `AN-rounding-${index}`, email: `rounding-${index}@analytics.example.test`,
      firstName: 'Mira', lastName: 'Rao', departmentId: department.id, countryId: brazilId,
    })),
    select: { id: true },
  })
  // Fifty extra cents divided among 101 salaries contribute slightly less than half a cent to the average.
  await prisma.salaryRecord.createMany({
    data: employees.map(({ id }, index) => ({
      employeeId: id, createdBy: hr.id, effectiveFrom: new Date('2024-03-01T00:00:00.000Z'),
      amount: index < 50 ? '9999999999999.99' : '9999999999999.98', currencyCode: 'USD',
    })),
  })

  expect(await report('summary', `departmentId=${department.id}`)).toEqual({
    asOf, employeeCount: 101, salariedCount: 101, unsalariedCount: 0,
    byCurrency: [{
      currencyCode: 'USD', salariedCount: 101, total: '1009999999999998.48', average: '9999999999999.98',
      min: '9999999999999.98', max: '9999999999999.99',
    }],
  })
})
