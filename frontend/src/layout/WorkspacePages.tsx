import ArrowForward from '@mui/icons-material/ArrowForward'
import ArrowBack from '@mui/icons-material/ArrowBack'
import { Box, Button, CardActionArea, Paper, Stack, Typography } from '@mui/material'
import { Link } from 'react-router-dom'
import { workflows } from './workspace'

export function OverviewPage() {
  return (
    <Stack spacing={{ xs: 3, md: 4 }}>
      <Paper variant="outlined" sx={{
        p: { xs: 3, sm: 4, lg: 5 }, borderRadius: '18px', position: 'relative', overflow: 'hidden',
      }}>
        <Box aria-hidden="true" sx={{ position: 'absolute', inset: '0 0 auto', height: 3, bgcolor: 'primary.main' }} />
        <Typography variant="h1" component="h1">Compensation workspace</Typography>
        <Typography color="text.secondary" sx={{ mt: 1.25 }}>
          Your HR hub for employee records, compensation reporting, and file workflows.
        </Typography>
      </Paper>

      <section aria-labelledby="workflow-title">
        <Typography id="workflow-title" variant="h2" component="h2" sx={{ mb: 2 }}>
          Workflows
        </Typography>
        <Box sx={{
          display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' },
          gap: 2,
        }}>
          {workflows.map(({ path, label, description, icon: Icon }) => (
            <Paper key={path} variant="outlined" sx={{ borderRadius: '14px', '&:hover': { borderColor: '#A5B4FC' } }}>
              <CardActionArea component={Link} to={path} sx={{ p: 2.75, height: '100%', borderRadius: 'inherit' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2.25 }}>
                  <Box sx={{ bgcolor: 'primary.light', color: 'primary.main', p: 1.15, borderRadius: 1, display: 'flex' }}>
                    <Icon fontSize="small" aria-hidden="true" />
                  </Box>
                  <ArrowForward fontSize="small" aria-hidden="true" sx={{ color: 'text.secondary' }} />
                </Stack>
                <Typography component="h3" sx={{ fontWeight: 650, mb: 0.5 }}>{label}</Typography>
                <Typography variant="body2" color="text.secondary">{description}</Typography>
              </CardActionArea>
            </Paper>
          ))}
        </Box>
      </section>
    </Stack>
  )
}

export function WorkflowPage({ workflow }: { workflow: typeof workflows[number] }) {
  const { label, icon: Icon, description } = workflow
  return (
    <Stack spacing={3}>
      <Typography component="h1" variant="h1">{label}</Typography>
      <Paper variant="outlined" sx={{ borderRadius: '16px', px: 3, py: { xs: 5, sm: 8 }, textAlign: 'center' }}>
        <Stack alignItems="center" spacing={1.5}>
          <Box sx={{ bgcolor: 'primary.light', color: 'primary.main', p: 1.5, borderRadius: '14px', display: 'flex' }}>
            <Icon aria-hidden="true" />
          </Box>
          <Typography component="h2" variant="h2">Workflow coming soon</Typography>
          <Typography color="text.secondary" sx={{ maxWidth: 420 }}>{description}</Typography>
          <Button component={Link} to="/" startIcon={<ArrowBack />} sx={{ mt: 1 }}>
            Back to overview
          </Button>
        </Stack>
      </Paper>
    </Stack>
  )
}

export function NotFoundPage() {
  return (
    <Stack spacing={2} alignItems="flex-start">
      <Typography component="h1" variant="h1">Page unavailable</Typography>
      <Typography color="text.secondary">This address doesn’t match a workspace page.</Typography>
      <Button component={Link} to="/" variant="outlined" startIcon={<ArrowBack />}>Back to overview</Button>
    </Stack>
  )
}
