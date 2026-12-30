import 'reflect-metadata'
import { parseArgs } from 'node:util'
import { loadLocalEnv } from '../config/local-env'
import { PrismaService } from '../database/prisma.service'
import { Prisma } from '../generated/prisma/client'
import { UserRole } from '../generated/prisma/enums'
import { departments, markets, syntheticEmployee } from './synthetic-employees'

const EMPLOYEE_COUNT = 10_000
const BATCH_SIZE = 1_000
const DEMO_HR_EMAIL = 'hr-demo@example.test'

class SeedError extends Error {}

async function insertFixtures(tx: Prisma.TransactionClient) {
  // Serialize cooperating seed runs until the transaction commits or rolls back.
  await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(8008, 1)`

  const creator = await tx.user.findUnique({
    where: { email: DEMO_HR_EMAIL },
    select: { id: true, role: true },
  })
  if (creator?.role !== UserRole.HR_MANAGER) {
    throw new SeedError(`Provision ${DEMO_HR_EMAIL} with npm run hr:provision before seeding.`)
  }

  const fixtures = Array.from({ length: EMPLOYEE_COUNT }, (_, index) => syntheticEmployee(index + 1))
  const existing = await tx.employee.findMany({
    where: { id: { in: fixtures.map(({ employee }) => employee.id) } },
    select: { id: true },
  })
  const existingIds = new Set(existing.map(({ id }) => id))
  const pending = fixtures.filter(({ employee }) => !existingIds.has(employee.id))
  if (pending.length === 0) return { employeesCreated: 0, salariesCreated: 0 }

  const countries = markets.map(({ name, code }) => ({ name, code }))
  await tx.country.createMany({ data: countries, skipDuplicates: true })
  await tx.department.createMany({ data: departments.map((name) => ({ name })), skipDuplicates: true })

  const countryRows = await tx.country.findMany({
    where: { code: { in: countries.map(({ code }) => code) } },
    select: { id: true, code: true },
  })
  const departmentRows = await tx.department.findMany({
    where: { name: { in: departments } },
    select: { id: true, name: true },
  })
  const countryIds = new Map(countryRows.map(({ id, code }) => [code, id]))
  const departmentIds = new Map(departmentRows.map(({ id, name }) => [name, id]))

  let salariesCreated = 0
  for (let start = 0; start < pending.length; start += BATCH_SIZE) {
    const batch = pending.slice(start, start + BATCH_SIZE)
    await tx.employee.createMany({
      data: batch.map(({ employee, countryCode, department }) => {
        const countryId = countryIds.get(countryCode)
        const departmentId = departmentIds.get(department)
        if (countryId === undefined || departmentId === undefined) {
          throw new SeedError('Could not resolve seed country or department. Check for conflicting master data.')
        }
        return { ...employee, countryId, departmentId }
      }),
    })

    const { count } = await tx.salaryRecord.createMany({
      data: batch.flatMap(({ employee, salaries }) =>
        salaries.map((salary) => ({ ...salary, employeeId: employee.id, createdBy: creator.id })),
      ),
    })
    salariesCreated += count
  }
  return { employeesCreated: pending.length, salariesCreated }
}

export async function runSeedCommand(args: string[]) {
  const { values } = parseArgs({
    args,
    options: { 'confirm-synthetic': { type: 'boolean' } },
    strict: true,
  })
  if (!values['confirm-synthetic']) {
    throw new SeedError('Pass --confirm-synthetic to seed the configured demo database.')
  }

  loadLocalEnv()
  if (process.env.NODE_ENV === 'production') {
    throw new SeedError('Seeding requires a non-production environment.')
  }

  const prisma = new PrismaService()
  try {
    return await prisma.$transaction(insertFixtures, {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      timeout: 60_000,
    })
  } finally {
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  void runSeedCommand(process.argv.slice(2)).then(({ employeesCreated, salariesCreated }) => {
    console.info(`Seed complete. Created ${employeesCreated} employees and ${salariesCreated} salary records.`)
  }).catch((error: unknown) => {
    if (error instanceof SeedError) {
      console.error(error.message)
    } else if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      console.error('Seed rolled back because a synthetic identity conflicts with existing data.')
    } else {
      console.error('Seeding failed. Check the command arguments, database configuration, and migrations.')
    }
    process.exitCode = 1
  })
}
