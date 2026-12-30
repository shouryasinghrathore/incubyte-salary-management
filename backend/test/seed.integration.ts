import { hashPassword } from '../src/auth/password'
import { AuthUsersRepository } from '../src/auth/auth-users.repository'
import { runSeedCommand } from '../src/commands/seed-employees'
import { PrismaService } from '../src/database/prisma.service'

const optIn = ['--confirm-synthetic']
const hrEmail = 'hr-demo@example.test'
const asOf = new Date('2026-12-31')
const seedEmployees = { employeeCode: { startsWith: 'DEMO-' } }
const ranges = {
  IN: ['INR', 450_000, 3_500_000],
  US: ['USD', 50_000, 190_000],
  GB: ['GBP', 28_000, 125_000],
  DE: ['EUR', 36_000, 120_000],
  SG: ['SGD', 42_000, 170_000],
  AU: ['AUD', 60_000, 180_000],
} as const
const departments = ['Engineering', 'Finance', 'Operations', 'People', 'Sales', 'Support']
let prisma: PrismaService
let existingCountries: number[]
let existingDepartments: number[]
let authorId: string | undefined

beforeAll(async () => {
  if (!process.env.TEST_DATABASE_URL || process.env.DATABASE_URL !== process.env.TEST_DATABASE_URL) {
    throw new Error('Run the seed tests with npm run test:db')
  }
  prisma = new PrismaService()
  existingCountries = (await prisma.country.findMany({ select: { id: true } })).map(({ id }) => id)
  existingDepartments = (await prisma.department.findMany({ select: { id: true } })).map(({ id }) => id)
})

afterAll(async () => {
  if (!prisma) return
  try {
    if (authorId) await prisma.salaryRecord.deleteMany({ where: { createdBy: authorId } })
    await prisma.employee.deleteMany({ where: { OR: [seedEmployees, { employeeCode: 'SEED-TEST-EXISTING' }] } })
    if (authorId) await prisma.user.delete({ where: { id: authorId } })
    await prisma.department.deleteMany({ where: { name: { in: departments }, id: { notIn: existingDepartments } } })
    await prisma.country.deleteMany({ where: { code: { in: Object.keys(ranges) }, id: { notIn: existingCountries } } })
  } finally {
    await prisma.$disconnect()
  }
})

it('requires explicit opt-in and a provisioned demo HR manager before writing', async () => {
  await expect(runSeedCommand([])).rejects.toThrow('--confirm-synthetic')
  await expect(runSeedCommand(optIn)).rejects.toThrow('hr:provision')
  expect(await prisma.employee.count({ where: seedEmployees })).toBe(0)
  expect(await prisma.department.count({ where: { id: { notIn: existingDepartments } } })).toBe(0)
  expect(await prisma.country.count({ where: { id: { notIn: existingCountries } } })).toBe(0)
})

it('rolls back on an existing email, seeds all fixtures, and leaves subsequent edits intact', async () => {
  const passwordHash = await hashPassword(crypto.randomUUID())
  const users = new AuthUsersRepository(prisma)
  await users.createHrManager({ name: 'Demo HR', email: hrEmail, passwordHash })
  authorId = (await users.findByEmail(hrEmail))!.id

  const country = await prisma.country.create({ data: { code: 'ZW', name: 'Zimbabwe' } })
  const department = await prisma.department.create({ data: { name: 'Seed Test Existing' } })
  const existing = await prisma.employee.create({ data: {
    employeeCode: 'SEED-TEST-EXISTING', firstName: 'Existing', lastName: 'Employee',
    email: 'demo-10000@employees.example.test', countryId: country.id, departmentId: department.id,
  } })

  try {
    const counts = async () => Promise.all([prisma.employee.count(), prisma.salaryRecord.count()])
    const countsBefore = await counts()
    await expect(runSeedCommand(optIn)).rejects.toMatchObject({ code: 'P2002' })
    expect(await counts()).toEqual(countsBefore)
    expect(await prisma.employee.findUnique({ where: { id: existing.id } })).toEqual(existing)
    expect(await prisma.department.findUnique({ where: { name: 'Engineering' } })).toBeNull()

    const nonConflicting = await prisma.employee.update({
      where: { id: existing.id }, data: { email: 'existing@seed.example.test' },
    })
    const runs = await Promise.all([runSeedCommand(optIn), runSeedCommand(optIn)])
    expect(runs.map(({ employeesCreated }) => employeesCreated).sort((a, b) => a - b)).toEqual([0, 10_000])

    const employees = await prisma.employee.findMany({
      where: seedEmployees,
      include: { country: true, department: true, salaryRecords: { orderBy: { effectiveFrom: 'asc' } } },
    })
    expect(employees).toHaveLength(10_000)
    expect(new Set(employees.map(({ email }) => email)).size).toBe(10_000)
    expect(new Set(employees.map(({ country }) => country.code))).toEqual(new Set(Object.keys(ranges)))
    expect(new Set(employees.map(({ department }) => department.name))).toEqual(new Set(departments))
    expect(employees.filter(({ status }) => status === 'INACTIVE')).toHaveLength(500)
    expect(employees.filter(({ salaryRecords }) => salaryRecords.length === 0)).toHaveLength(100)
    expect(employees.filter(({ salaryRecords }) => !salaryRecords.some((row) => row.effectiveFrom <= asOf))).toHaveLength(300)
    const future = employees.filter(({ salaryRecords }) => salaryRecords.some((row) => row.effectiveFrom > asOf))
    expect(future).toHaveLength(700)
    expect(new Set(future.map(({ country }) => country.code))).toEqual(new Set(Object.keys(ranges)))
    expect(employees.filter(({ salaryRecords }) => salaryRecords.filter((row) => row.effectiveFrom <= asOf).length === 2))
      .toHaveLength(9_700)

    const invalid = employees.flatMap(({ country, salaryRecords, id }) => {
      const [currency, min, max] = ranges[country.code as keyof typeof ranges]
      return salaryRecords.filter((row, index) =>
        row.employeeId !== id || row.createdBy !== authorId || row.currencyCode !== currency ||
        row.amount.lt(min) || row.amount.gt(max) || row.amount.decimalPlaces() > 2 ||
        (index > 0 && (row.effectiveFrom <= salaryRecords[index - 1].effectiveFrom ||
          row.amount.lte(salaryRecords[index - 1].amount))),
      )
    })
    expect(invalid).toHaveLength(0)
    expect(await counts()).toEqual([countsBefore[0] + 10_000, countsBefore[1] + 20_100])

    const fixture = await prisma.employee.findUniqueOrThrow({ where: { employeeCode: 'DEMO-00001' } })
    const originalSalary = await prisma.salaryRecord.findFirstOrThrow({ where: { employeeId: fixture.id } })
    const edited = await prisma.employee.update({
      where: { id: fixture.id }, data: { employeeCode: 'DEMO-EDITED', email: 'edited@seed.example.test', firstName: 'Edited' },
    })
    const revision = await prisma.salaryRecord.create({
      data: { employeeId: fixture.id, createdBy: authorId, amount: '900000.50', currencyCode: 'INR', effectiveFrom: asOf },
    })
    await expect(runSeedCommand(optIn)).resolves.toEqual({ employeesCreated: 0, salariesCreated: 0 })
    expect(await counts()).toEqual([countsBefore[0] + 10_000, countsBefore[1] + 20_101])
    expect(await prisma.employee.findUnique({ where: { id: edited.id } })).toEqual(edited)
    expect(await prisma.employee.findUnique({ where: { id: existing.id } })).toEqual(nonConflicting)
    expect(await prisma.salaryRecord.findUnique({ where: { id: originalSalary.id } })).toEqual(originalSalary)
    expect(await prisma.salaryRecord.findUnique({ where: { id: revision.id } })).toEqual(revision)
    expect((await users.findByEmail(hrEmail))?.passwordHash).toBe(passwordHash)
  } finally {
    await prisma.employee.delete({ where: { id: existing.id } })
    await prisma.country.delete({ where: { id: country.id } })
    await prisma.department.delete({ where: { id: department.id } })
  }
}, 60_000)
