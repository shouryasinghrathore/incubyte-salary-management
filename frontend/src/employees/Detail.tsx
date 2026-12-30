import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined'
import {
  Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
  Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import { LoadError, Loading, Pagination, Panel, ScrollTable } from '../components/WorkspaceUi'
import { employeeKeys, errorMessage, json, utcDate } from './data'
import type { Employee, Page, Salary, Status } from './data'
import { EmployeeForm } from './EmployeeForm'
import { SalaryForm } from './SalaryForm'

const historySize = 10

function useUtcDate() {
  const [today, setToday] = useState(utcDate)
  useEffect(() => {
    const update = () => setToday(utcDate())
    const next = Date.parse(`${today}T00:00:00Z`) + 86_400_000
    const timer = window.setTimeout(update, Math.max(0, next - Date.now()))
    document.addEventListener('visibilitychange', update)
    window.addEventListener('pageshow', update)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener('pageshow', update)
    }
  }, [today])
  return today
}

function Compensation({ employee }: { employee: Employee }) {
  const { request } = useAuth()
  const [page, setPage] = useState(1)
  const [revising, setRevising] = useState(false)
  const [saved, setSaved] = useState(false)
  const today = useUtcDate()
  const { id } = employee
  const current = useQuery({
    queryKey: [...employeeKeys.salary(id), 'current', today],
    queryFn: async ({ signal }) => {
      try {
        return await request<Salary>(`/employees/${id}/salary/current`, { signal })
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null
        throw error
      }
    },
  })
  const history = useQuery({
    queryKey: [...employeeKeys.salary(id), 'history', page],
    queryFn: ({ signal }) => request<Page<Salary>>(`/employees/${id}/salary?page=${page}&pageSize=${historySize}`, { signal }),
  })

  function revisionStatus(record: Salary) {
    if (record.effectiveFrom > today) return 'Future'
    if (!current.isSuccess) return 'Effective'
    return record.id === current.data?.id ? 'Current' : 'Historical'
  }

  return <>
    <Panel>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'flex-start' }} spacing={2}>
        <Stack spacing={1}>
          <Typography component="h2" variant="h2">Current annual salary</Typography>
          {current.isPending && <Loading>Loading current salary…</Loading>}
          {current.isError && <LoadError message={errorMessage(current.error)} retry={() => void current.refetch()} />}
          {current.data && <>
            <Typography sx={{ fontSize: '1.7rem', fontWeight: 680, overflowWrap: 'anywhere' }}>
              {current.data.currencyCode} {current.data.amount}
            </Typography>
            <Typography variant="body2" color="text.secondary">Effective {current.data.effectiveFrom} UTC</Typography>
          </>}
          {current.data === null && <Typography color="text.secondary">No salary is currently effective.</Typography>}
          {employee.status === 'INACTIVE' && <Typography variant="body2" color="text.secondary">Reactivate this employee to add a salary revision.</Typography>}
        </Stack>
        {employee.status === 'ACTIVE' && <Button variant="contained" onClick={() => { setSaved(false); setRevising(true) }}>Add salary revision</Button>}
      </Stack>
    </Panel>
    {saved && <Alert severity="success" role="status">Salary revision saved.</Alert>}
    <Panel>
      <Stack spacing={2}>
        <Typography component="h2" variant="h2">Salary history</Typography>
        {history.isPending && <Loading>Loading salary history…</Loading>}
        {history.isError && <LoadError message={errorMessage(history.error)} retry={() => void history.refetch()} />}
        {history.data && (history.data.items.length ? <>
          <ScrollTable label="Salary history table">
            <Table size="small" sx={{ minWidth: 440 }}>
              <TableHead><TableRow>
                {['Effective date (UTC)', 'Annual salary', 'Revision status'].map((label) => <TableCell key={label}>{label}</TableCell>)}
              </TableRow></TableHead>
              <TableBody>{history.data.items.map((record) => {
                const status = revisionStatus(record)
                return <TableRow key={record.id}>
                  <TableCell component="th" scope="row">{record.effectiveFrom}</TableCell>
                  <TableCell>{record.currencyCode} {record.amount}</TableCell>
                  <TableCell><Chip size="small" variant="outlined" color={status === 'Current' ? 'primary' : 'default'} label={status} /></TableCell>
                </TableRow>
              })}</TableBody>
            </Table>
          </ScrollTable>
          <Pagination name="salary history" page={page} size={historySize} total={history.data.total} onPage={setPage} />
        </> : <Typography color="text.secondary">No salary revisions yet.</Typography>)}
      </Stack>
    </Panel>
    {revising && <SalaryForm id={id} onClose={() => setRevising(false)} onSaved={() => {
      setRevising(false)
      setPage(1)
      setSaved(true)
    }} />}
  </>
}

function Profile({ employee }: { employee: Employee }) {
  const { request } = useAuth()
  const client = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [notice, setNotice] = useState('')
  const verb = employee.status === 'ACTIVE' ? 'Deactivate' : 'Reactivate'
  const mutation = useMutation({
    mutationFn: (status: Status) => request<Employee>(`/employees/${employee.id}/status`, json('PATCH', { status })),
    onSuccess: (updated) => {
      client.setQueryData(employeeKeys.profile(updated.id), updated)
      void client.invalidateQueries({ queryKey: employeeKeys.directory })
      setConfirming(false)
      setNotice(updated.status === 'ACTIVE' ? 'Employee reactivated.' : 'Employee deactivated.')
    },
  })

  return <>
    <Panel>
      <Stack spacing={2}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={2}>
          <Box sx={{ minWidth: 0 }}>
            <Typography component="h1" variant="h1" sx={{ overflowWrap: 'anywhere' }}>{employee.firstName} {employee.lastName}</Typography>
            <Typography color="text.secondary" sx={{ mt: 1, overflowWrap: 'anywhere' }}>{employee.employeeCode} · {employee.email}</Typography>
          </Box>
          <Stack direction="row" alignItems="flex-start" flexWrap="wrap" gap={1}>
            <Button variant="outlined" onClick={() => setEditing(true)}>Edit profile</Button>
            <Button color={verb === 'Deactivate' ? 'error' : 'primary'} onClick={() => {
              mutation.reset()
              setConfirming(true)
            }}>{verb}</Button>
          </Stack>
        </Stack>
        <Stack direction="row" gap={1} flexWrap="wrap">
          <Chip label={employee.status === 'ACTIVE' ? 'Active' : 'Inactive'} color={employee.status === 'ACTIVE' ? 'primary' : 'default'} size="small" />
          <Chip label={employee.department.name} variant="outlined" size="small" />
          <Chip label={employee.country.name} variant="outlined" size="small" />
        </Stack>
      </Stack>
    </Panel>
    {notice && <Alert severity="success" role="status">{notice}</Alert>}
    <Compensation employee={employee} />
    {editing && <EmployeeForm employee={employee} onClose={() => setEditing(false)} onSaved={() => {
      setEditing(false)
      setNotice('Profile updated.')
    }} />}
    {confirming && <Dialog open onClose={() => { if (!mutation.isPending) setConfirming(false) }}
      aria-labelledby="employee-status-title" aria-describedby="employee-status-description">
      <DialogTitle id="employee-status-title">{verb} employee?</DialogTitle>
      <DialogContent>
        <DialogContentText id="employee-status-description">
          {verb === 'Deactivate'
            ? 'The employee will become inactive. Their salary history will be preserved.'
            : 'The employee will become active and can receive salary revisions again.'}
        </DialogContentText>
        {mutation.isError && <Alert severity="error" sx={{ mt: 2 }}>{errorMessage(mutation.error)}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button autoFocus disabled={mutation.isPending} onClick={() => setConfirming(false)}>Cancel</Button>
        <Button variant="contained" disabled={mutation.isPending} color={verb === 'Deactivate' ? 'error' : 'primary'}
          onClick={() => mutation.mutate(employee.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE')}>
          {mutation.isPending ? 'Saving…' : verb}
        </Button>
      </DialogActions>
    </Dialog>}
  </>
}

export function Detail() {
  const { id = '' } = useParams()
  const { request } = useAuth()
  const profile = useQuery({
    queryKey: employeeKeys.profile(id),
    queryFn: ({ signal }) => request<Employee>(`/employees/${encodeURIComponent(id)}`, { signal }),
  })
  return <Stack spacing={3}>
    <Box><Button component={Link} to="/employees" startIcon={<ArrowBackOutlined />}>Back to employees</Button></Box>
    {profile.isPending && <Loading>Loading profile…</Loading>}
    {profile.isError && <LoadError message={errorMessage(profile.error)} retry={() => void profile.refetch()} />}
    {profile.data && <Profile key={id} employee={profile.data} />}
  </Stack>
}
