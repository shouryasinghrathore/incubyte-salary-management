import { BadRequestException } from '@nestjs/common'
import { Prisma } from '../generated/prisma/client'

export const SALARY_CURRENCIES = ['INR', 'USD', 'GBP', 'EUR', 'SGD', 'AUD'] as const
export type SalaryCurrency = (typeof SALARY_CURRENCIES)[number]

export function parseSalaryAmount(value: string, field = 'amount') {
  const match = /^0*(\d{1,13})(\.\d{1,2})?$/.exec(value)
  if (match) {
    const amount = new Prisma.Decimal(match[1] + (match[2] ?? ''))
    if (amount.gt(0)) return amount
  }
  throw new BadRequestException(`${field} must be a positive decimal string with up to 13 integer and 2 fractional digits`)
}

export function parseEffectiveDate(value: string) {
  if (/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(`${value}T00:00:00.000Z`)
    if (!Number.isNaN(date.getTime()) && formatDate(date) === value) return date
  }
  throw new BadRequestException('effectiveFrom must be a valid calendar date in YYYY-MM-DD format')
}

export function formatDate(date: Date) {
  return date.toISOString().slice(0, 10)
}

export function utcToday() {
  return new Date(`${formatDate(new Date())}T00:00:00.000Z`)
}
