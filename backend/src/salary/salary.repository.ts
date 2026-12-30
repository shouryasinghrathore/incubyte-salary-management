import { Injectable } from '@nestjs/common'
import { PaginationDto } from '../common/pagination.dto'
import { PrismaService } from '../database/prisma.service'
import { Prisma, type SalaryRecord } from '../generated/prisma/client'
import { EmployeeStatus } from '../generated/prisma/enums'

type NewSalaryRecord = Pick<SalaryRecord, 'employeeId' | 'amount' | 'currencyCode' | 'effectiveFrom' | 'createdBy'>

@Injectable()
export class SalaryRepository {
  constructor(private readonly prisma: PrismaService) {}

  append(data: NewSalaryRecord, requiredStatus: EmployeeStatus) {
    return this.prisma.$transaction(async (tx) => {
      // Serialize salary writes with updates to employment status.
      const [employee] = await tx.$queryRaw<{ status: EmployeeStatus }[]>`
        SELECT "status"::text FROM "Employee" WHERE "id" = ${data.employeeId}::uuid FOR UPDATE
      `
      if (!employee) return { outcome: 'missing' } as const
      if (employee.status !== requiredStatus) return { outcome: 'statusMismatch' } as const

      const record = await tx.salaryRecord.create({ data })
      return { outcome: 'created', record } as const
    })
  }

  async history(employeeId: string, { page, pageSize }: PaginationDto) {
    const [employee] = await this.prisma.$transaction([
      this.prisma.employee.findUnique({
        where: { id: employeeId },
        select: {
          _count: { select: { salaryRecords: true } },
          salaryRecords: {
            orderBy: { effectiveFrom: 'desc' },
            skip: (page - 1) * pageSize,
            take: pageSize,
          },
        },
      }),
    ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead })
    return employee
  }

  current(employeeId: string, asOf: Date) {
    return this.prisma.employee.findUnique({
      where: { id: employeeId },
      select: {
        salaryRecords: {
          where: { effectiveFrom: { lte: asOf } },
          orderBy: { effectiveFrom: 'desc' },
          take: 1,
        },
      },
    })
  }
}
