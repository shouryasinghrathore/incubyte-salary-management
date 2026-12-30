import { Box, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { LoadError, Loading, Panel, ScrollTable } from '../components/WorkspaceUi'
import { exactDisplay, useReport } from './data'
import type { CurrencyMetrics, Summary } from './data'

export function CurrencyCells({ metrics }: { metrics: CurrencyMetrics }) {
  return <>
    <TableCell>{metrics.currencyCode}</TableCell>
    <TableCell align="right">{metrics.salariedCount.toLocaleString()}</TableCell>
    {(['total', 'average', 'min', 'max'] as const).map((key) => (
      <TableCell key={key} align="right" sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
        {exactDisplay(metrics[key])}
      </TableCell>
    ))}
  </>
}

export const currencyColumns = ['Currency', 'Salaried', 'Annual total', 'Annual average', 'Annual minimum', 'Annual maximum']

export function SummaryPanel({ params = '', currency }: { params?: string; currency?: string }) {
  const summary = useReport<Summary>('summary', params)
  return <Panel>
    <Stack spacing={2.5}>
      <Box>
        <Typography component="h2" variant="h2">Compensation summary</Typography>
        {summary.data && <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>
          Active employees as of {summary.data.asOf} UTC.
        </Typography>}
      </Box>
      {currency && <Typography variant="body2">Headcounts include only employees with a current salary in {currency}.</Typography>}
      {summary.isPending && <Loading>Loading compensation summary…</Loading>}
      {summary.isError && <LoadError message="Could not load the compensation summary." retry={() => void summary.refetch()} />}
      {summary.data && <>
        <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, m: 0, gap: 1.5 }}>
          {([
            ['Employees', summary.data.employeeCount], ['Salaried', summary.data.salariedCount],
            ['Unsalaried', summary.data.unsalariedCount],
          ] as const).map(([label, value]) => <Box key={label} sx={{
            bgcolor: 'background.default', border: 1, borderColor: 'divider', borderRadius: 1.25, p: 2,
          }}>
            <Typography component="dt" color="text.secondary" variant="body2">{label}</Typography>
            <Typography component="dd" sx={{ m: 0, fontSize: '1.75rem', fontWeight: 680 }}>{value.toLocaleString()}</Typography>
          </Box>)}
        </Box>
        {summary.data.byCurrency.length ? <ScrollTable label="Annual salary summary table">
          <Table size="small" aria-label="Annual salary by currency" sx={{ minWidth: 710 }}>
            <TableHead><TableRow>
              {currencyColumns.map((column) => <TableCell key={column} align={column === 'Currency' ? 'left' : 'right'}>{column}</TableCell>)}
            </TableRow></TableHead>
            <TableBody>{summary.data.byCurrency.map((metrics) => <TableRow key={metrics.currencyCode}>
              <CurrencyCells metrics={metrics} />
            </TableRow>)}</TableBody>
          </Table>
        </ScrollTable> : <Typography color="text.secondary">
          {summary.data.employeeCount ? 'No current salary amounts for this view.' : 'No active employees match these filters.'}
        </Typography>}
      </>}
    </Stack>
  </Panel>
}
