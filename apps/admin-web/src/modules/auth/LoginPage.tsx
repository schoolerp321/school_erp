import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  TextField,
  Typography,
} from '@mui/material'
import SchoolOutlined from '@mui/icons-material/SchoolOutlined'
import { useAuth } from './AuthContext'
import { isFirebaseEnabled, isMockMode } from '@/shared/lib/firebase'

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
})
type FormValues = z.infer<typeof schema>

export function LoginPage() {
  const { login, user, loading } = useAuth()
  const location = useLocation()
  const [error, setError] = useState<string | null>(null)
  const from = (location.state as { from?: { pathname: string; search: string; hash: string } } | null)?.from ?? '/'

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const onSubmit = async (values: FormValues) => {
    setError(null)
    try {
      await login(values.email, values.password)
    } catch {
      setError('Sign in failed. Check your credentials and try again.')
    }
  }

  if (user) return <Navigate to={from} replace />

  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100dvh', p: 2, background: 'radial-gradient(ellipse at top, #e2e7ff, #f4f6fb 70%)' }}>
      <Card sx={{ width: '100%', maxWidth: 440 }}>
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <SchoolOutlined color="primary" sx={{ fontSize: 38, mb: 1.5 }} />
          <Typography variant="h5" component="h1" gutterBottom>
            School ERP admin portal
          </Typography>
          {isMockMode && !isFirebaseEnabled && (
            <Alert severity="info" sx={{ mb: 2 }}>
              Explore the portal with sample school data.
            </Alert>
          )}
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          {!isFirebaseEnabled ? (
            <Button fullWidth variant="contained" disabled={loading} onClick={() => void onSubmit({ email: '', password: '' })}>
              Open demo workspace
            </Button>
          ) : <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              error={!!errors.email}
              helperText={errors.email?.message}
              {...register('email')}
            />
            <TextField
              label="Password"
              type="password"
              autoComplete="current-password"
              error={!!errors.password}
              helperText={errors.password?.message}
              {...register('password')}
            />
            <Button type="submit" variant="contained" disabled={loading || isSubmitting}>
              {isSubmitting ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>}
        </CardContent>
      </Card>
    </Box>
  )
}
