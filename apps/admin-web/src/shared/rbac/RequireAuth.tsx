import { Fragment, type ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { Box, CircularProgress, Typography, Button } from '@mui/material'
import { useAuth } from '@/modules/auth/AuthContext'
import { usePermission } from './usePermission'
import type { Permission } from './permissions'

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
        <CircularProgress aria-label="Checking your session" />
      </Box>
    )
  }
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />
  return <Fragment key={`${user.uid}:${user.role}`}>{children}</Fragment>
}

export function RequirePermission({
  permission,
  children,
}: {
  permission: Permission
  children: ReactNode
}) {
  const { can } = usePermission()

  if (!can(permission)) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'center', mt: 8 }}>
        <Typography variant="h5">Access denied</Typography>
        <Typography color="text.secondary">
          Your role does not have access to this module.
        </Typography>
        <Button variant="outlined" component={Link} to="/">
          Back to dashboard
        </Button>
      </Box>
    )
  }
  return <>{children}</>
}
