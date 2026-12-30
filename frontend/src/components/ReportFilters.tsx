import { Box } from '@mui/material'
import { currencies } from '../employees/data'
import type { Country, Lookup } from '../employees/data'
import { SelectField } from './WorkspaceUi'

export const emptyScope = { departmentId: '', countryId: '', currencyCode: '' }
export type ReportScope = typeof emptyScope

export function filterParams(values: Record<string, string>) {
  return new URLSearchParams(Object.entries(values).filter(([, value]) => value !== '')).toString()
}

export function ReportFilters({ scope, onChange, departments, countries, status, onStatus }: {
  scope: ReportScope
  onChange: (scope: ReportScope) => void
  departments?: Lookup[]
  countries?: Country[]
  status?: string
  onStatus?: (status: string) => void
}) {
  return <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(auto-fit, minmax(145px, 1fr))' } }}>
    <SelectField label="Department" value={scope.departmentId} onChange={(departmentId) => onChange({ ...scope, departmentId })}>
      <option value="">All departments</option>
      {departments?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
    </SelectField>
    <SelectField label="Country" value={scope.countryId} onChange={(countryId) => onChange({ ...scope, countryId })}>
      <option value="">All countries</option>
      {countries?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
    </SelectField>
    {onStatus && <SelectField label="Status" value={status} onChange={onStatus}>
      <option value="">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
    </SelectField>}
    <SelectField label="Currency" value={scope.currencyCode} onChange={(currencyCode) => onChange({ ...scope, currencyCode })}>
      <option value="">All currencies</option>
      {currencies.map((currency) => <option key={currency}>{currency}</option>)}
    </SelectField>
  </Box>
}
