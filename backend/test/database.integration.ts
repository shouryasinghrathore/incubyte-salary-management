import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../src/generated/prisma/client'

const url = process.env.TEST_DATABASE_URL
if (!url) throw new Error('Run the database tests with npm run test:db')

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) })
const department = { name: 'Synthetic Engineering' }
const country = { name: 'United States', code: 'US' }
const user = {
  name: 'Synthetic HR Manager',
  email: 'hr@example.test',
  passwordHash: 'integration-test-placeholder',
  role: 'HR_MANAGER',
} as const
const employee = {
  employeeCode: 'TEST-001',
  firstName: 'Synthetic',
  lastName: 'Employee',
  email: 'employee@example.test',
}
const revisionDate = new Date('2025-02-03T00:00:00.000Z')
const nextDate = new Date('2025-03-03T00:00:00.000Z')

type ColumnDefinition = {
  column_name: string
  data_type: string
  numeric_precision: number | null
  numeric_scale: number | null
}

function checkViolation(constraint: string) {
  return {
    code: 'P2010',
    meta: {
      driverAdapterError: {
        cause: {
          originalCode: '23514',
          originalMessage: expect.stringContaining(`"${constraint}"`),
        },
      },
    },
  }
}

let departmentId: number
let countryId: number
let userId: string
let employeeId: string
let salaryId: string

beforeAll(async () => {
  const [savedDepartment, savedCountry, savedUser] = await Promise.all([
    db.department.create({ data: department }),
    db.country.create({ data: country }),
    db.user.create({ data: user }),
  ])
  departmentId = savedDepartment.id
  countryId = savedCountry.id
  userId = savedUser.id

  const savedEmployee = await db.employee.create({
    data: { ...employee, departmentId, countryId },
  })
  employeeId = savedEmployee.id

  const salary = await db.salaryRecord.create({
    data: {
      employeeId,
      amount: '1234567890123.45',
      currencyCode: 'GBP',
      effectiveFrom: revisionDate,
      createdBy: userId,
    },
  })
  salaryId = salary.id
})

afterAll(async () => {
  await db.$disconnect()
})

it('stores exact decimal amounts and date-only values and applies the default employee status', async () => {
  const salary = await db.salaryRecord.findUniqueOrThrow({
    where: { id: salaryId },
    include: { employee: true, creator: true },
  })
  expect(salary.amount.toFixed(2)).toBe('1234567890123.45')
  expect(salary.effectiveFrom).toEqual(revisionDate)
  expect(salary.currencyCode).toBe('GBP')
  expect(salary.employee.status).toBe('ACTIVE')
  expect(salary.creator.role).toBe('HR_MANAGER')

  const columns = await db.$queryRaw<ColumnDefinition[]>`
    SELECT column_name, data_type, numeric_precision, numeric_scale
    FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'SalaryRecord'
      AND column_name IN ('amount', 'effectiveFrom')
    ORDER BY column_name
  `
  expect(columns).toEqual([
    { column_name: 'amount', data_type: 'numeric', numeric_precision: 15, numeric_scale: 2 },
    { column_name: 'effectiveFrom', data_type: 'date', numeric_precision: null, numeric_scale: null },
  ])
})

it.each([
  ['0.00', '2026-01-01'],
  ['-0.01', '2026-02-01'],
  ['NaN', '2026-03-01'],
])('rejects the amount %s in PostgreSQL', async (amount, date) => {
  await expect(db.$executeRaw`
    INSERT INTO "SalaryRecord" ("employeeId", "amount", "currencyCode", "effectiveFrom", "createdBy")
    VALUES (${employeeId}::uuid, ${amount}::numeric, 'GBP', ${date}::date, ${userId}::uuid)
  `).rejects.toMatchObject(checkViolation('SalaryRecord_amount_positive_check'))
})

it('rejects a malformed country code in PostgreSQL', async () => {
  await expect(db.$executeRaw`
    INSERT INTO "Country" ("name", "code") VALUES ('Malformed Country', 'u1')
  `).rejects.toMatchObject(checkViolation('Country_code_format_check'))
})

it.each(['g1p', 'CAD'])('rejects the unsupported currency %s in PostgreSQL', async (code) => {
  await expect(db.$executeRaw`
    INSERT INTO "SalaryRecord" ("employeeId", "amount", "currencyCode", "effectiveFrom", "createdBy")
    VALUES (${employeeId}::uuid, 1.00, ${code}, DATE '2026-04-01', ${userId}::uuid)
  `).rejects.toMatchObject(checkViolation('SalaryRecord_currencyCode_supported_check'))
})

it('allows different employees on the same date and preserves revisions on distinct dates', async () => {
  const other = await db.employee.create({
    data: { ...employee, employeeCode: 'TEST-002', email: 'other@example.test', departmentId, countryId },
  })
  const data = { amount: '50000.01', currencyCode: 'USD', createdBy: userId }
  await db.salaryRecord.create({ data: { ...data, employeeId: other.id, effectiveFrom: revisionDate } })
  await db.salaryRecord.create({ data: { ...data, employeeId, effectiveFrom: nextDate } })

  const history = await db.salaryRecord.findMany({ where: { employeeId }, orderBy: { effectiveFrom: 'asc' } })
  expect(history.map((record) => record.effectiveFrom)).toEqual([revisionDate, nextDate])
})

it.each([
  revisionDate,
  new Date('2025-02-03T23:59:59.999Z'),
])('rejects a second salary on the same effective date when given %s', async (effectiveFrom) => {
  await expect(db.salaryRecord.create({
    data: { employeeId, amount: '1.00', currencyCode: 'GBP', effectiveFrom, createdBy: userId },
  })).rejects.toMatchObject({ code: 'P2002' })
})

it.each(['departmentId', 'countryId'] as const)('rejects an employee with a missing %s reference', async (field) => {
  await expect(db.employee.create({
    data: { ...employee, employeeCode: 'TEST-FK', email: 'invalid-fk@example.test', departmentId, countryId, [field]: -1 },
  })).rejects.toMatchObject({ code: 'P2003' })
})

it.each(['employeeId', 'createdBy'] as const)('rejects a salary with a missing %s reference', async (field) => {
  await expect(db.salaryRecord.create({
    data: {
      employeeId,
      amount: '1.00',
      currencyCode: 'GBP',
      effectiveFrom: new Date('2025-04-01T00:00:00.000Z'),
      createdBy: userId,
      [field]: '00000000-0000-0000-0000-000000000000',
    },
  })).rejects.toMatchObject({ code: 'P2003' })
})

it.each([
  ['user email', () => db.user.create({ data: user })],
  ['department name', () => db.department.create({ data: department })],
  ['country name', () => db.country.create({ data: { ...country, code: 'CA' } })],
  ['country code', () => db.country.create({ data: { ...country, name: 'Duplicate Code' } })],
  ['employee code', () => db.employee.create({
    data: { ...employee, email: 'duplicate-code@example.test', departmentId, countryId },
  })],
  ['employee email', () => db.employee.create({
    data: { ...employee, employeeCode: 'TEST-EMAIL', departmentId, countryId },
  })],
  ['user ID', () => db.user.create({
    data: { ...user, id: userId, email: 'duplicate-user-id@example.test' },
  })],
  ['department ID', () => db.department.create({
    data: { id: departmentId, name: 'Duplicate Department ID' },
  })],
  ['country ID', () => db.country.create({
    data: { id: countryId, name: 'Duplicate Country ID', code: 'FR' },
  })],
  ['employee ID', () => db.employee.create({
    data: { ...employee, id: employeeId, employeeCode: 'TEST-ID', email: 'duplicate-id@example.test', departmentId, countryId },
  })],
  ['salary ID', () => db.salaryRecord.create({
    data: {
      id: salaryId,
      employeeId,
      amount: '1.00',
      currencyCode: 'GBP',
      effectiveFrom: new Date('2025-05-01T00:00:00.000Z'),
      createdBy: userId,
    },
  })],
] as const)('enforces unique %s', async (_label, createDuplicate) => {
  await expect(createDuplicate()).rejects.toMatchObject({ code: 'P2002' })
})

it.each([
  ['department with employees', () => db.department.delete({ where: { id: departmentId } })],
  ['country with employees', () => db.country.delete({ where: { id: countryId } })],
  ['employee with salary history', () => db.employee.delete({ where: { id: employeeId } })],
  ['user who created salary history', () => db.user.delete({ where: { id: userId } })],
] as const)('blocks deleting a %s and preserves dependent rows', async (_label, deleteParent) => {
  await expect(deleteParent()).rejects.toMatchObject({ code: 'P2003' })
  await expect(db.employee.findUniqueOrThrow({ where: { id: employeeId } }))
    .resolves.toMatchObject({ departmentId, countryId })
  await expect(db.salaryRecord.findUniqueOrThrow({ where: { id: salaryId } }))
    .resolves.toMatchObject({ employeeId, createdBy: userId })
})
