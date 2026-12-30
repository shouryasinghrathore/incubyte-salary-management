import { BadRequestException, PayloadTooLargeException, UnsupportedMediaTypeException } from '@nestjs/common'
import { CsvError, parse } from 'csv-parse/sync'
import type { IncomingMessage } from 'node:http'

const MAX_BYTES = 10_000_000
const MAX_ROWS = 10_000

export const CSV_COLUMNS = [
  'employeeCode', 'firstName', 'lastName', 'email', 'department', 'countryCode', 'amount', 'currencyCode', 'effectiveFrom',
] as const

export type CsvColumn = (typeof CSV_COLUMNS)[number]
export type CsvRowError = { row: number; field: CsvColumn | 'csv'; message: string }

export async function readCsvUpload(request: IncomingMessage) {
  const type = request.headers['content-type']?.split(';', 1)[0].trim().toLowerCase()
  const encoding = request.headers['content-encoding']?.trim().toLowerCase()
  if (type !== 'text/csv' || (encoding && encoding !== 'identity')) {
    throw new UnsupportedMediaTypeException('Send an uncompressed UTF-8 text/csv body')
  }

  if (Number(request.headers['content-length']) > MAX_BYTES) {
    throw new PayloadTooLargeException('CSV uploads are limited to 10 MB')
  }

  let length = 0
  const chunks: Buffer[] = []
  // Keep the socket open so an oversized chunked request receives the 413 response.
  for await (const chunk of request.iterator({ destroyOnReturn: false }) as AsyncIterable<Buffer>) {
    length += chunk.length
    if (length > MAX_BYTES) {
      request.resume()
      throw new PayloadTooLargeException('CSV uploads are limited to 10 MB')
    }
    chunks.push(chunk)
  }

  return Buffer.concat(chunks, length)
}

function invalidCsv(row: number, message: string) {
  return new BadRequestException({ message: 'Invalid CSV file', errors: [{ row, field: 'csv', message }] })
}

export function readCsvRecords(buffer: Buffer) {
  let content: string
  try {
    content = new TextDecoder('utf-8', { fatal: true }).decode(buffer)
  } catch {
    throw invalidCsv(1, 'CSV must be valid UTF-8')
  }

  let records: string[][]
  try {
    records = parse(content, { relax_column_count: true, to: MAX_ROWS + 2 })
  } catch (error) {
    if (!(error instanceof CsvError)) throw error
    const row = typeof error.records === 'number' ? error.records + 1 : 1
    throw invalidCsv(row, 'Invalid CSV quoting or record syntax')
  }

  const [header, ...rows] = records
  if (rows.length > MAX_ROWS) throw new PayloadTooLargeException('CSV imports are limited to 10,000 data records')
  if (header?.length !== CSV_COLUMNS.length || CSV_COLUMNS.some((field, index) => field !== header[index])) {
    throw invalidCsv(1, 'The header must match the documented CSV template in order')
  }
  if (!rows.length) throw invalidCsv(2, 'Provide at least one data record')
  return rows
}

function quoteCsvCell(value: string) {
  const leadingContent = value.replace(/^[\s\p{Cf}]*/u, '')
  const needsTextPrefix = /^[=+@－＋＝＠-]/u.test(leadingContent) || /^[\t\r\n]/u.test(value)
  const safe = needsTextPrefix ? "'" + value : value
  return `"${safe.replaceAll('"', '""')}"`
}

export function serializeCsv(rows: Record<CsvColumn, string | null>[]) {
  const lines = rows.map((row) => CSV_COLUMNS.map((column) => quoteCsvCell(row[column] ?? '')).join(','))
  return CSV_COLUMNS.join(',') + '\r\n' + lines.map((line) => line + '\r\n').join('')
}
