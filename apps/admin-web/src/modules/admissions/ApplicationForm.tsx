import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery } from '@tanstack/react-query'
import {
  Alert,
  Box,
  Button,
  Divider,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material'
import { getAdmissionOptions } from './api'
import { localDateKey } from '@/shared/lib/dates'
import type { ApplicationSource } from './types'

const applicationSchema = z.object({
  studentFirstName: z.string().trim().min(1, 'First name is required'),
  studentLastName: z.string().trim().min(1, 'Last name is required'),
  dateOfBirth: z.iso.date('Enter a valid date of birth').refine((date) => date <= localDateKey(), 'Date of birth cannot be in the future'),
  gender: z.enum(['male', 'female', 'other']),
  applyingForClassId: z.string().trim().min(1, 'Select a class'),
  guardianName: z.string().trim().min(1, 'Guardian name is required'),
  guardianRelation: z.string().trim().min(1, 'Relation is required'),
  guardianPhone: z.string().trim().refine((phone) => /^(?:\+91)?[\d ()-]+$/.test(phone) && [10, 12].includes(phone.replace(/\D/g, '').length) && (phone.replace(/\D/g, '').length === 10 || phone.replace(/\D/g, '').startsWith('91')), 'Enter a valid Indian phone number'),
  guardianEmail: z.string().trim().email('Enter a valid email'),
  address: z.string().trim().min(5, 'Enter a complete address'),
  source: z.enum(['online', 'offline']),
})
export type ApplicationFormValues = z.infer<typeof applicationSchema>

interface Props {
  defaultSource: ApplicationSource
  submitting?: boolean
  submitLabel?: string
  onSubmit: (values: ApplicationFormValues) => void
  onSaveDraft?: (values: ApplicationFormValues) => void
  extraActions?: React.ReactNode
  defaultValues?: Partial<ApplicationFormValues>
}

export function ApplicationForm({
  defaultSource,
  submitting,
  submitLabel = 'Submit application',
  onSubmit,
  onSaveDraft,
  extraActions,
  defaultValues,
}: Props) {
  const { data: options, isLoading, isError, refetch } = useQuery({ queryKey: ['admission-options'], queryFn: getAdmissionOptions })
  const classes = options?.classes ?? []

  const {
    register,
    control,
    handleSubmit,
    getValues,
    setError,
    formState: { errors },
  } = useForm<ApplicationFormValues>({
    resolver: zodResolver(applicationSchema),
    defaultValues: { gender: 'male', guardianRelation: '', applyingForClassId: '', ...defaultValues, source: defaultSource },
  })

  return (
    <form onSubmit={handleSubmit((values) => {
      if (!classes.some((item) => item.id === values.applyingForClassId)) {
        setError('applyingForClassId', { message: 'Choose an available class' })
        return
      }
      onSubmit({ ...values, source: defaultSource })
    })}>
      {isError && <Alert severity="error" action={<Button onClick={() => void refetch()}>Retry</Button>} sx={{ mb: 2 }}>Could not load the available classes.</Alert>}
      <Typography variant="subtitle1" gutterBottom>Student information</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mb: 3 }}>
        <TextField label="First name" error={!!errors.studentFirstName} helperText={errors.studentFirstName?.message} {...register('studentFirstName')} />
        <TextField label="Last name" error={!!errors.studentLastName} helperText={errors.studentLastName?.message} {...register('studentLastName')} />
        <TextField label="Date of birth" type="date" slotProps={{ inputLabel: { shrink: true } }} error={!!errors.dateOfBirth} helperText={errors.dateOfBirth?.message} {...register('dateOfBirth')} />
        <Controller
          name="gender"
          control={control}
          render={({ field }) => (
            <TextField select label="Gender" {...field}>
              <MenuItem value="male">Male</MenuItem>
              <MenuItem value="female">Female</MenuItem>
              <MenuItem value="other">Other</MenuItem>
            </TextField>
          )}
        />
        <Controller
          name="applyingForClassId"
          control={control}
          render={({ field }) => (
            <TextField
              select label="Applying for class" disabled={isLoading || isError}
              error={!!errors.applyingForClassId} helperText={errors.applyingForClassId?.message}
              {...field}
              value={classes.some((item) => item.id === field.value) ? field.value : ''}
            >
              {classes.map((c) => (
                <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
              ))}
            </TextField>
          )}
        />
      </Box>

      <Divider sx={{ mb: 3 }} />
      <Typography variant="subtitle1" gutterBottom>Parent / guardian information</Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, mb: 3 }}>
        <TextField label="Guardian name" error={!!errors.guardianName} helperText={errors.guardianName?.message} {...register('guardianName')} />
        <Controller
          name="guardianRelation"
          control={control}
          render={({ field }) => (
            <TextField select label="Relation" error={!!errors.guardianRelation} helperText={errors.guardianRelation?.message} {...field}>
              <MenuItem value="father">Father</MenuItem>
              <MenuItem value="mother">Mother</MenuItem>
              <MenuItem value="guardian">Guardian</MenuItem>
            </TextField>
          )}
        />
        <TextField label="Phone" type="tel" error={!!errors.guardianPhone} helperText={errors.guardianPhone?.message} {...register('guardianPhone')} />
        <TextField label="Email" type="email" error={!!errors.guardianEmail} helperText={errors.guardianEmail?.message} {...register('guardianEmail')} />
        <TextField label="Address" multiline rows={2} sx={{ gridColumn: '1 / -1' }} error={!!errors.address} helperText={errors.address?.message} {...register('address')} />
      </Box>

      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button type="submit" variant="contained" disabled={submitting || isLoading || isError || !classes.length}>
          {submitting ? 'Submitting…' : submitLabel}
        </Button>
        {onSaveDraft && (
          <Button variant="outlined" disabled={submitting} onClick={() => onSaveDraft(getValues())}>
            Save & resume later
          </Button>
        )}
        {extraActions}
      </Box>
    </form>
  )
}
