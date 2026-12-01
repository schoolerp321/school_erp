import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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
import { getSchoolSettings, updateSchoolSettings } from '@/modules/academics/api'
import type { SchoolSettings } from '@/modules/academics/types'

const schema = z.object({
  schoolName: z.string().min(1, 'School name is required'),
  address: z.string(),
  phone: z.string(),
  email: z.string().email('Enter a valid email').or(z.literal('')),
  admissionNumberPrefix: z.string().min(1, 'Prefix is required'),
  sessionTimeoutMinutes: z.number().int().min(5).max(480),
})

export function SettingsPage() {
  const queryClient = useQueryClient()
  const { data } = useQuery({ queryKey: ['school-settings'], queryFn: getSchoolSettings })

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<SchoolSettings>({ resolver: zodResolver(schema) })

  useEffect(() => {
    if (data) reset(data)
  }, [data, reset])

  const saveMutation = useMutation({
    mutationFn: updateSchoolSettings,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['school-settings'] }),
  })

  return (
    <Box sx={{ maxWidth: 640 }}>
      <Typography variant="h4" gutterBottom>
        School Settings
      </Typography>
      <Card>
        <CardContent sx={{ p: 3 }}>
          {saveMutation.isSuccess && (
            <Alert severity="success" sx={{ mb: 2 }}>
              Settings saved.
            </Alert>
          )}
          <form
            onSubmit={handleSubmit((v) => saveMutation.mutate(v))}
            style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
          >
            <TextField
              label="School name"
              error={!!errors.schoolName}
              helperText={errors.schoolName?.message}
              {...register('schoolName')}
            />
            <TextField label="Address" multiline rows={2} {...register('address')} />
            <TextField label="Phone" {...register('phone')} />
            <TextField
              label="Email"
              error={!!errors.email}
              helperText={errors.email?.message}
              {...register('email')}
            />
            <TextField
              label="Admission number prefix"
              helperText="Used when generating admission numbers, e.g. ADM-2026-001"
              error={!!errors.admissionNumberPrefix}
              {...register('admissionNumberPrefix')}
            />
            <TextField
              label="Session timeout (minutes)"
              type="number"
              helperText="Users are logged out after this much inactivity (PRD §6.4)"
              error={!!errors.sessionTimeoutMinutes}
              {...register('sessionTimeoutMinutes', { valueAsNumber: true })}
            />
            <Box>
              <Button
                type="submit"
                variant="contained"
                disabled={saveMutation.isPending || !isDirty}
              >
                Save settings
              </Button>
            </Box>
          </form>
        </CardContent>
      </Card>
    </Box>
  )
}
