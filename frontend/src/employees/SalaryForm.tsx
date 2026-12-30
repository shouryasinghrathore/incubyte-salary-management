import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { SelectField } from '../components/WorkspaceUi'
import { cents, currencies, employeeKeys, errorMessage, json, utcDate, validDate } from './data'
import type { Salary, SalaryInput } from './data'

export function SalaryForm({ id, onClose, onSaved }: { id: string; onClose: () => void; onSaved: () => void }) {
  const { request } = useAuth()
  const client = useQueryClient()
  const [currency, setCurrency] = useState('')
  const [validation, setValidation] = useState('')
  const mutation = useMutation({
    mutationFn: (input: SalaryInput) => request<Salary>(`/employees/${id}/salary`, json('POST', input)),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: employeeKeys.salary(id) })
      void client.invalidateQueries({ queryKey: employeeKeys.directory })
      onSaved()
    },
    onError: () => { void client.invalidateQueries({ queryKey: employeeKeys.profile(id) }) },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (mutation.isPending) return
    const form = new FormData(event.currentTarget)
    const amount = String(form.get('amount')).trim()
    const effectiveFrom = String(form.get('effectiveFrom'))
    const currencyCode = currencies.find((value) => value === currency)
    if (!currencyCode || cents(amount) === null || !validDate(effectiveFrom)) {
      setValidation('Choose a currency and valid date, and enter a positive amount with up to 13 whole digits and two decimal places.')
      return
    }
    setValidation('')
    mutation.mutate({ amount, currencyCode, effectiveFrom })
  }

  return <Dialog open onClose={() => { if (!mutation.isPending) onClose() }} fullWidth maxWidth="xs" aria-labelledby="salary-form-title">
    <DialogTitle id="salary-form-title">Add salary revision</DialogTitle>
    <Stack component="form" onSubmit={submit}>
      <DialogContent>
        <Stack spacing={2}>
          <TextField autoFocus required name="amount" label="Annual amount" helperText="Enter up to two decimal places."
            slotProps={{ htmlInput: { inputMode: 'decimal' } }} />
          <SelectField label="Currency" required value={currency} onChange={setCurrency}>
            <option value="">Select currency</option>
            {currencies.map((value) => <option key={value}>{value}</option>)}
          </SelectField>
          <TextField label="Effective date" name="effectiveFrom" type="date" required defaultValue={utcDate()}
            helperText="Revisions take effect at midnight UTC." slotProps={{ inputLabel: { shrink: true } }} />
          {validation && <Alert severity="error">{validation}</Alert>}
          {mutation.isError && <Alert severity="error">{errorMessage(mutation.error,
            'The employee is inactive or a revision already exists for this effective date.')}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={mutation.isPending}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={mutation.isPending}>{mutation.isPending ? 'Saving…' : 'Save revision'}</Button>
      </DialogActions>
    </Stack>
  </Dialog>
}
