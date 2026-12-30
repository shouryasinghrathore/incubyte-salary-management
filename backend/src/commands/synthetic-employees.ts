import { EmployeeStatus } from '../generated/prisma/enums'
import type { SalaryCurrency } from '../salary/salary-values'

type Market = {
  code: string
  name: string
  currency: SalaryCurrency
  min: bigint
  max: bigint
  firstNames: string[]
  lastNames: string[]
}

// Illustrative annual compensation bands in whole local currency units.
export const markets = [
  {
    code: 'IN', name: 'India', currency: 'INR', min: 450_000n, max: 3_500_000n,
    firstNames: ['Aarav', 'Ananya', 'Ishaan', 'Kavya', 'Meera', 'Rohan'],
    lastNames: ['Das', 'Iyer', 'Joshi', 'Mehta', 'Nair', 'Shah'],
  },
  {
    code: 'US', name: 'United States', currency: 'USD', min: 50_000n, max: 190_000n,
    firstNames: ['Avery', 'Claire', 'Ethan', 'Jordan', 'Luis', 'Maya'],
    lastNames: ['Baker', 'Carter', 'Garcia', 'Johnson', 'Reed', 'Wilson'],
  },
  {
    code: 'GB', name: 'United Kingdom', currency: 'GBP', min: 28_000n, max: 125_000n,
    firstNames: ['Amelia', 'Arthur', 'Freddie', 'Isla', 'Oliver', 'Sophie'],
    lastNames: ['Clarke', 'Davies', 'Hughes', 'Patel', 'Taylor', 'Wright'],
  },
  {
    code: 'DE', name: 'Germany', currency: 'EUR', min: 36_000n, max: 120_000n,
    firstNames: ['Emilia', 'Felix', 'Hannah', 'Jonas', 'Leon', 'Mia'],
    lastNames: ['Becker', 'Fischer', 'Hoffmann', 'Müller', 'Schmidt', 'Weber'],
  },
  {
    code: 'SG', name: 'Singapore', currency: 'SGD', min: 42_000n, max: 170_000n,
    firstNames: ['Aisha', 'Arjun', 'Cheryl', 'Jia Wei', 'Mei Lin', 'Wei Ming'],
    lastNames: ['Goh', 'Lim', 'Ng', 'Rahman', 'Tan', 'Wong'],
  },
  {
    code: 'AU', name: 'Australia', currency: 'AUD', min: 60_000n, max: 180_000n,
    firstNames: ['Charlotte', 'Grace', 'Jack', 'Lachlan', 'Matilda', 'Noah'],
    lastNames: ['Brown', 'Campbell', 'Kelly', 'Martin', 'Nguyen', 'Walker'],
  },
] satisfies Market[]

export const departments = ['Engineering', 'Finance', 'Operations', 'People', 'Sales', 'Support']

export function syntheticEmployee(ordinal: number) {
  const index = ordinal - 1
  const market = markets[index % markets.length]
  const marketIndex = Math.floor(index / markets.length)
  const employeeCode = `DEMO-${String(ordinal).padStart(5, '0')}`
  const edgeCase = ordinal % 100

  function revision(cents: bigint, year: number) {
    return {
      amount: `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`,
      currencyCode: market.currency,
      effectiveFrom: new Date(Date.UTC(year, 0, 1 + ((ordinal * 37) % 365))),
    }
  }

  const salaries = []
  if (edgeCase !== 0) {
    const minimum = market.min * 100n
    // Leave room for the two scheduled raises while staying within the country band.
    const maximumBase = market.max * 100n * 10_000n / 10_712n
    const position = BigInt((ordinal * 7919) % 10_001)
    const initial = minimum + (maximumBase - minimum) * position / 10_000n
    if (edgeCase <= 2) {
      salaries.push(revision(initial, 2028))
    } else {
      const current = initial * 103n / 100n
      salaries.push(revision(initial, 2024), revision(current, 2026))
      const scheduledSlot = 3 + Math.floor(index / 100) % 10
      if (ordinal % 20 === scheduledSlot) salaries.push(revision(current * 104n / 100n, 2028))
    }
  }

  return {
    countryCode: market.code,
    department: departments[marketIndex % departments.length],
    employee: {
      // The custom UUID namespace identifies the fixture even after directory edits.
      id: `b08d7500-3e7e-8000-8000-${String(ordinal).padStart(12, '0')}`,
      employeeCode,
      email: `${employeeCode.toLowerCase()}@employees.example.test`,
      firstName: market.firstNames[Math.floor(marketIndex / departments.length) % market.firstNames.length],
      lastName: market.lastNames[(marketIndex + Math.floor(marketIndex / 7)) % market.lastNames.length],
      status: ordinal % 20 === Math.floor(index / 20) % 20 ? EmployeeStatus.INACTIVE : EmployeeStatus.ACTIVE,
    },
    salaries,
  }
}
