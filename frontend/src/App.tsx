import { CssBaseline, ThemeProvider } from '@mui/material'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthProvider'
import { LoginPage } from './auth/LoginPage'
import { Detail } from './employees/Detail'
import { Directory } from './employees/Directory'
import { WorkspaceLayout } from './layout/WorkspaceLayout'
import { NotFoundPage, OverviewPage, WorkflowPage } from './layout/WorkspacePages'
import { workflows } from './layout/workspace'
import { theme } from './theme'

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
                {workflows.filter(({ path }) => path !== '/employees').map((workflow) => (
                  <Route key={workflow.path} path={workflow.path} element={<WorkflowPage workflow={workflow} />} />
                ))}
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Route>
          </Routes>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  )
}
