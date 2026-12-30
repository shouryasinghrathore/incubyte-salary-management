import { PrismaService } from '../src/database/prisma.service'
import { startDirectoryTestApp } from './directory-test-app'

const lowerId = '7a6b15d1-95f8-4431-8c87-3afb51d51001'
const higherId = '7a6b15d1-95f8-4431-8c87-3afb51d51002'
const missingId = '7a6b15d1-95f8-4431-8c87-3afb51d51fff'
let api: Awaited<ReturnType<typeof startDirectoryTestApp>>
let prisma: PrismaService
let departmentId: number
let otherDepartmentId: number
let countryId: number
let otherCountryId: number

function profile(employeeCode: string) {
  return {
    employeeCode,
    email: `${employeeCode.toLowerCase()}@directory.example.test`,
    firstName: 'Mira',
    lastName: 'Kelly',
    departmentId,
    countryId,
  }
}

beforeAll(async () => {
  const url = process.env.TEST_DATABASE_URL
  if (!url) throw new Error('Run the database tests with npm run test:db')
  api = await startDirectoryTestApp(url)
  prisma = api.app.get(PrismaService)

  const [department, otherDepartment, country, otherCountry] = await Promise.all([
    prisma.department.create({ data: { name: 'Directory Engineering' } }),
    prisma.department.create({ data: { name: 'Directory Operations' } }),
    prisma.country.create({ data: { name: 'New Zealand', code: 'NZ' } }),
    prisma.country.create({ data: { name: 'Japan', code: 'JP' } }),
  ])
  departmentId = department.id
  otherDepartmentId = otherDepartment.id
  countryId = country.id
  otherCountryId = otherCountry.id

  await prisma.employee.createMany({
    data: [
      { ...profile('DIR-20'), id: higherId },
      { ...profile('DIR-10'), id: lowerId },
      { ...profile('DIR-30'), status: 'INACTIVE' },
      { ...profile('DIR-40'), countryId: otherCountryId },
      { ...profile('DIR-50'), departmentId: otherDepartmentId },
      { ...profile('DIR-LITERAL_%'), firstName: 'Noor' },
      { ...profile('DIR-LITERALAX'), firstName: 'Noor' },
    ],
  })
})

afterAll(async () => {
  await api?.app.close()
  jest.restoreAllMocks()
})

it('reads persisted master data in deterministic name order', async () => {
  const departments = await api.request('/departments')
  const countries = await api.request('/countries')
  expect(departments.status).toBe(200)
  expect(countries.status).toBe(200)
  const departmentRows = await departments.json() as { id: number; name: string }[]
  const countryRows = await countries.json() as { id: number; code: string }[]
  expect(departmentRows.filter(({ id }) => [departmentId, otherDepartmentId].includes(id)))
    .toEqual([{ id: departmentId, name: 'Directory Engineering' }, { id: otherDepartmentId, name: 'Directory Operations' }])
  expect(countryRows.filter(({ id }) => [countryId, otherCountryId].includes(id))).toEqual([
    { id: otherCountryId, name: 'Japan', code: 'JP' },
    { id: countryId, name: 'New Zealand', code: 'NZ' },
  ])
})

it('creates, retrieves and patches an employee with normalized fields', async () => {
  const initial = profile('DIR-CREATE')
  const response = await api.request('/employees', {
    method: 'POST',
    body: { ...initial, firstName: '  Ada  ', email: '  Ada@Directory.Example.Test ' },
  })
  expect(response.status).toBe(201)
  const created = await response.json() as { id: string }
  const path = `/employees/${created.id}`
  const detail = await api.request(path)
  expect(detail.status).toBe(200)
  expect(await detail.json()).toMatchObject({
    ...initial, email: 'ada@directory.example.test', firstName: 'Ada', status: 'ACTIVE',
    department: { id: departmentId, name: 'Directory Engineering' },
    country: { id: countryId, code: 'NZ' },
  })

  const updated = await api.request(path, {
    method: 'PATCH',
    body: { lastName: 'Byron', departmentId: otherDepartmentId, countryId: otherCountryId, employeeCode: 'DIR-UPDATED' },
  })
  expect(updated.status).toBe(200)
  expect(await updated.json()).toMatchObject({
    employeeCode: 'DIR-UPDATED', firstName: 'Ada', lastName: 'Byron', departmentId: otherDepartmentId, countryId: otherCountryId,
  })
  expect(await prisma.employee.findUniqueOrThrow({ where: { id: created.id } })).toMatchObject({
    employeeCode: 'DIR-UPDATED', status: 'ACTIVE',
  })
})

it('applies combined filters, full-name search, sorting and stable pagination in PostgreSQL', async () => {
  const filters = `departmentId=${departmentId}&countryId=${countryId}&status=ACTIVE&search=miRA%20KELLy&sortBy=lastName&sortOrder=desc&pageSize=1`
  const pageOne = await api.request(`/employees?${filters}&page=1`)
  const pageTwo = await api.request(`/employees?${filters}&page=2`)
  expect(pageOne.status).toBe(200)
  expect(await pageOne.json()).toMatchObject({ items: [{ id: lowerId }], total: 2, page: 1, pageSize: 1 })
  expect(await pageTwo.json()).toMatchObject({ items: [{ id: higherId }], total: 2, page: 2, pageSize: 1 })

  const literal = await api.request('/employees?search=literal_%25')
  expect(await literal.json()).toMatchObject({ items: [{ employeeCode: 'DIR-LITERAL_%' }], total: 1, page: 1, pageSize: 25 })

  const descending = await api.request(
    `/employees?departmentId=${departmentId}&countryId=${countryId}&search=Mira&sortBy=employeeCode&sortOrder=desc&pageSize=2`,
  )
  expect(await descending.json()).toMatchObject({ items: [{ employeeCode: 'DIR-30' }, { employeeCode: 'DIR-20' }], total: 3 })
})

it('maps duplicate codes, duplicate normalized emails and invalid foreign keys to client errors', async () => {
  const create = (body: object) => api.request('/employees', { method: 'POST', body })
  expect((await create({ ...profile('DIR-10'), email: 'unique@directory.example.test' })).status).toBe(409)
  expect((await create({ ...profile('DIR-NEW'), email: 'DIR-10@DIRECTORY.EXAMPLE.TEST' })).status).toBe(409)
  expect((await create({ ...profile('DIR-NEW'), departmentId: 2_147_483_647 })).status).toBe(400)
  expect((await create({ ...profile('DIR-NEW'), countryId: 2_147_483_647 })).status).toBe(400)

  const path = `/employees/${higherId}`
  expect((await api.request(path, { method: 'PATCH', body: { employeeCode: 'DIR-10' } })).status).toBe(409)
  expect((await api.request(path, { method: 'PATCH', body: { countryId: 2_147_483_647 } })).status).toBe(400)
  expect((await api.request(`/employees/${missingId}`)).status).toBe(404)
  expect((await api.request(`/employees/${missingId}`, { method: 'PATCH', body: { firstName: 'Mira' } })).status).toBe(404)
  expect((await api.request(`/employees/${missingId}/status`, { method: 'PATCH', body: { status: 'INACTIVE' } })).status).toBe(404)
  expect(await prisma.employee.findUniqueOrThrow({ where: { id: higherId } })).toMatchObject({ employeeCode: 'DIR-20', countryId })
})

it('lets the database resolve concurrent creates for the same employee code', async () => {
  const results = await Promise.all([
    api.request('/employees', { method: 'POST', body: profile('DIR-CONCURRENT') }),
    api.request('/employees', {
      method: 'POST', body: { ...profile('DIR-CONCURRENT'), email: 'concurrent-other@directory.example.test' },
    }),
  ])

  expect(results.map((response) => response.status).sort((left, right) => left - right)).toEqual([201, 409])
  expect(await prisma.employee.count({ where: { employeeCode: 'DIR-CONCURRENT' } })).toBe(1)
})

it('deactivates and reactivates without deleting or changing salary history', async () => {
  const employee = await prisma.employee.create({ data: profile('DIR-LIFECYCLE') })
  const hr = await prisma.user.create({
    data: { name: 'Directory Test HR', email: 'hr@directory.example.test', role: 'HR_MANAGER', passwordHash: 'test-fixture' },
  })
  const salary = await prisma.salaryRecord.create({
    data: { employeeId: employee.id, amount: '75000.25', currencyCode: 'NZD', effectiveFrom: new Date('2025-05-01'), createdBy: hr.id },
  })
  const path = `/employees/${employee.id}`

  for (const status of ['INACTIVE', 'INACTIVE', 'ACTIVE'] as const) {
    const response = await api.request(path + '/status', { method: 'PATCH', body: { status } })
    expect(response.status).toBe(200)
    const body: unknown = await response.json()
    expect(body).toMatchObject({ id: employee.id, status })
    expect(body).not.toHaveProperty('salaryRecords')
    const list = await api.request(`/employees?status=${status}&search=DIR-LIFECYCLE`)
    expect(await list.json()).toMatchObject({ items: [{ id: employee.id, status }], total: 1 })
    expect(await prisma.salaryRecord.findUniqueOrThrow({ where: { id: salary.id } })).toEqual(salary)
  }
})
