import { Injectable } from '@nestjs/common'
import { PrismaService } from '../database/prisma.service'
import { Prisma } from '../generated/prisma/client'
import { currentSalaryQuery } from '../salary/current-salary.query'
import type { CsvExportQueryDto } from './csv-export-query.dto'
import type { CsvColumn } from './csv-file'
import type { ImportRow } from './csv-import.validation'

export type ResolvedImportRow = {
  employee: ImportRow['employee'] & { departmentId: number; countryId: number }
  salary: ImportRow['salary']
}

const IMPORT_BATCH_SIZE = 1_000

@Injectable()
export class CsvRepository {
  constructor(private readonly prisma: PrismaService) {}

  transaction<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>) {
    return this.prisma.$transaction(operation, { timeout: 30_000 })
  }

  async references(rows: ImportRow[], db: Prisma.TransactionClient = this.prisma) {
    const departmentNames = [...new Set(rows.map(({ department }) => department))]
    const countryCodes = [...new Set(rows.map(({ countryCode }) => countryCode))]
    const employeeCodes = [...new Set(rows.map(({ employee }) => employee.employeeCode))]
    const emails = [...new Set(rows.map(({ employee }) => employee.email))]

    const [departments, countries, employees] = await Promise.all([
      db.department.findMany({ where: { name: { in: departmentNames } }, select: { id: true, name: true } }),
      db.country.findMany({ where: { code: { in: countryCodes } }, select: { id: true, code: true } }),
      db.employee.findMany({
        where: { OR: [{ employeeCode: { in: employeeCodes } }, { email: { in: emails } }] },
        select: { employeeCode: true, email: true },
      }),
    ])

    return {
      departmentIds: new Map(departments.map(({ name, id }) => [name, id])),
      countryIds: new Map(countries.map(({ code, id }) => [code, id])),
      existingCodes: new Set(employees.map(({ employeeCode }) => employeeCode)),
      existingEmails: new Set(employees.map(({ email }) => email)),
    }
  }

  async insert(tx: Prisma.TransactionClient, rows: ResolvedImportRow[], createdBy: string) {
    for (let start = 0; start < rows.length; start += IMPORT_BATCH_SIZE) {
      const batch = rows.slice(start, start + IMPORT_BATCH_SIZE)
      const employees = await tx.employee.createManyAndReturn({
        data: batch.map(({ employee }) => employee),
        select: { id: true, employeeCode: true },
      })
      const employeeIds = new Map(employees.map(({ id, employeeCode }) => [employeeCode, id]))

      await tx.salaryRecord.createMany({
        data: batch.map(({ employee, salary }) => ({
          ...salary, employeeId: employeeIds.get(employee.employeeCode)!, createdBy,
        })),
      })
    }
  }

  export({ departmentId, countryId, status, currencyCode }: CsvExportQueryDto, asOf: string) {
    const conditions: Prisma.Sql[] = []
    if (departmentId !== undefined) conditions.push(Prisma.sql`employee."departmentId" = ${departmentId}`)
    if (countryId !== undefined) conditions.push(Prisma.sql`employee."countryId" = ${countryId}`)
    if (status !== undefined) conditions.push(Prisma.sql`employee.status = ${status}::"EmployeeStatus"`)
    if (currencyCode !== undefined) conditions.push(Prisma.sql`salary."currencyCode" = ${currencyCode}`)
    const where = conditions.length ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}` : Prisma.empty
    const currentSalary = currentSalaryQuery(Prisma.sql`employee.id`, asOf)

    return this.prisma.$queryRaw<Record<CsvColumn, string | null>[]>`
      SELECT employee."employeeCode", employee."firstName", employee."lastName", employee.email,
        department.name AS department, country.code AS "countryCode",
        salary.amount::text AS amount, salary."currencyCode",
        TO_CHAR(salary."effectiveFrom", 'YYYY-MM-DD') AS "effectiveFrom"
      FROM "Employee" employee
      JOIN "Department" department ON department.id = employee."departmentId"
      JOIN "Country" country ON country.id = employee."countryId"
      LEFT JOIN LATERAL (${currentSalary}) salary ON true
      ${where}
      ORDER BY employee."employeeCode"
    `
  }
}
