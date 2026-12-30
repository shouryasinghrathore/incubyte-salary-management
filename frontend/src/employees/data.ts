import { useQuery } from '@tanstack/react-query'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/AuthProvider'

export interface Lookup { id: number; name: string }
export interface Country extends Lookup { code: string }
export type Status = 'ACTIVE' | 'INACTIVE'
export interface EmployeeInput {
  employeeCode: string
  firstName: string
  lastName: string
  email: string
  departmentId: number
  countryId: number
}
export interface Employee {
  id: string
  employeeCode: string
  firstName: string
  lastName: string
  email: string
  department: Lookup
  country: Country
  status: Status
}
export interface Page<T> { items: T[]; total: number; page: number; pageSize: number }
export const currencies = ['INR', 'USD', 'GBP', 'EUR', 'SGD', 'AUD'] as const
export interface SalaryInput { amount: string; currencyCode: typeof currencies[number]; effectiveFrom: string }
export interface Salary extends SalaryInput { id: string }

export const employeeKeys = {
  directory: ['employees', 'directory'] as const,
  profile: (id: string) => ['employees', 'profile', id] as const,
  salary: (id: string) => ['employees', 'salary', id] as const,
}

export function useLookups() {
  const { request } = useAuth()
  const departments = useQuery({ queryKey: ['departments'], queryFn: ({ signal }) => request<Lookup[]>('/departments', { signal }) })
  const countries = useQuery({ queryKey: ['countries'], queryFn: ({ signal }) => request<Country[]>('/countries', { signal }) })
  return { departments, countries }
}

export function json(method: 'POST' | 'PATCH', input: object): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }
}

export function cents(amount: string) {
  if (!/^0*\d{1,13}(\.\d{1,2})?$/.test(amount)) return null
  const [whole, fraction = ''] = amount.split('.')
  const value = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'))
  return value > 0n ? value : null
}

export function utcDate() {
  return new Date().toISOString().slice(0, 10)
}

export function validDate(value: string) {
  if (!/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function errorMessage(error: unknown, conflict = 'The change conflicts with the current record.') {
  if (error instanceof ApiError) {
    if (error.status === 400) return 'The API rejected the submitted values. Check the fields and try again.'
    if (error.status === 404) return 'The requested record could not be found.'
    if (error.status === 409) return conflict
  }
  return 'The request could not be completed. Try again.'
}
