import { PrismaService } from '../src/database/prisma.service'
import { startDirectoryTestApp } from './directory-test-app'

const header = 'employeeCode,firstName,lastName,email,department,countryCode,amount,currencyCode,effectiveFrom'
const userId = 'c274496e-27c0-4110-982f-d93b8a9c3ea1'
const missingUser = 'b974696e-27c0-4110-982f-d93b8a9c3ea1'
let prisma: PrismaService
let api: Awaited<ReturnType<typeof startDirectoryTestApp>>
let baseUrl: string
let departmentId: number
let countryId: number

function record(code: string, fields = {}) {
  return Object.assign({
    employeeCode: code, firstName: 'Ada', lastName: 'Lovelace', email: `${code.toLowerCase()}@csv.example.test`,
    department: 'CSV Engineering', countryCode: 'SE', amount: '12.01', currencyCode: 'USD', effectiveFrom: '2024-02-29',
  }, fields)
}

function csv(...rows: ReturnType<typeof record>[]) {
  return [header, ...rows.map((row) => Object.values(row).map((value) => `"${value.replaceAll('"', '""')}"`).join(','))].join('\r\n')
}

function upload(action: string, body: string, token = api.sign('HR_MANAGER', userId)) {
  return fetch(new URL(`/csv/import/${action}`, baseUrl), {
    method: 'POST', body, headers: { authorization: `Bearer ${token}`, 'content-type': 'text/csv; charset=utf-8' },
  })
}

beforeAll(async () => {
  const url = process.env.TEST_DATABASE_URL
  if (!url) throw new Error('Run the database tests with npm run test:db')
  api = await startDirectoryTestApp(url)
  baseUrl = await api.app.getUrl()
  prisma = api.app.get(PrismaService)
  const [department, country] = await Promise.all([
    prisma.department.create({ data: { name: 'CSV Engineering' } }),
    prisma.country.create({ data: { name: 'Sweden', code: 'SE' } }),
    prisma.user.create({
      data: { id: userId, name: 'CSV HR', email: 'csv-hr@example.test', passwordHash: 'unused-in-test', role: 'HR_MANAGER' },
    }),
  ])
  departmentId = department.id
  countryId = country.id
})

afterAll(async () => {
  await api?.app.close()
  jest.restoreAllMocks()
})

it('previews quoted UTF-8 CSV without writes, then commits normalized employees and exact salaries', async () => {
  const body = '\uFEFF' + csv(record('CSV-QUOTED', {
    firstName: ' Zoe, "Jo" ', lastName: 'Åberg', email: ' CSV-QUOTED@CSV.EXAMPLE.TEST ', amount: '9999999999999.99',
  }), record('CSV-OTHER'))
  const preview = await upload('preview', body)
  expect(preview.status).toBe(200)
  expect(await preview.json()).toEqual({ rowCount: 2, validRowCount: 2, errors: [] })
  expect(await prisma.employee.count({ where: { employeeCode: { startsWith: 'CSV-QUOTED' } } })).toBe(0)
  const committed = await upload('commit', body)
  expect(committed.status).toBe(201)
  expect(await committed.json()).toEqual({ importedCount: 2 })
  const stored = await prisma.employee.findUniqueOrThrow({
    where: { employeeCode: 'CSV-QUOTED' }, include: { salaryRecords: true },
  })
  expect(stored).toMatchObject({ firstName: 'Zoe, "Jo"', lastName: 'Åberg', email: 'csv-quoted@csv.example.test', departmentId, countryId, status: 'ACTIVE' })
  expect(stored.salaryRecords).toHaveLength(1)
  const [salary] = stored.salaryRecords
  expect(salary.amount.toFixed(2)).toBe('9999999999999.99')
  expect(salary).toMatchObject({ currencyCode: 'USD', effectiveFrom: new Date('2024-02-29'), createdBy: userId })
})

it('returns row errors for references, shape, employee and salary validation, and within-file duplicates', async () => {
  const body = csv(
    record('CSV-DUP'),
    record('CSV-DUP', { email: 'different@csv.example.test' }),
    record('CSV-MAIL', { email: ' CSV-DUP@CSV.EXAMPLE.TEST ' }),
    record('CSV-REFERENCE', { department: 'Missing', countryCode: 'XX' }),
    record('CSV-INVALID', { firstName: '', email: 'invalid', amount: '1.001', currencyCode: 'CAD', effectiveFrom: '2024-02-30' }),
    record('CSV-INVALID-DEPARTMENT', { department: 'Invalid\0Name' }),
  ) + '\r\nonly-one-field'
  const preview = await upload('preview', body)
  expect(preview.status).toBe(200)
  const expected = [
    [2, 'employeeCode'], [3, 'employeeCode'], [2, 'email'], [4, 'email'], [5, 'department'], [5, 'countryCode'],
    [6, 'firstName'], [6, 'email'], [6, 'amount'], [6, 'currencyCode'], [6, 'effectiveFrom'], [7, 'department'], [8, 'csv'],
  ].map(([row, field]) => expect.objectContaining({ row, field }) as unknown)
  expect(await preview.json()).toMatchObject({ rowCount: 7, validRowCount: 0, errors: expect.arrayContaining(expected) })
  expect((await upload('commit', body)).status).toBe(400)
  expect(await prisma.employee.count({ where: { employeeCode: 'CSV-DUP' } })).toBe(0)
})

it('revalidates an earlier preview against existing codes and normalized emails and preserves salary history', async () => {
  const existing = csv(record('CSV-EXISTING'))
  const attempted = csv(record('CSV-EXISTING', { amount: '75.00', email: 'different-existing@csv.example.test' }), record('CSV-EMAIL', { email: ' CSV-EXISTING@CSV.EXAMPLE.TEST ' }), record('CSV-ONLY-IF-VALID'))
  expect(await (await upload('preview', attempted)).json()).toMatchObject({ validRowCount: 3 })
  expect((await upload('commit', existing)).status).toBe(201)
  const before = await prisma.employee.findUnique({ where: { employeeCode: 'CSV-EXISTING' }, include: { salaryRecords: true } })
  const response = await upload('commit', attempted)
  expect(response.status).toBe(400)
  expect(await response.json()).toMatchObject({ errors: [{ row: 2, field: 'employeeCode' }, { row: 3, field: 'email' }] })
  expect(await prisma.employee.findUnique({ where: { employeeCode: 'CSV-EXISTING' }, include: { salaryRecords: true } })).toEqual(before)
  expect(await prisma.employee.count({ where: { employeeCode: 'CSV-ONLY-IF-VALID' } })).toBe(0)
})

it('rolls back employee inserts when salary insertion fails its createdBy foreign key', async () => {
  const response = await upload('commit', csv(record('CSV-ROLLBACK'), record('CSV-ROLLBACK-2')), api.sign('HR_MANAGER', missingUser))
  expect(response.status).toBe(409)
  expect(await prisma.employee.count({ where: { employeeCode: { startsWith: 'CSV-ROLLBACK' } } })).toBe(0)
})

it('lets only one concurrent import win and preserves the atomicity of both requests', async () => {
  const results = await Promise.all(['CSV-LEFT', 'CSV-RIGHT'].map((code) =>
    upload('commit', csv(record(code), record('CSV-SHARED')))))
  expect(results.map(({ status }) => status).sort()).toEqual([201, 400])
  const employees = await prisma.employee.findMany({
    where: { employeeCode: { in: ['CSV-LEFT', 'CSV-RIGHT', 'CSV-SHARED'] } }, include: { salaryRecords: true },
  })
  expect(employees).toHaveLength(2)
  expect(employees.every(({ salaryRecords }) => salaryRecords.length === 1)).toBe(true)
})

it('exports only matching current salaries with exact decimals and neutralized formulas', async () => {
  const suspicious = record('CSV-SAFE-EXPORT', { firstName: '=1+1', lastName: '＠TEXT', amount: '0.10', currencyCode: 'EUR' })
  expect((await upload('commit', csv(suspicious, record('CSV-FILTERED-EXPORT', { currencyCode: 'USD' })))).status).toBe(201)
  const { id } = await prisma.employee.findUniqueOrThrow({ where: { employeeCode: suspicious.employeeCode } })
  await prisma.salaryRecord.createMany({
    data: [
      { employeeId: id, amount: '75.00', currencyCode: 'USD', effectiveFrom: new Date('9999-01-01'), createdBy: userId },
      { employeeId: id, amount: '25.00', currencyCode: 'USD', effectiveFrom: new Date('2000-01-01'), createdBy: userId },
    ],
  })
  const response = await api.request(`/csv/export?departmentId=${departmentId}&countryId=${countryId}&status=ACTIVE&currencyCode=EUR`)
  expect(response.status).toBe(200)
  expect(response.headers.get('content-type')).toMatch(/^text\/csv/)
  expect(response.headers.get('content-disposition')).toContain('attachment')
  const text = await response.text()
  expect(text).toEqual(`${header}\r\n"CSV-SAFE-EXPORT","'=1+1","'＠TEXT","csv-safe-export@csv.example.test","CSV Engineering","SE","0.10","EUR","2024-02-29"\r\n`)
  const historyCurrency = await (await api.request(`/csv/export?departmentId=${departmentId}&currencyCode=USD`)).text()
  expect(historyCurrency).not.toContain('CSV-SAFE-EXPORT')
})

it('exports employees with no effective salary with blank salary fields', async () => {
  await prisma.employee.create({
    data: {
      employeeCode: 'CSV-NO-SALARY', firstName: 'Ada, "Jo"', lastName: 'Kim', email: 'no-salary@csv.example.test',
      departmentId, countryId, status: 'INACTIVE',
    },
  })
  const response = await api.request(`/csv/export?departmentId=${departmentId}&status=INACTIVE`)
  expect(response.status).toBe(200)
  expect(await response.text()).toEqual(`${header}\r\n"CSV-NO-SALARY","Ada, ""Jo""","Kim","no-salary@csv.example.test","CSV Engineering","SE","","",""\r\n`)
})

it('imports the full 10,000-row limit across multiple write batches', async () => {
  const department = await prisma.department.create({ data: { name: 'CSV Bulk Test' } })
  const rows = Array.from({ length: 10_000 }, (_, index) => record(`CSV-BULK-${index}`, { department: department.name }))
  const response = await upload('commit', csv(...rows))
  expect(response.status).toBe(201)
  expect(await response.json()).toEqual({ importedCount: 10_000 })
  expect(await prisma.employee.count({ where: { departmentId: department.id } })).toBe(10_000)
  expect(await prisma.salaryRecord.count({
    where: { employee: { departmentId: department.id }, createdBy: userId },
  })).toBe(10_000)
}, 30_000)
