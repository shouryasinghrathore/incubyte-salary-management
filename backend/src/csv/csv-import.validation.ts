import { BadRequestException } from '@nestjs/common'
import { plainToInstance } from 'class-transformer'
import { validateSync } from 'class-validator'
import { EmployeeIdentityDto } from '../employees/dto/employee-profile.dto'
import type { Prisma } from '../generated/prisma/client'
import { AppendSalaryDto } from '../salary/salary.dto'
import { parseEffectiveDate, parseSalaryAmount } from '../salary/salary-values'
import { CSV_COLUMNS, readCsvRecords, type CsvRowError } from './csv-file'

export type ImportRow = {
  row: number
  employee: EmployeeIdentityDto
  department: string
  countryCode: string
  salary: { amount: Prisma.Decimal; currencyCode: string; effectiveFrom: Date }
}

type IdentityField = 'employeeCode' | 'email'

function checkDuplicate(
  indexes: Map<string, number[]>, field: IdentityField, key: string, row: number, errors: CsvRowError[],
) {
  if (!key) return
  const seen = indexes.get(key)
  if (!seen) {
    indexes.set(key, [row])
    return
  }
  const message = field === 'email' ? 'Email appears more than once in the file' : 'Employee code appears more than once in the file'
  if (seen.length === 1) errors.push({ row: seen[0], field, message })
  errors.push({ row, field, message })
  seen.push(row)
}

export function validateImportFile(buffer: Buffer) {
  const records = readCsvRecords(buffer)
  const errors: CsvRowError[] = []
  const rows: ImportRow[] = []
  const seenCodes = new Map<string, number[]>()
  const seenEmails = new Map<string, number[]>()

  for (const [index, record] of records.entries()) {
    const row = index + 2
    if (record.length !== CSV_COLUMNS.length) {
      errors.push({ row, field: 'csv', message: `Expected ${CSV_COLUMNS.length} fields` })
      continue
    }

    const [employeeCode, firstName, lastName, email, departmentCell, countryCell, amountCell, currencyCode, dateCell] = record
    const employee = plainToInstance(EmployeeIdentityDto, { employeeCode, firstName, lastName, email })
    const salary = plainToInstance(AppendSalaryDto, { amount: amountCell, currencyCode, effectiveFrom: dateCell })
    const department = departmentCell.trim()
    const countryCode = countryCell.trim()
    const rowErrors = [
      ...validateSync(employee),
      ...validateSync(salary),
    ].map(({ property, constraints }): CsvRowError => ({
      row, field: property as CsvRowError['field'], message: Object.values(constraints ?? {}).join('; '),
    }))
    if (!/^\P{Cc}+$/u.test(department)) {
      rowErrors.push({ row, field: 'department', message: 'Department must be a non-empty name without control characters' })
    }
    if (!/^[A-Z]{2}$/.test(countryCode)) {
      rowErrors.push({ row, field: 'countryCode', message: 'Use an uppercase two-letter country code' })
    }

    let amount: Prisma.Decimal | undefined
    let effectiveFrom: Date | undefined
    try {
      amount = parseSalaryAmount(salary.amount)
    } catch (error) {
      if (!(error instanceof BadRequestException)) throw error
      rowErrors.push({ row, field: 'amount', message: error.message })
    }
    try {
      effectiveFrom = parseEffectiveDate(salary.effectiveFrom)
    } catch (error) {
      if (!(error instanceof BadRequestException)) throw error
      rowErrors.push({ row, field: 'effectiveFrom', message: error.message })
    }

    if (!rowErrors.length && amount && effectiveFrom) {
      rows.push({ row, employee, department, countryCode, salary: { amount, currencyCode: salary.currencyCode, effectiveFrom } })
    }

    errors.push(...rowErrors)
    checkDuplicate(seenCodes, 'employeeCode', employee.employeeCode, row, errors)
    checkDuplicate(seenEmails, 'email', employee.email, row, errors)
  }
  return { rowCount: records.length, rows, errors }
}
