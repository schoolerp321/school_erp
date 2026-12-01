import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material'
import { createStudent, updateStudent } from './api'
import { usePermission } from '@/shared/rbac/usePermission'
import type { Student } from './types'

export const studentSchema = z.object({
  admissionNumber: z.string().min(1, 'Admission number is required'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  dateOfBirth: z.string().min(1, 'Date of birth is required'),
  gender: z.enum(['male', 'female', 'other']),
  bloodGroup: z.string(),
  nationality: z.string(),
  category: z.string(),
  addressLine1: z.string(),
  addressLine2: z.string(),
  city: z.string(),
  state: z.string(),
  pincode: z.string(),
  medicalNotes: z.string(),
  emergencyContactName: z.string(),
  emergencyContactPhone: z.string(),
  status: z.enum(['active', 'alumni', 'withdrawn']),
})
export type StudentFormValues = z.infer<typeof studentSchema>

export function toFormValues(s?: Student | null): StudentFormValues {
  return {
    admissionNumber: s?.admissionNumber ?? '',
    firstName: s?.firstName ?? '',
    lastName: s?.lastName ?? '',
    dateOfBirth: s?.dateOfBirth ?? '',
    gender: s?.gender ?? 'male',
    bloodGroup: s?.bloodGroup ?? '',
    nationality: s?.nationality ?? 'Indian',
    category: s?.category ?? 'General',
    addressLine1: s?.addressLine1 ?? '',
    addressLine2: s?.addressLine2 ?? '',
    city: s?.city ?? '',
    state: s?.state ?? '',
    pincode: s?.pincode ?? '',
    medicalNotes: s?.medicalNotes ?? '',
    emergencyContactName: s?.emergencyContactName ?? '',
    emergencyContactPhone: s?.emergencyContactPhone ?? '',
    status: s?.status ?? 'active',
  }
}

interface Props {
  open: boolean
  student?: Student | null
  onClose: () => void
}

export function StudentFormDialog({ open, student, onClose }: Props) {
  const queryClient = useQueryClient()
  const { can } = usePermission()
  const canViewHealth = can('students:health')
  const saveMutation = useMutation({
    mutationFn: (values: StudentFormValues) => {
      if (canViewHealth) return student ? updateStudent(student.id, values) : createStudent(values)
      const { bloodGroup: _bloodGroup, medicalNotes: _medicalNotes, emergencyContactName: _name, emergencyContactPhone: _phone, ...profile } = values
      if (student) return updateStudent(student.id, profile)
      return createStudent({ ...profile, bloodGroup: '', medicalNotes: '', emergencyContactName: '', emergencyContactPhone: '' })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] })
      if (student) queryClient.invalidateQueries({ queryKey: ['student', student.id] })
      onClose()
    },
  })

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<StudentFormValues>({
    resolver: zodResolver(studentSchema),
    values: toFormValues(student),
  })

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))}>
        <DialogTitle>{student ? 'Edit student' : 'New student'}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
          {saveMutation.isError && <Alert severity="error">Could not save the student. Review the details and try again.</Alert>}
          <Typography variant="subtitle2" color="text.secondary">Basic information</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(3, minmax(0, 1fr))' }, gap: 2 }}>
            <TextField label="Admission number" error={!!errors.admissionNumber} helperText={errors.admissionNumber?.message} {...register('admissionNumber')} />
            <TextField label="First name" error={!!errors.firstName} helperText={errors.firstName?.message} {...register('firstName')} />
            <TextField label="Last name" error={!!errors.lastName} helperText={errors.lastName?.message} {...register('lastName')} />
            <TextField label="Date of birth" type="date" slotProps={{ inputLabel: { shrink: true } }} error={!!errors.dateOfBirth} helperText={errors.dateOfBirth?.message} {...register('dateOfBirth')} />
            <TextField select label="Gender" defaultValue={student?.gender ?? 'male'} {...register('gender')}>
              <MenuItem value="male">Male</MenuItem>
              <MenuItem value="female">Female</MenuItem>
              <MenuItem value="other">Other</MenuItem>
            </TextField>
            <TextField label="Nationality" {...register('nationality')} />
            <TextField label="Category" {...register('category')} />
            <TextField select label="Status" defaultValue={student?.status ?? 'active'} {...register('status')}>
              <MenuItem value="active">Active</MenuItem>
              <MenuItem value="alumni">Alumni</MenuItem>
              <MenuItem value="withdrawn">Withdrawn</MenuItem>
            </TextField>
          </Box>

          <Typography variant="subtitle2" color="text.secondary">Address</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(3, minmax(0, 1fr))' }, gap: 2 }}>
            <TextField label="Address line 1" {...register('addressLine1')} />
            <TextField label="Address line 2" {...register('addressLine2')} />
            <TextField label="City" {...register('city')} />
            <TextField label="State" {...register('state')} />
            <TextField label="Pincode" {...register('pincode')} />
          </Box>

          {canViewHealth && <>
          <Typography variant="subtitle2" color="text.secondary">Health & emergency</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(3, minmax(0, 1fr))' }, gap: 2 }}>
            <TextField label="Blood group" {...register('bloodGroup')} />
            <TextField label="Medical notes" multiline {...register('medicalNotes')} />
            <TextField label="Emergency contact name" {...register('emergencyContactName')} />
            <TextField label="Emergency contact phone" {...register('emergencyContactPhone')} />
          </Box>
          </>}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={saveMutation.isPending}>
            {student ? 'Save' : 'Create'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
