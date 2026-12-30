import ArrowForward from '@mui/icons-material/ArrowForward'
import LockOutlined from '@mui/icons-material/LockOutlined'
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined'
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined'
import {
  Alert, Box, Button, CircularProgress, IconButton, InputAdornment, Paper, Stack, TextField, Typography,
} from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { ApiError } from '../api/client'
import { Brand } from '../layout/Brand'
import { useAuth } from './AuthProvider'

function loginError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'The email or password is incorrect.'
    if (error.status === 429) return 'Too many sign-in attempts. Try again in a minute.'
    if (error.status === 400) return 'Enter a valid work email and password.'
  }
  return 'The sign-in service is unavailable. Try again.'
}

function returnPath(state: unknown) {
  if (typeof state !== 'object' || !state || !('from' in state) || typeof state.from !== 'string') return '/'
  const path = state.from
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return '/'
  const { origin, pathname } = new URL(path, window.location.origin)
  return origin === window.location.origin && !/^\/login\/?$/i.test(pathname) ? path : '/'
}

export function LoginPage() {
  const { session, sessionEnded, signIn } = useAuth()
  const location = useLocation()
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState('')
  const submitting = useRef(false)
  const title = useRef<HTMLHeadingElement>(null)
  const { mutateAsync, reset, isPending } = useMutation({
    mutationFn: signIn, networkMode: 'always', retry: false, gcTime: 0,
  })

  useEffect(() => {
    document.title = 'Sign in | Salary Management'
    title.current?.focus({ preventScroll: true })
  }, [])

  if (session) return <Navigate to={returnPath(location.state)} replace />

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting.current) return
    submitting.current = true
    setError('')
    const form = new FormData(event.currentTarget)

    try {
      await mutateAsync({ email: String(form.get('email')), password: String(form.get('password')) })
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setError(loginError(error))
    } finally {
      submitting.current = false
      reset()
    }
  }

  return (
    <Box sx={{
      minHeight: '100dvh', display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(360px, 5fr) 7fr' },
    }}>
      <Box sx={{
        display: { xs: 'none', md: 'flex' }, flexDirection: 'column', justifyContent: 'space-between',
        bgcolor: '#1E1B4B', color: 'white', p: { md: 5, lg: 8 },
      }}>
        <Brand inverse />
        <Box sx={{ maxWidth: 420, my: 8 }}>
          <Box aria-hidden="true" sx={{ width: 44, height: 3, bgcolor: '#A5B4FC', mb: 3.5 }} />
          <Typography component="p" sx={{
            fontSize: 'clamp(2.5rem, 4.2vw, 4.5rem)', lineHeight: 1.06, letterSpacing: '-0.065em', fontWeight: 660,
          }}>
            Compensation workspace
          </Typography>
          <Typography sx={{ color: '#C7D2FE', mt: 2.5, maxWidth: 320 }}>
            Manage employee records, review compensation, and move salary data in one place.
          </Typography>
        </Box>
        <Stack direction="row" alignItems="center" spacing={1} sx={{ color: '#C7D2FE' }}>
          <LockOutlined sx={{ fontSize: 17 }} aria-hidden="true" />
          <Typography variant="body2">Restricted to authorized HR managers</Typography>
        </Stack>
      </Box>

      <Box component="main" sx={{
        display: 'grid', placeItems: 'center', px: { xs: 2.5, sm: 5 }, py: { xs: 4, md: 6 },
      }}>
        <Stack spacing={3} sx={{ width: '100%', maxWidth: 454 }}>
          <Box sx={{ display: { md: 'none' } }}><Brand /></Box>
          <Paper variant="outlined" sx={{
            p: { xs: 3, sm: 5 }, borderRadius: '18px', boxShadow: '0 12px 34px rgba(15, 23, 42, 0.055)',
          }}>
            <Typography ref={title} component="h1" variant="h1" tabIndex={-1} sx={{ outline: 'none' }}>
              Sign in
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 1, mb: 3.5 }}>
              Use your HR account to access the compensation workspace.
            </Typography>

            <Stack component="form" onSubmit={submit} spacing={2.25} aria-busy={isPending}>
              <TextField
                fullWidth required label="Work email" name="email" type="email" autoComplete="username"
                slotProps={{ htmlInput: { maxLength: 254, autoCapitalize: 'none', spellCheck: false } }}
              />
              <TextField
                fullWidth required label="Password" name="password" type={visible ? 'text' : 'password'}
                autoComplete="current-password"
                slotProps={{
                  htmlInput: { maxLength: 128 },
                  input: { endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        edge="end"
                        aria-label={visible ? 'Hide password' : 'Show password'}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => setVisible(!visible)}
                      >
                        {visible ? <VisibilityOffOutlined fontSize="small" /> : <VisibilityOutlined fontSize="small" />}
                      </IconButton>
                    </InputAdornment>
                  ) },
                }}
              />
              {error && <Alert severity="error">{error}</Alert>}
              {!error && sessionEnded && <Alert severity="info">Your session ended. Sign in again to continue.</Alert>}
              <Button
                fullWidth type="submit" variant="contained" disabled={isPending} sx={{ minHeight: 48 }}
                endIcon={isPending ? <CircularProgress size={17} color="inherit" aria-hidden="true" /> : <ArrowForward />}
              >
                {isPending ? 'Signing in…' : 'Sign in'}
              </Button>
            </Stack>
            <Box role="status" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)' }}>
              {isPending && 'Signing in…'}
            </Box>
          </Paper>
        </Stack>
      </Box>
    </Box>
  )
}
