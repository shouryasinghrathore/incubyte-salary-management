import { Alert, Box, Button, CircularProgress, Paper, Stack, TextField, Typography } from '@mui/material'
import type { ReactNode } from 'react'

export function Panel({ children }: { children: ReactNode }) {
  return <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: '14px', minWidth: 0 }}>{children}</Paper>
}

export function Loading({ children }: { children: ReactNode }) {
  return <Stack role="status" direction="row" alignItems="center" spacing={1.5} sx={{ py: 2 }}>
    <CircularProgress size={18} aria-hidden="true" /><Typography>{children}</Typography>
  </Stack>
}

export function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return <Alert severity="error" action={<Button color="inherit" onClick={retry}>Retry</Button>}>{message}</Alert>
}

export function SelectField({ label, children, value, onChange, required }: {
  label: string; children: ReactNode; value?: string; onChange?: (value: string) => void
  required?: boolean
}) {
  return <TextField
    select label={label} required={required} size="small" value={value ?? ''}
    onChange={(event) => onChange?.(event.target.value)} slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
    fullWidth
  >{children}</TextField>
}

export function Pagination({ name, page, size, total, onPage }: {
  name: string; page: number; size: number; total: number; onPage: (page: number) => void
}) {
  return <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={1}>
    <Typography variant="body2" color="text.secondary">
      {total ? `${(page - 1) * size + 1}–${Math.min(page * size, total)} of ${total}` : '0 results'}
    </Typography>
    <Stack direction="row" spacing={1}>
      <Button aria-label={`Previous ${name} page`} onClick={() => onPage(page - 1)} disabled={page === 1}>Previous</Button>
      <Button aria-label={`Next ${name} page`} onClick={() => onPage(page + 1)} disabled={page * size >= total}>Next</Button>
    </Stack>
  </Stack>
}

export function ScrollTable({ label, children }: { label: string; children: ReactNode }) {
  return <Box role="region" aria-label={label} tabIndex={0} sx={{ overflowX: 'auto' }}>{children}</Box>
}
