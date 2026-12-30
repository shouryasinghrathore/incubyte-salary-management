import { Prisma } from '../generated/prisma/client'

export function currentSalaryQuery(employeeId: Prisma.Sql, asOf: string) {
  return Prisma.sql`
    SELECT "amount", "currencyCode", "effectiveFrom"
    FROM "SalaryRecord"
    WHERE "employeeId" = ${employeeId} AND "effectiveFrom" <= ${asOf}::date
    ORDER BY "effectiveFrom" DESC
    LIMIT 1
  `
}
