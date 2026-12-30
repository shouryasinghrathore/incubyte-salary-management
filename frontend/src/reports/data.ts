import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../auth/AuthProvider'

export const analyticsKey = ['analytics'] as const

export interface CurrencyMetrics {
  currencyCode: string
  salariedCount: number
  total: string
  average: string
  min: string
  max: string
}

export interface Population {
  employeeCount: number
  salariedCount: number
  unsalariedCount: number
  byCurrency: CurrencyMetrics[]
}

export interface Summary extends Population { asOf: string }
export interface Group extends Population { id: number; name: string }
export interface Breakdown { asOf: string; items: Group[] }

export function useReport<T extends Summary | Breakdown>(endpoint: 'summary' | 'by-department' | 'by-country', params = '') {
  const { request } = useAuth()
  return useQuery({
    queryKey: [...analyticsKey, endpoint, params],
    queryFn: ({ signal }) => request<T>(`/analytics/${endpoint}${params ? `?${params}` : ''}`, { signal }),
  })
}

export function exactDisplay(value: string) {
  const [whole, fraction] = value.split('.')
  return `${BigInt(whole).toLocaleString('en-US')}.${fraction}`
}
