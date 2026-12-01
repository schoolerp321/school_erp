import { useState } from 'react'
import { Link as RouterLink, Outlet, useLocation } from 'react-router-dom'
import { Alert, AppBar, Avatar, Box, Button, Drawer, IconButton, LinearProgress, Link, List, ListItemButton, ListItemIcon, ListItemText, ListSubheader, Menu, MenuItem, Select, Stack, Toolbar, Typography } from '@mui/material'
import { useIsFetching } from '@tanstack/react-query'
import MenuIcon from '@mui/icons-material/Menu'
import SchoolOutlined from '@mui/icons-material/SchoolOutlined'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import { useAuth } from '@/modules/auth/AuthContext'
import { useSessionTimeout } from '@/modules/auth/useSessionTimeout'
import { usePermission } from '@/shared/rbac/usePermission'
import { isFirebaseEnabled, isMockMode } from '@/shared/lib/firebase'
import { ROLES, ROLE_LABELS, type Role } from '@/shared/types/roles'
import { NAV_ITEMS } from './navItems'

const DRAWER_WIDTH = 244

export function AppLayout() {
  const { user, logout, setMockRole } = useAuth()
  useSessionTimeout()
  const { can } = usePermission()
  const { pathname } = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)
  const [logoutError, setLogoutError] = useState(false)
  const fetching = useIsFetching()
  const visibleItems = NAV_ITEMS.filter((item) => can(item.module === 'students' ? 'students:directory' : `${item.module}:read`))
  const currentNav = visibleItems.find((item) => pathname === item.path || (item.path !== '/' && pathname.startsWith(`${item.path}/`)))
  const sections = [...new Set(visibleItems.map((item) => item.section))]
  const name = user?.displayName || user?.email || 'Account'

  const drawer = (
    <>
      <Toolbar sx={{ gap: 1.5, px: 2.5 }}>
        <Avatar variant="rounded" sx={{ bgcolor: 'primary.main', color: 'white' }}><SchoolOutlined /></Avatar>
        <Box>
          <Typography sx={{ fontWeight: 750, lineHeight: 1.25 }}>School ERP</Typography>
          <Typography variant="caption" color="text.secondary">Admin portal</Typography>
        </Box>
      </Toolbar>
      <Box component="nav" aria-label="Main navigation" sx={{ flex: 1, py: 1 }}>
        {sections.map((section) => (
          <List key={section} disablePadding sx={{ mx: 1.5, mb: 1 }}
            subheader={<ListSubheader disableSticky sx={{ bgcolor: 'transparent', px: 1.5, lineHeight: '30px', fontSize: 11, fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase' }}>{section}</ListSubheader>}
          >
            {visibleItems.filter((item) => item.section === section).map(({ icon: Icon, ...item }) => (
              <ListItemButton key={item.path} component={RouterLink} to={item.path} selected={currentNav?.path === item.path}
                aria-current={pathname === item.path ? 'page' : undefined} onClick={() => setMobileOpen(false)}
                sx={{ borderRadius: 2, px: 1.5, py: 0.35, minHeight: 38, color: 'text.secondary',
                  '&.Mui-selected': { bgcolor: 'primary.light', color: 'primary.dark' } }}>
                <ListItemIcon sx={{ minWidth: 33, color: 'inherit' }}><Icon fontSize="small" /></ListItemIcon>
                <ListItemText slotProps={{ primary: { variant: 'body2', sx: { fontWeight: currentNav?.path === item.path ? 750 : 550 } } }} primary={item.label} />
              </ListItemButton>
            ))}
          </List>
        ))}
      </Box>
      {isMockMode && !isFirebaseEnabled && user && (
        <Stack spacing={0.75} sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
          <Typography variant="caption" color="text.secondary" id="preview-role-label">Demo role</Typography>
          <Select size="small" value={user.role} labelId="preview-role-label" onChange={(event) => setMockRole(event.target.value as Role)}>
            {ROLES.map((role) => <MenuItem key={role} value={role}>{ROLE_LABELS[role]}</MenuItem>)}
          </Select>
        </Stack>
      )}
    </>
  )

  const drawerPaper = { width: DRAWER_WIDTH, display: 'flex', flexDirection: 'column' } as const

  return (
    <Box sx={{ display: 'flex', minHeight: '100dvh' }}>
      <Link href="#main-content" sx={{ position: 'fixed', zIndex: 2000, top: 8, left: 8, p: 1, bgcolor: 'background.paper', transform: 'translateY(-150%)', '&:focus': { transform: 'none' } }}>Skip to content</Link>
      <AppBar position="fixed" color="inherit" elevation={0}
        sx={{ width: { md: `calc(100% - ${DRAWER_WIDTH}px)` }, borderBottom: 1, borderColor: 'divider' }}>
        <Toolbar sx={{ gap: 1.5 }}>
          <IconButton edge="start" aria-label="Open navigation" onClick={() => setMobileOpen(true)} sx={{ display: { md: 'none' } }}>
            <MenuIcon />
          </IconButton>
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>{currentNav?.label ?? 'Admin portal'}</Typography>
          </Box>
          <Button color="inherit" id="account-menu-button" aria-label="Account menu" aria-haspopup="menu" aria-expanded={Boolean(anchorEl)}
            onClick={(event) => setAnchorEl(event.currentTarget)} endIcon={<ExpandMoreIcon />}>
            <Avatar sx={{ width: 29, height: 29, mr: { sm: 1 }, bgcolor: 'primary.light', color: 'primary.dark', fontSize: 13 }}>{name[0].toUpperCase()}</Avatar>
            <Box sx={{ display: { xs: 'none', sm: 'block' }, textAlign: 'left' }}>
              <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>{name}</Typography>
              {user && <Typography variant="caption" color="text.secondary">{ROLE_LABELS[user.role]}</Typography>}
            </Box>
          </Button>
          <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)} slotProps={{ list: { 'aria-labelledby': 'account-menu-button' } }}>
            <MenuItem onClick={() => { setAnchorEl(null); void logout().catch(() => setLogoutError(true)) }}>Sign out</MenuItem>
          </Menu>
        </Toolbar>
        {fetching > 0 && <LinearProgress aria-label="Loading portal data" sx={{ position: 'absolute', bottom: -1, width: '100%', height: 2 }} />}
      </AppBar>
      <Box sx={{ width: { md: DRAWER_WIDTH }, flexShrink: 0 }}>
        <Drawer variant="temporary" open={mobileOpen} onClose={() => setMobileOpen(false)}
          sx={{ display: { md: 'none' }, '& .MuiDrawer-paper': drawerPaper }}>{drawer}</Drawer>
        <Drawer variant="permanent" sx={{ display: { xs: 'none', md: 'block' }, '& .MuiDrawer-paper': drawerPaper }}>{drawer}</Drawer>
      </Box>
      <Box component="main" id="main-content" tabIndex={-1} sx={{ flex: 1, minWidth: 0 }}>
        <Toolbar />
        <Box sx={{ maxWidth: 1540, mx: 'auto', p: { xs: 2, sm: 3, lg: 4 } }}>
          {logoutError && <Alert severity="error" onClose={() => setLogoutError(false)} sx={{ mb: 2 }}>Could not sign out. Try again from the account menu.</Alert>}
          <Outlet />
        </Box>
      </Box>
    </Box>
  )
}
