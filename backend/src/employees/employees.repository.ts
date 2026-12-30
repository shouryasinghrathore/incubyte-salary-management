import { Injectable } from '@nestjs/common'
import { PrismaService } from '../database/prisma.service'
import { Prisma } from '../generated/prisma/client'
import { EmployeeStatus } from '../generated/prisma/enums'
import { SalaryCurrency } from '../salary/salary-values'
import { EmployeeDirectoryDto } from './dto/employee-directory.dto'
import { CreateEmployeeDto, UpdateEmployeeDto } from './dto/employee-profile.dto'

const employeeFields = {
  id: true,
  employeeCode: true,
  firstName: true,
  lastName: true,
  email: true,
  status: true,
  departmentId: true,
  countryId: true,
  createdAt: true,
  updatedAt: true,
  department: { select: { id: true, name: true } },
  country: { select: { id: true, name: true, code: true } },
} satisfies Prisma.EmployeeSelect

const sortColumns = {
  employeeCode: Prisma.sql`e."employeeCode"`,
  firstName: Prisma.sql`e."firstName"`,
  lastName: Prisma.sql`e."lastName"`,
  email: Prisma.sql`e."email"`,
  status: Prisma.sql`e."status"`,
  createdAt: Prisma.sql`e."createdAt"`,
} satisfies Record<EmployeeDirectoryDto['sortBy'], Prisma.Sql>

export type CurrentSalaryFilter = {
  asOf: string
  currency: SalaryCurrency
  min?: Prisma.Decimal
  max?: Prisma.Decimal
}

@Injectable()
export class EmployeesRepository {
  constructor(private readonly prisma: PrismaService) {}

  list(
    { search, departmentId, countryId, status, page, pageSize, sortBy, sortOrder }: EmployeeDirectoryDto,
    salary?: CurrentSalaryFilter,
  ) {
    const words = search ? search.split(/\s+/u) : []
    const conditions = words.map((word) => {
      const pattern = `%${word.replace(/[\\%_]/g, '\\$&')}%`
      return Prisma.sql`(e."employeeCode" ILIKE ${pattern} OR e."firstName" ILIKE ${pattern}
        OR e."lastName" ILIKE ${pattern} OR e."email" ILIKE ${pattern})`
    })
    if (departmentId !== undefined) conditions.push(Prisma.sql`e."departmentId" = ${departmentId}`)
    if (countryId !== undefined) conditions.push(Prisma.sql`e."countryId" = ${countryId}`)
    if (status !== undefined) conditions.push(Prisma.sql`e."status" = ${status}::"EmployeeStatus"`)

    const from = salary ? Prisma.sql`
      FROM "Employee" e
      JOIN LATERAL (
        SELECT "amount", "currencyCode"
        FROM "SalaryRecord"
        WHERE "employeeId" = e."id" AND "effectiveFrom" <= ${salary.asOf}::date
        ORDER BY "effectiveFrom" DESC
        LIMIT 1
      ) current_salary ON true
    ` : Prisma.sql`FROM "Employee" e`

    if (salary) {
      conditions.push(Prisma.sql`current_salary."currencyCode" = ${salary.currency}`)
      if (salary.min) conditions.push(Prisma.sql`current_salary."amount" >= ${salary.min}::numeric`)
      if (salary.max) conditions.push(Prisma.sql`current_salary."amount" <= ${salary.max}::numeric`)
    }

    const where = conditions.length ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}` : Prisma.empty
    const direction = sortOrder === 'desc' ? Prisma.sql`DESC` : Prisma.sql`ASC`

    return this.prisma.$transaction(async (tx) => {
      const ids = await tx.$queryRaw<{ id: string }[]>`
        SELECT e."id" ${from} ${where}
        ORDER BY ${sortColumns[sortBy]} ${direction}, e."id" ASC
        LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}
      `
      const [count] = await tx.$queryRaw<{ total: number }[]>`
        SELECT COUNT(*)::integer AS total ${from} ${where}
      `
      // Hydrate only the selected page using the same projection as individual employee reads.
      const items = await tx.employee.findMany({
        where: { id: { in: ids.map(({ id }) => id) } },
        select: employeeFields,
        orderBy: [{ [sortBy]: sortOrder }, { id: 'asc' }],
      })
      return [items, count.total] as const
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead })
  }

  findById(id: string) {
    return this.prisma.employee.findUnique({ where: { id }, select: employeeFields })
  }

  create(profile: CreateEmployeeDto) {
    return this.prisma.employee.create({ data: { ...profile }, select: employeeFields })
  }

  update(id: string, changes: UpdateEmployeeDto | { status: EmployeeStatus }) {
    return this.prisma.employee.update({ where: { id }, data: { ...changes }, select: employeeFields })
  }
}
