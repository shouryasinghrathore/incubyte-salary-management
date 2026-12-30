import { CssBaseline, ThemeProvider } from '@mui/material'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense, useState } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthProvider'
import { LoginPage } from './auth/LoginPage'
import { Detail } from './employees/Detail'
import { Directory } from './employees/Directory'
import { WorkspaceLayout } from './layout/WorkspaceLayout'
import { NotFoundPage, OverviewPage } from './layout/WorkspacePages'
import { Loading } from './components/WorkspaceUi'
import { CsvPage } from './csv/CsvPage'
import { theme } from './theme'

const Analytics = lazy(() => import('./reports/Analytics'))

function RequireSession() {
  const { session } = useAuth()
  const { pathname, search, hash } = useLocation()
  return session ? <Outlet /> : <Navigate to="/login" replace state={{ from: pathname + search + hash }} />
}

export function App({ queryClient }: { queryClient?: QueryClient }) {
  const [client] = useState(() => queryClient ?? new QueryClient())

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <QueryClientProvider client={client}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<RequireSession />}>
              <Route element={<WorkspaceLayout />}>
                <Route index element={<OverviewPage />} />
                <Route path="/employees" element={<Directory />} />
                <Route path="/employees/:id" element={<Detail />} />
                <Route path="/analytics" element={<Suspense fallback={<Loading>Loading analytics…</Loading>}><Analytics /></Suspense>} />
                <Route path="/csv" element={<CsvPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Route>
          </Routes>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  )
}
