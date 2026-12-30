import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { employeeKeys, errorMessage, json, useLookups } from './data'
import type { Employee, EmployeeInput } from './data'
import { LoadError, Loading, SelectField } from '../components/WorkspaceUi'

const fields = [
  ['employeeCode', 'Employee code', 64], ['firstName', 'First name', 100],
  ['lastName', 'Last name', 100], ['email', 'Work email', 254],
] as const

export function EmployeeForm({ employee, onClose, onSaved }: {
  employee?: Employee; onClose: () => void; onSaved: (employee: Employee) => void
}) {
  const { request } = useAuth()
  const client = useQueryClient()
  const { departments, countries } = useLookups()
  // Use the values the editor opened with even if the profile refetches while the dialog is open.
  const [initial] = useState(() => employee && {
    employeeCode: employee.employeeCode, firstName: employee.firstName, lastName: employee.lastName, email: employee.email,
    departmentId: employee.department.id, countryId: employee.country.id,
  } satisfies EmployeeInput)
  const [department, setDepartment] = useState(String(initial?.departmentId ?? ''))
  const [country, setCountry] = useState(String(initial?.countryId ?? ''))
  const [validation, setValidation] = useState('')
  const mutation = useMutation({
    mutationFn: (input: Partial<EmployeeInput>) => employee
      ? request<Employee>(`/employees/${employee.id}`, json('PATCH', input))
      : request<Employee>('/employees', json('POST', input)),
    onSuccess: (saved) => {
      client.setQueryData(employeeKeys.profile(saved.id), saved)
      void client.invalidateQueries({ queryKey: employeeKeys.directory })
      onSaved(saved)
    },
  })
  const unavailable = !departments.data?.length || !countries.data?.length

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (mutation.isPending || unavailable) return
    const data = new FormData(event.currentTarget)
    const employeeCode = String(data.get('employeeCode')).trim()
    const firstName = String(data.get('firstName')).trim()
    const lastName = String(data.get('lastName')).trim()
    const email = String(data.get('email')).trim().toLowerCase()
    if (![employeeCode, firstName, lastName].every((value) => /^\P{Cc}+$/u.test(value))) {
      setValidation('Enter an employee code and both names without control characters.')
      return
    }
    setValidation('')
    const input: EmployeeInput = {
      employeeCode, firstName, lastName, email, departmentId: Number(department), countryId: Number(country),
    }
    const changes = initial ? Object.fromEntries(
      (Object.keys(input) as (keyof EmployeeInput)[]).filter((key) => input[key] !== initial[key])
        .map((key) => [key, input[key]]),
    ) : input
    if (Object.keys(changes).length === 0) {
      onClose()
      return
    }
    mutation.mutate(changes)
  }

  return <Dialog open onClose={() => { if (!mutation.isPending) onClose() }} fullWidth maxWidth="sm" aria-labelledby="employee-form-title">
    <DialogTitle id="employee-form-title">{employee ? 'Edit profile' : 'Add employee'}</DialogTitle>
    <Stack component="form" onSubmit={submit}>
      <DialogContent>
        <Stack spacing={2}>
          {(departments.isPending || countries.isPending) && <Loading>Loading departments and countries…</Loading>}
          {(departments.isError || countries.isError) && <LoadError
            message="Could not load departments and countries." retry={() => { void departments.refetch(); void countries.refetch() }}
          />}
          {departments.isSuccess && countries.isSuccess && unavailable && <Alert severity="info">At least one department and country must exist before saving an employee.</Alert>}
          {fields.map(([name, label, maxLength]) => <TextField
            key={name} name={name} label={label} autoFocus={name === 'employeeCode'} required fullWidth
            defaultValue={initial?.[name]} type={name === 'email' ? 'email' : 'text'} slotProps={{ htmlInput: { maxLength } }}
          />)}
          <SelectField label="Department" required value={department} onChange={setDepartment}>
            <option value="">Select a department</option>
            {departments.data?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </SelectField>
          <SelectField label="Country" required value={country} onChange={setCountry}>
            <option value="">Select a country</option>
            {countries.data?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </SelectField>
          {validation && <Alert severity="error">{validation}</Alert>}
          {mutation.isError && <Alert severity="error">{errorMessage(mutation.error, 'This employee code or email is already in use.')}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={mutation.isPending}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={mutation.isPending || unavailable}>
          {mutation.isPending ? 'Saving…' : 'Save employee'}
        </Button>
      </DialogActions>
    </Stack>
  </Dialog>
}
