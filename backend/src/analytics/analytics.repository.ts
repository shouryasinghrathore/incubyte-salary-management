import { Injectable } from '@nestjs/common'
import { PrismaService } from '../database/prisma.service'
import { Prisma } from '../generated/prisma/client'
import { EmployeeStatus } from '../generated/prisma/enums'
import { currentSalaryQuery } from '../salary/current-salary.query'
import { AnalyticsQueryDto } from './analytics-query.dto'

type CurrencyMetrics = {
  currencyCode: string
  salariedCount: number
  total: string
  average: string
  min: string
  max: string
}

type CompensationRow = {
  id: number | null
  name: string | null
  employeeCount: number
  salariedCount: number
  unsalariedCount: number
  byCurrency: CurrencyMetrics[]
}

export type Breakdown = 'department' | 'country'

const dimensions = {
  summary: {
    group: Prisma.sql`NULL::integer AS id, NULL::text AS name`,
    join: Prisma.empty,
  },
  department: {
    group: Prisma.sql`department.id, department.name`,
    join: Prisma.sql`JOIN "Department" department ON department.id = employee."departmentId"`,
  },
  country: {
    group: Prisma.sql`country.id, country.name`,
    join: Prisma.sql`JOIN "Country" country ON country.id = employee."countryId"`,
  },
}

@Injectable()
export class AnalyticsRepository {
  constructor(private readonly prisma: PrismaService) {}

  aggregate(dimension: 'summary' | Breakdown, asOf: string, filters: AnalyticsQueryDto) {
    const { departmentId, countryId, currencyCode, includeInactive } = filters
    const { group, join } = dimensions[dimension]
    const conditions: Prisma.Sql[] = []

    if (!includeInactive) conditions.push(Prisma.sql`employee.status = ${EmployeeStatus.ACTIVE}::"EmployeeStatus"`)
    if (departmentId !== undefined) conditions.push(Prisma.sql`employee."departmentId" = ${departmentId}`)
    if (countryId !== undefined) conditions.push(Prisma.sql`employee."countryId" = ${countryId}`)
    if (currencyCode !== undefined) conditions.push(Prisma.sql`salary."currencyCode" = ${currencyCode}`)
    const where = conditions.length ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}` : Prisma.empty
    const currentSalary = currentSalaryQuery(Prisma.sql`employee.id`, asOf)

    return this.prisma.$queryRaw<CompensationRow[]>`
      WITH current_compensation AS (
        SELECT ${group}, salary."currencyCode" AS currency_code, salary.amount
        FROM "Employee" employee
        ${join}
        LEFT JOIN LATERAL (${currentSalary}) salary ON true
        ${where}
      ),
      currency_metrics AS (
        SELECT id, name, currency_code, COUNT(*) AS headcount,
          SUM(amount) AS total, MIN(amount) AS minimum, MAX(amount) AS maximum
        FROM current_compensation
        GROUP BY id, name, currency_code
      )
      SELECT id, name,
        SUM(headcount)::integer AS "employeeCount",
        COALESCE(SUM(headcount) FILTER (WHERE currency_code IS NOT NULL), 0)::integer AS "salariedCount",
        COALESCE(SUM(headcount) FILTER (WHERE currency_code IS NULL), 0)::integer AS "unsalariedCount",
        COALESCE(
          JSONB_AGG(JSONB_BUILD_OBJECT(
            'currencyCode', currency_code,
            'salariedCount', headcount,
            'total', total::text,
            -- Round half up in cents by adding half the divisor before integer division.
            'average', (DIV(total * 100 + headcount * 0.5, headcount) * 0.01)::text,
            'min', minimum::text,
            'max', maximum::text
          ) ORDER BY currency_code) FILTER (WHERE currency_code IS NOT NULL),
          '[]'::jsonb
        ) AS "byCurrency"
      FROM currency_metrics
      GROUP BY id, name
      ORDER BY name, id
    `
  }
}
