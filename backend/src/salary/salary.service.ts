import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { PaginationDto } from '../common/pagination.dto'
import { Prisma, SalaryRecord } from '../generated/prisma/client'
import { EmployeeStatus } from '../generated/prisma/enums'
import { AppendSalaryDto } from './salary.dto'
import { SalaryRepository } from './salary.repository'
import { formatDate, parseEffectiveDate, parseSalaryAmount, utcToday } from './salary-values'

function serializeSalary(record: SalaryRecord) {
  return { ...record, amount: record.amount.toFixed(2), effectiveFrom: formatDate(record.effectiveFrom) }
}

@Injectable()
export class SalaryService {
  constructor(private readonly salaries: SalaryRepository) {}

  async append(employeeId: string, input: AppendSalaryDto, createdBy: string) {
    const amount = parseSalaryAmount(input.amount)
    const effectiveFrom = parseEffectiveDate(input.effectiveFrom)

    try {
      const result = await this.salaries.append({
        employeeId, amount, currencyCode: input.currencyCode, effectiveFrom, createdBy,
      }, EmployeeStatus.ACTIVE)

      if (result.outcome === 'missing') throw new NotFoundException('Employee not found')
      if (result.outcome === 'statusMismatch') throw new ConflictException('Cannot assign or revise salary for an inactive employee')
      return serializeSalary(result.record)
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('A salary record already exists for this effective date')
      }
      throw error
    }
  }

  async history(employeeId: string, pagination: PaginationDto) {
    const employee = await this.salaries.history(employeeId, pagination)
    if (!employee) throw new NotFoundException('Employee not found')
    return {
      items: employee.salaryRecords.map(serializeSalary),
      total: employee._count.salaryRecords,
      page: pagination.page,
      pageSize: pagination.pageSize,
    }
  }

  async current(employeeId: string) {
    const employee = await this.salaries.current(employeeId, utcToday())
    if (!employee) throw new NotFoundException('Employee not found')
    const [record] = employee.salaryRecords
    if (!record) throw new NotFoundException('Employee has no current salary')
    return serializeSalary(record)
  }
}
