import { BadRequestException, ConflictException, Injectable } from '@nestjs/common'
import { Prisma } from '../generated/prisma/client'
import { formatDate, utcToday } from '../salary/salary-values'
import type { CsvExportQueryDto } from './csv-export-query.dto'
import { serializeCsv, type CsvRowError } from './csv-file'
import { validateImportFile } from './csv-import.validation'
import { CsvRepository, type ResolvedImportRow } from './csv.repository'

@Injectable()
export class CsvService {
  constructor(private readonly csv: CsvRepository) {}

  async preview(buffer: Buffer) {
    const { report } = await this.resolve(validateImportFile(buffer))
    return report
  }

  async commit(buffer: Buffer, createdBy: string) {
    const file = validateImportFile(buffer)
    try {
      return await this.csv.transaction(async (tx) => {
        const { report, ready } = await this.resolve(file, tx)
        if (report.errors.length) throw new BadRequestException({ message: 'CSV validation failed', ...report })
        await this.csv.insert(tx, ready, createdBy)
        return { importedCount: ready.length }
      })
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || !['P2002', 'P2003', 'P2034'].includes(error.code)) {
        throw error
      }

      // A concurrent write can win after the reference checks. The transaction has rolled back.
      const { report } = await this.resolve(file)
      if (report.errors.length) throw new BadRequestException({ message: 'CSV validation failed', ...report })
      throw new ConflictException('The import could not be committed. Preview the file and retry.')
    }
  }

  async export(filters: CsvExportQueryDto) {
    return serializeCsv(await this.csv.export(filters, formatDate(utcToday())))
  }

  private async resolve(file: ReturnType<typeof validateImportFile>, tx?: Prisma.TransactionClient) {
    const errors = [...file.errors]
    const ready: ResolvedImportRow[] = []

    if (file.rows.length) {
      const references = await this.csv.references(file.rows, tx)
      for (const { row, employee, department, countryCode, salary } of file.rows) {
        const rowErrors: CsvRowError[] = []
        const departmentId = references.departmentIds.get(department)
        const countryId = references.countryIds.get(countryCode)
        if (departmentId === undefined) rowErrors.push({ row, field: 'department', message: 'Unknown department' })
        if (countryId === undefined) rowErrors.push({ row, field: 'countryCode', message: 'Unknown country code' })
        if (references.existingCodes.has(employee.employeeCode)) {
          rowErrors.push({ row, field: 'employeeCode', message: 'Employee code already exists' })
        }
        if (references.existingEmails.has(employee.email)) {
          rowErrors.push({ row, field: 'email', message: 'Email already exists' })
        }
        errors.push(...rowErrors)
        if (!rowErrors.length && departmentId !== undefined && countryId !== undefined) {
          ready.push({ employee: { ...employee, departmentId, countryId }, salary })
        }
      }
    }

    const invalidRows = new Set(errors.map(({ row }) => row))
    errors.sort((a, b) => a.row - b.row)
    return {
      report: { rowCount: file.rowCount, validRowCount: file.rowCount - invalidRows.size, errors },
      ready,
    }
  }
}
