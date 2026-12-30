import CloseOutlined from '@mui/icons-material/CloseOutlined'
import LogoutOutlined from '@mui/icons-material/LogoutOutlined'
import MenuOutlined from '@mui/icons-material/MenuOutlined'
import {
  Avatar, Box, Button, Drawer, IconButton, List, ListItem, ListItemButton, ListItemIcon,
  Stack, Typography, useMediaQuery,
} from '@mui/material'
import { useTheme } from '@mui/material/styles'
import { useEffect, useRef, useState } from 'react'
import { matchPath, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider'
import { Brand } from './Brand'
import { overview, workflows } from './workspace'

const navigation = [overview, ...workflows]
const sidebarWidth = 250

function Sidebar({ onSelect }: { onSelect?: () => void }) {
  return (
    <Stack sx={{ height: '100%', p: 2, width: '100%' }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 1, mt: 1.5, mb: 4 }}>
        <Brand />
        {onSelect && <IconButton aria-label="Close navigation" onClick={onSelect}><CloseOutlined /></IconButton>}
      </Stack>
      <Box component="nav" aria-label="Workspace">
        <Typography color="text.secondary" variant="overline" sx={{
          px: 1.5, fontSize: '0.69rem', letterSpacing: '0.095em', fontWeight: 700,
        }}>
          Workspace
        </Typography>
        <List disablePadding sx={{ mt: 1 }}>
          {navigation.map(({ path, label, icon: Icon }) => (
            <ListItem key={path} disablePadding sx={{ mb: 0.5 }}>
              <ListItemButton component={NavLink} to={path} end={path !== '/employees'} onClick={onSelect} sx={{
                gap: 1.25, minHeight: 44, px: 1.4, borderRadius: 1, color: 'text.secondary',
                '&.active': {
                  bgcolor: 'primary.light', color: 'primary.dark',
                  '&:hover': { bgcolor: '#E0E7FF' },
                },
              }}>
                <ListItemIcon sx={{ minWidth: 0, color: 'inherit' }}><Icon fontSize="small" aria-hidden="true" /></ListItemIcon>
                <Typography variant="body2" sx={{ fontWeight: 620 }}>{label}</Typography>
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      </Box>
    </Stack>
  )
}

export function WorkspaceLayout() {
  const { session, signOut } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const desktop = useMediaQuery(useTheme().breakpoints.up('md'))
  const [drawerOpen, setDrawerOpen] = useState(false)
  const main = useRef<HTMLElement>(null)
  const page = navigation.find(({ path }) => matchPath({ path, end: path !== '/employees' }, location.pathname))?.label ?? 'Page unavailable'

  useEffect(() => {
    document.title = `${page} | Salary Management`
    if (window.scrollY > 0) window.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [page, location.pathname])

  return (
    <Box sx={{ minHeight: '100dvh', display: 'grid', gridTemplateColumns: desktop ? `${sidebarWidth}px minmax(0, 1fr)` : '1fr' }}>
      {desktop ? (
        <Box component="aside" sx={{
          borderRight: 1, borderColor: 'divider', bgcolor: 'background.paper',
          top: 0, position: 'sticky', height: '100dvh', overflowY: 'auto',
        }}>
          <Sidebar />
        </Box>
      ) : (
        <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} slotProps={{
          paper: { id: 'workspace-drawer', role: 'dialog', 'aria-modal': true, 'aria-label': 'Workspace navigation', sx: { width: 280, maxWidth: '90vw' } },
        }}>
          <Sidebar onSelect={() => setDrawerOpen(false)} />
        </Drawer>
      )}

      <Box sx={{ minWidth: 0 }}>
        <Box component="header" sx={{
          bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider',
          position: 'sticky', top: 0, zIndex: 'appBar',
          px: { xs: 2, sm: 3, md: 4 }, minHeight: 72, display: 'flex', alignItems: 'center',
          gap: 1.5, justifyContent: 'space-between',
        }}>
          <Stack direction="row" alignItems="center" spacing={{ xs: 0.75, sm: 1.5 }}>
            {!desktop && <IconButton
              aria-label="Open navigation" aria-haspopup="dialog" aria-expanded={drawerOpen}
              aria-controls={drawerOpen ? 'workspace-drawer' : undefined}
              onClick={() => setDrawerOpen(true)}
            ><MenuOutlined /></IconButton>}
            <Typography variant="body2" sx={{ fontWeight: 650 }}>{page}</Typography>
          </Stack>
          <Stack direction="row" spacing={{ xs: 0.75, sm: 1.75 }} alignItems="center" sx={{ minWidth: 0 }}>
            <Avatar aria-hidden="true" sx={{
              display: { xs: 'none', sm: 'flex' }, width: 33, height: 33, bgcolor: 'primary.light',
              color: 'primary.dark', fontSize: '0.8rem', fontWeight: 700,
            }}>{session?.email[0]?.toUpperCase()}</Avatar>
            <Box sx={{ display: { xs: 'none', sm: 'block' }, minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 650, lineHeight: 1.3 }}>HR manager</Typography>
              <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', maxWidth: { sm: 145, lg: 220 } }}>
                {session?.email}
              </Typography>
            </Box>
            <Button
              variant="outlined" color="inherit" startIcon={<LogoutOutlined />}
              sx={{ whiteSpace: 'nowrap', flexShrink: 0, minHeight: 40 }}
              onClick={() => {
                signOut()
                void navigate('/login', { replace: true })
              }}
            >Sign out</Button>
          </Stack>
        </Box>

        <Box component="main" ref={main} tabIndex={-1} sx={{
          mx: 'auto', maxWidth: 1280, px: { xs: 2.5, sm: 4, lg: 5 }, py: { xs: 3, md: 5 }, outline: 'none',
        }}>
          <Outlet />
        </Box>
      </Box>
    </Box>
  )
}
