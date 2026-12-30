import { Box, Button, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material'
import { useTheme } from '@mui/material/styles'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useState } from 'react'
import { emptyScope, filterParams, ReportFilters } from '../components/ReportFilters'
import { LoadError, Loading, Panel, ScrollTable, SelectField } from '../components/WorkspaceUi'
import { useLookups } from '../employees/data'
import { currencyColumns, CurrencyCells, SummaryPanel } from './SummaryPanel'
import { exactDisplay, useReport } from './data'
import type { Breakdown } from './data'

function Comparison({ dimension, params, currency }: { dimension: 'department' | 'country'; params: string; currency: string }) {
  const report = useReport<Breakdown>(`by-${dimension}`, params)
  const theme = useTheme()
  const title = dimension === 'country' ? 'Country comparison' : 'Department comparison'
  const items = report.data?.items ?? []
  const [preferred, setPreferred] = useState('')
  const choices = [...new Set(items.flatMap((group) => group.byCurrency.map((metric) => metric.currencyCode)))].sort()
  const unit = currency || (choices.includes(preferred) ? preferred : choices[0])
  const ranked = items.flatMap((group) => {
    const metric = group.byCurrency.find((entry) => entry.currencyCode === unit)
    return metric ? [{ name: group.name, average: metric.average, axisValue: Number(metric.average) }] : []
  }).sort((left, right) => {
    const cents = (average: string) => BigInt(average.replace('.', ''))
    const difference = cents(right.average) - cents(left.average)
    return difference > 0n ? 1 : difference < 0n ? -1 : 0
  })
  const top = ranked.slice(0, 10)

  return <Panel>
    <Stack spacing={2}>
      <Typography component="h2" variant="h2">{title}</Typography>
      {report.isPending && <Loading>Loading {dimension} comparison…</Loading>}
      {report.isError && <LoadError message={`Could not load the ${dimension} comparison.`} retry={() => void report.refetch()} />}
      {report.data && (items.length ? <>
        <Typography variant="body2" color="text.secondary">
          Active employees as of {report.data.asOf} UTC.
        </Typography>
        {!currency && choices.length > 1 && <Box sx={{ maxWidth: 220 }}>
          <SelectField label={`Chart currency for ${dimension}`} value={unit} onChange={setPreferred}>
            {choices.map((code) => <option key={code}>{code}</option>)}
          </SelectField>
        </Box>}
        {top.length ? <>
          <Typography component="h3" variant="subtitle2">
            Average annual salary ({unit})
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Includes employees with a current salary in {unit}.{ranked.length > 10 && ' Chart shows the 10 highest averages.'}
          </Typography>
          <Box sx={{ height: Math.max(210, top.length * 39 + 40), minWidth: 0 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top} layout="vertical" margin={{ right: 24 }}
                title={`${title}: average annual salary in ${unit}`} accessibilityLayer>
                <CartesianGrid horizontal={false} stroke={theme.palette.divider} />
                <XAxis type="number" tickFormatter={(value: number) =>
                  new Intl.NumberFormat('en', { notation: 'compact' }).format(value)}
                  tick={{ fill: theme.palette.text.secondary, fontSize: 12 }} />
                <YAxis type="category" dataKey="name" width={106} tickLine={false} axisLine={false}
                  tickFormatter={(name: string) => name.length > 15 ? `${name.slice(0, 14)}…` : name}
                  tick={{ fill: theme.palette.text.secondary, fontSize: 12 }} />
                <Tooltip content={({ active, payload }) => {
                  const point = payload?.[0]?.payload as typeof top[number] | undefined
                  return active && point ? <Box sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', p: 1 }}>
                    <Typography variant="body2">{point.name}</Typography>
                    <Typography variant="body2">{unit} {exactDisplay(point.average)}</Typography>
                  </Box> : null
                }} />
                <Bar dataKey="axisValue" name={`Average annual salary (${unit})`} fill={theme.palette.primary.main} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </Box>
        </> : <Typography color="text.secondary">No current salaries to compare.</Typography>}
        <Box component="details">
          <Typography component="summary" variant="body2" sx={{ cursor: 'pointer', fontWeight: 650 }}>
            View headcounts and annual salary figures
          </Typography>
          <Box sx={{ mt: 1.5 }}>
            <ScrollTable label={`${title} table region`}>
              <Table size="small" aria-label={`${title} data`} sx={{ minWidth: 910 }}>
                <TableHead><TableRow>
                  <TableCell>Group</TableCell><TableCell align="right">Employees</TableCell>
                  <TableCell align="right">Unsalaried</TableCell>
                  {currencyColumns.map((column) => <TableCell align={column === 'Currency' ? 'left' : 'right'} key={column}>
                    {column === 'Salaried' ? 'Salaried in currency' : column}
                  </TableCell>)}
                </TableRow></TableHead>
                <TableBody>{items.flatMap((group) => {
                  const headcounts = <>
                    <TableCell component="th" scope="row">{group.name}</TableCell>
                    <TableCell align="right">{group.employeeCount.toLocaleString()}</TableCell>
                    <TableCell align="right">{group.unsalariedCount.toLocaleString()}</TableCell>
                  </>
                  return group.byCurrency.length
                    ? group.byCurrency.map((metric) => <TableRow key={`${group.id}-${metric.currencyCode}`}>
                      {headcounts}<CurrencyCells metrics={metric} />
                    </TableRow>)
                    : <TableRow key={group.id}>{headcounts}<TableCell colSpan={6}>No current salaries</TableCell></TableRow>
                })}</TableBody>
              </Table>
            </ScrollTable>
          </Box>
        </Box>
      </> : <Typography color="text.secondary">No matching {dimension === 'country' ? 'countries' : 'departments'}.</Typography>)}
    </Stack>
  </Panel>
}

export default function Analytics() {
  const [scope, setScope] = useState(emptyScope)
  const [applied, setApplied] = useState(emptyScope)
  const { departments, countries } = useLookups()
  const params = filterParams(applied)

  return <Stack spacing={3}>
    <Box>
      <Typography component="h1" variant="h1">Analytics</Typography>
      <Typography color="text.secondary" sx={{ mt: 1 }}>Compare active workforce headcounts and annual compensation by currency.</Typography>
    </Box>
    <Panel>
      <Stack component="form" aria-label="Analytics filters" spacing={2} onSubmit={(event) => {
        event.preventDefault()
        setApplied(scope)
      }}>
        {(departments.isPending || countries.isPending) && <Loading>Loading filter options…</Loading>}
        {(departments.isError || countries.isError) && <LoadError message="Could not load filter options."
          retry={() => { void departments.refetch(); void countries.refetch() }} />}
        <ReportFilters scope={scope} onChange={setScope} departments={departments.data} countries={countries.data} />
        <Stack direction="row" spacing={1}>
          <Button type="submit" variant="outlined">Apply filters</Button>
          <Button onClick={() => { setScope(emptyScope); setApplied(emptyScope) }}>Clear filters</Button>
        </Stack>
      </Stack>
    </Panel>
    <SummaryPanel params={params} currency={applied.currencyCode} />
    <Comparison dimension="department" params={params} currency={applied.currencyCode} />
    <Comparison dimension="country" params={params} currency={applied.currencyCode} />
  </Stack>
}
