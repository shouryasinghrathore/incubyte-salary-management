import AddOutlined from '@mui/icons-material/AddOutlined'
import {
  Alert, Box, Button, Chip, Link as MuiLink, Stack, Table, TableBody, TableCell,
  TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { LoadError, Loading, Pagination, Panel, ScrollTable, SelectField } from '../components/WorkspaceUi'
import { cents, currencies, employeeKeys, errorMessage, useLookups } from './data'
import type { Employee, Page } from './data'
import { EmployeeForm } from './EmployeeForm'

const size = 25
const emptyFilters = { departmentId: '', countryId: '', status: '', salaryCurrency: '', minSalary: '', maxSalary: '' }
const sorts = [
  ['employeeCode', 'Employee code'], ['firstName', 'First name'], ['lastName', 'Last name'],
  ['email', 'Email'], ['status', 'Status'], ['createdAt', 'Date added'],
]

export function Directory() {
  const { request } = useAuth()
  const navigate = useNavigate()
  const { departments, countries } = useLookups()
  const [formOpen, setFormOpen] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [sortBy, setSortBy] = useState('employeeCode')
  const [sortOrder, setSortOrder] = useState('asc')
  const [draft, setDraft] = useState(emptyFilters)
  const [filters, setFilters] = useState(emptyFilters)
  const [validation, setValidation] = useState('')

  useEffect(() => {
    const next = searchInput.trim()
    if (next === search) return
    const timer = window.setTimeout(() => {
      setSearch(next)
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput, search])

  const params = new URLSearchParams({ page: String(page), pageSize: String(size), sortBy, sortOrder })
  for (const [key, value] of Object.entries({ search, ...filters })) {
    if (value) params.set(key, value)
  }
  const query = useQuery({
    queryKey: [...employeeKeys.directory, params.toString()],
    queryFn: ({ signal }) => request<Page<Employee>>(`/employees?${params}`, { signal }),
  })
  function update(key: keyof typeof emptyFilters, value: string) {
    setDraft((previous) => ({ ...previous, [key]: value }))
  }

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const minSalary = draft.minSalary.trim()
    const maxSalary = draft.maxSalary.trim()
    const min = cents(minSalary)
    const max = cents(maxSalary)
    if ((minSalary || maxSalary) && !draft.salaryCurrency) {
      setValidation('Choose a currency to filter by salary amount.')
      return
    }
    if ((minSalary && min === null) || (maxSalary && max === null)) {
      setValidation('Enter positive salary amounts with up to 13 whole digits and two decimal places.')
      return
    }
    if (min !== null && max !== null && min > max) {
      setValidation('Minimum salary must be less than or equal to maximum salary.')
      return
    }
    setValidation('')
    setPage(1)
    setFilters({ ...draft, minSalary, maxSalary })
  }

  return <Stack spacing={3}>
    <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} justifyContent="space-between" spacing={2}>
      <Box>
        <Typography component="h1" variant="h1">Employees</Typography>
        <Typography color="text.secondary" sx={{ mt: 1 }}>Manage employee profiles and compensation records.</Typography>
      </Box>
      <Button variant="contained" startIcon={<AddOutlined />} onClick={() => setFormOpen(true)}>Add employee</Button>
    </Stack>
    <Panel>
      <Stack spacing={2.5}>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '2fr 1fr 1fr' } }}>
          <TextField label="Search employees" type="search" size="small" value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)} slotProps={{ htmlInput: { maxLength: 100 } }} />
          <SelectField label="Sort by" value={sortBy} onChange={(value) => { setSortBy(value); setPage(1) }}>
            {sorts.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </SelectField>
          <SelectField label="Sort order" value={sortOrder} onChange={(value) => { setSortOrder(value); setPage(1) }}>
            <option value="asc">Ascending</option><option value="desc">Descending</option>
          </SelectField>
        </Box>
        <Stack component="form" aria-label="Directory filters" onSubmit={apply} spacing={2}>
          {(departments.isPending || countries.isPending) && <Loading>Loading filter options…</Loading>}
          {(departments.isError || countries.isError) && <LoadError message="Could not load filter options."
            retry={() => { void departments.refetch(); void countries.refetch() }} />}
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' } }}>
            <SelectField label="Department" value={draft.departmentId} onChange={(value) => update('departmentId', value)}>
              <option value="">All departments</option>
              {departments.data?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </SelectField>
            <SelectField label="Country" value={draft.countryId} onChange={(value) => update('countryId', value)}>
              <option value="">All countries</option>
              {countries.data?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </SelectField>
            <SelectField label="Status" value={draft.status} onChange={(value) => update('status', value)}>
              <option value="">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
            </SelectField>
            <SelectField label="Salary currency" value={draft.salaryCurrency} onChange={(value) => update('salaryCurrency', value)}>
              <option value="">All currencies</option>
              {currencies.map((value) => <option key={value}>{value}</option>)}
            </SelectField>
            <TextField size="small" label="Minimum annual salary" value={draft.minSalary}
              onChange={(event) => update('minSalary', event.target.value)} slotProps={{ htmlInput: { inputMode: 'decimal' } }} />
            <TextField size="small" label="Maximum annual salary" value={draft.maxSalary}
              onChange={(event) => update('maxSalary', event.target.value)} slotProps={{ htmlInput: { inputMode: 'decimal' } }} />
          </Box>
          {validation && <Alert severity="error">{validation}</Alert>}
          <Stack direction="row" spacing={1}>
            <Button type="submit" variant="outlined">Apply filters</Button>
            <Button onClick={() => { setDraft(emptyFilters); setFilters(emptyFilters); setValidation(''); setPage(1) }}>Clear filters</Button>
          </Stack>
        </Stack>
      </Stack>
    </Panel>
    <Panel>
      <Stack spacing={2}>
        <Typography component="h2" variant="h2">Directory</Typography>
        {query.isPending && <Loading>Loading employees…</Loading>}
        {query.isError && <LoadError message={errorMessage(query.error)} retry={() => void query.refetch()} />}
        {query.data && (query.data.items.length ? <>
          <ScrollTable label="Employee directory table">
            <Table size="small" sx={{ minWidth: 680 }}>
              <TableHead><TableRow>
                {['Employee', 'Code', 'Department', 'Country', 'Status'].map((label) => <TableCell key={label}>{label}</TableCell>)}
              </TableRow></TableHead>
              <TableBody>{query.data.items.map((employee) => <TableRow key={employee.id} hover>
                <TableCell component="th" scope="row">
                  <MuiLink component={Link} to={`/employees/${employee.id}`} sx={{ fontWeight: 650 }}>{employee.firstName} {employee.lastName}</MuiLink>
                  <Typography variant="body2" color="text.secondary">{employee.email}</Typography>
                </TableCell>
                <TableCell>{employee.employeeCode}</TableCell><TableCell>{employee.department.name}</TableCell>
                <TableCell>{employee.country.name}</TableCell>
                <TableCell><Chip size="small" variant="outlined" label={employee.status === 'ACTIVE' ? 'Active' : 'Inactive'} /></TableCell>
              </TableRow>)}</TableBody>
            </Table>
          </ScrollTable>
          <Pagination name="employees" page={page} size={size} total={query.data.total} onPage={setPage} />
        </> : <Stack spacing={1} alignItems="flex-start">
          <Typography color="text.secondary">No employees match this view.</Typography>
          {page > 1 && <Button onClick={() => setPage(1)}>Return to first page</Button>}
        </Stack>)}
      </Stack>
    </Panel>
    {formOpen && <EmployeeForm onClose={() => setFormOpen(false)} onSaved={(employee) => void navigate(`/employees/${employee.id}`)} />}
  </Stack>
}
