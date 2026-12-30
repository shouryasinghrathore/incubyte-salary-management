import { Container, CssBaseline, Typography } from '@mui/material'

export function App() {
  return (
    <>
      <CssBaseline />
      <Container component="main" maxWidth="md" sx={{ py: 6 }}>
        <Typography component="h1" variant="h4">
          Salary Management
        </Typography>
      </Container>
    </>
  )
}
