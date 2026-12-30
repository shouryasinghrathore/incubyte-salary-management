import DownloadOutlined from '@mui/icons-material/DownloadOutlined'
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
  Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/AuthProvider'
import { emptyScope, filterParams, ReportFilters } from '../components/ReportFilters'
import { LoadError, Loading, Pagination, Panel, ScrollTable } from '../components/WorkspaceUi'
import { employeeKeys, errorMessage, useLookups } from '../employees/data'
import { analyticsKey } from '../reports/data'

const header = 'employeeCode,firstName,lastName,email,department,countryCode,amount,currencyCode,effectiveFrom\r\n'
const csvType = 'text/csv; charset=utf-8'
const maxBytes = 10_000_000

interface RowError { row: number; field: string; message: string }
interface Preview { rowCount: number; validRowCount: number; errors: RowError[] }

function csvBody(file: File): RequestInit {
  return { method: 'POST', headers: { 'Content-Type': csvType }, body: file }
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function rowError(value: unknown): value is RowError {
  return typeof value === 'object' && value !== null &&
    'row' in value && typeof value.row === 'number' && 'field' in value && typeof value.field === 'string' &&
    'message' in value && typeof value.message === 'string'
}

function csvErrors(error: unknown) {
  if (!(error instanceof ApiError) || typeof error.body !== 'object' || error.body === null ||
    !('errors' in error.body) || !Array.isArray(error.body.errors)) return []
  return error.body.errors.filter(rowError)
}

function csvFailure(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 413) return 'The CSV exceeds the limit of 10 MB or 10,000 data rows.'
    if (error.status === 415) return 'Choose an uncompressed UTF-8 CSV file.'
    if (csvErrors(error).length) return 'The API rejected this CSV. Review the row errors below.'
  }
  return errorMessage(error, 'The import could not be committed. Preview the file and try again.')
}

function ValidationErrors({ errors }: { errors: RowError[] }) {
  const size = 20
  const [page, setPage] = useState(1)
  return <Stack spacing={1.5}>
    <Typography component="h3" variant="subtitle1">Row validation errors</Typography>
    <ScrollTable label="CSV validation errors">
      <Table size="small" aria-label="Row validation errors" sx={{ minWidth: 430 }}>
        <TableHead><TableRow>
          {['CSV row', 'Field', 'Error'].map((label) => <TableCell key={label}>{label}</TableCell>)}
        </TableRow></TableHead>
        <TableBody>{errors.slice((page - 1) * size, page * size).map(({ row, field, message }, index) => (
          <TableRow key={index}><TableCell>{row}</TableCell><TableCell>{field}</TableCell><TableCell>{message}</TableCell></TableRow>
        ))}</TableBody>
      </Table>
    </ScrollTable>
    {errors.length > size && <Pagination name="validation errors" page={page} size={size} total={errors.length} onPage={setPage} />}
  </Stack>
}

function CsvImport() {
  const { request } = useAuth()
  const client = useQueryClient()
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [inputVersion, setInputVersion] = useState(0)
  const preview = useMutation({
    mutationFn: (selected: File) => request<Preview>('/csv/import/preview', csvBody(selected)),
    gcTime: 0,
  })
  const commit = useMutation({
    mutationFn: (selected: File) => request<{ importedCount: number }>('/csv/import/commit', csvBody(selected)),
    gcTime: 0,
    onSuccess: () => {
      setFile(null)
      setInputVersion((value) => value + 1)
      void client.invalidateQueries({ queryKey: employeeKeys.directory })
      void client.invalidateQueries({ queryKey: analyticsKey })
    },
    onSettled: () => {
      preview.reset()
      setConfirming(false)
    },
  })
  const busy = preview.isPending || commit.isPending
  const report = preview.data
  const canCommit = file && report && report.rowCount > 0 &&
    report.rowCount === report.validRowCount && report.errors.length === 0 && !busy
  const error = commit.error ?? preview.error
  const errors = error ? csvErrors(error) : report?.errors ?? []

  function choose(selected: File | null) {
    preview.reset()
    commit.reset()
    const message = selected && (selected.size === 0 ? 'Choose a nonempty CSV file.'
      : selected.size > maxBytes ? 'Choose a CSV file of 10 MB or less.' : '')
    setFileError(message || '')
    setFile(message ? null : selected)
  }

  return <Panel>
    <Stack spacing={2.5}>
      <Box>
        <Typography component="h2" variant="h2">Import employees and initial salaries</Typography>
        <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>
          Use the template to add up to 10,000 employees in a UTF-8 CSV of 10 MB or less.
        </Typography>
      </Box>
      <Box><Button variant="outlined" startIcon={<DownloadOutlined />}
        onClick={() => download(new Blob([header], { type: csvType }), 'compensation-template.csv')}>
        Download template
      </Button></Box>
      <TextField key={inputVersion} label="CSV file" type="file" disabled={busy || confirming}
        slotProps={{ inputLabel: { shrink: true }, htmlInput: { accept: '.csv,text/csv' } }}
        onChange={(event) => choose((event.target as HTMLInputElement).files?.[0] ?? null)} />
      {fileError && <Alert severity="error">{fileError}</Alert>}
      {error && <Alert severity="error">{csvFailure(error)}</Alert>}
      {commit.data && <Alert severity="success" role="status">
        Imported {commit.data.importedCount} {commit.data.importedCount === 1 ? 'employee' : 'employees'}.
      </Alert>}
      {preview.isPending && <Loading>Validating CSV…</Loading>}
      {report && <Alert severity={report.errors.length ? 'warning' : 'success'} role="status">
        Read-only preview. {report.validRowCount} of {report.rowCount} data rows passed validation.
      </Alert>}
      {errors.length > 0 && <ValidationErrors key={error ? 'api-error' : 'preview'} errors={errors} />}
      <Stack direction="row" gap={1.5} flexWrap="wrap">
        <Button variant="outlined" disabled={!file || busy || confirming} onClick={() => {
          if (!file || busy) return
          commit.reset()
          preview.mutate(file)
        }}>Preview file</Button>
        {canCommit && <Button variant="contained" onClick={() => setConfirming(true)}>Review import</Button>}
      </Stack>
    </Stack>
    {confirming && <Dialog open onClose={() => { if (!commit.isPending) setConfirming(false) }}
      aria-labelledby="confirm-import-title" aria-describedby="confirm-import-description">
      <DialogTitle id="confirm-import-title">Import {report?.rowCount} {report?.rowCount === 1 ? 'employee' : 'employees'}?</DialogTitle>
      <DialogContent>
        <DialogContentText id="confirm-import-description">
          This creates employees and their initial salaries. The API validates the file again before saving all rows together.
        </DialogContentText>
        {commit.isPending && <Loading>Importing CSV…</Loading>}
      </DialogContent>
      <DialogActions>
        <Button autoFocus onClick={() => setConfirming(false)} disabled={commit.isPending}>Cancel</Button>
        <Button variant="contained" disabled={!file || commit.isPending} onClick={() => {
          if (file && !commit.isPending) commit.mutate(file)
        }}>Confirm import</Button>
      </DialogActions>
    </Dialog>}
  </Panel>
}

function CsvExport() {
  const { request } = useAuth()
  const { departments, countries } = useLookups()
  const [scope, setScope] = useState(emptyScope)
  const [status, setStatus] = useState('')
  const exportCsv = useMutation({
    mutationFn: async (params: string) => {
      const blob = await request(`/csv/export${params ? `?${params}` : ''}`,
        { headers: { Accept: 'text/csv' } }, (response) => response.blob())
      download(blob, 'compensation.csv')
    },
  })
  return <Panel>
    <Stack component="form" aria-label="CSV export filters" spacing={2} onSubmit={(event) => {
      event.preventDefault()
      if (!exportCsv.isPending) exportCsv.mutate(filterParams({ ...scope, status }))
    }}>
      <Box>
        <Typography component="h2" variant="h2">Export compensation</Typography>
        <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>
          Download matching employee records and their current salaries. A currency filter excludes employees without a current salary in that currency.
        </Typography>
      </Box>
      {(departments.isPending || countries.isPending) && <Loading>Loading export filters…</Loading>}
      {(departments.isError || countries.isError) && <LoadError message="Could not load export filters."
        retry={() => { void departments.refetch(); void countries.refetch() }} />}
      <ReportFilters scope={scope} onChange={setScope} departments={departments.data} countries={countries.data} status={status} onStatus={setStatus} />
      {exportCsv.isPending && <Loading>Preparing export…</Loading>}
      {exportCsv.isError && <Alert severity="error">{csvFailure(exportCsv.error)}</Alert>}
      {exportCsv.isSuccess && <Alert severity="success" role="status">CSV download started.</Alert>}
      <Box><Button type="submit" variant="contained" startIcon={<DownloadOutlined />} disabled={exportCsv.isPending}>
        Download export
      </Button></Box>
    </Stack>
  </Panel>
}

export function CsvPage() {
  return <Stack spacing={3}>
    <Box>
      <Typography component="h1" variant="h1">CSV workflows</Typography>
      <Typography color="text.secondary" sx={{ mt: 1 }}>Import new records or download a filtered compensation file.</Typography>
    </Box>
    <CsvImport />
    <CsvExport />
  </Stack>
}
