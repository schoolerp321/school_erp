import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  IconButton,
  MenuItem,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import StarIcon from '@mui/icons-material/Star'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { usePermission } from '@/shared/rbac/usePermission'
import { createGuardian, deleteGuardian, listGuardians, updateGuardian } from './api'
import type { Guardian } from './types'

const schema = z.object({
  relation: z.enum(['father', 'mother', 'guardian']),
  name: z.string().min(1, 'Name is required'),
  phone: z.string().min(10, 'Enter a valid phone'),
  email: z.string().email('Enter a valid email').or(z.literal('')),
  occupation: z.string(),
  isPrimary: z.boolean(),
})
type FormValues = z.infer<typeof schema>

export function GuardiansTab({ studentId }: { studentId: string }) {
  const queryClient = useQueryClient()
  const { can } = usePermission()
  const canWrite = can('students:write')

  const { data: guardians = [] } = useQuery({
    queryKey: ['guardians', studentId],
    queryFn: () => listGuardians(studentId),
  })

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Guardian | null>(null)
  const [deleting, setDeleting] = useState<Guardian | null>(null)

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['guardians', studentId] })

  const saveMutation = useMutation({
    mutationFn: (v: FormValues) =>
      editing ? updateGuardian(studentId, editing.id, v) : createGuardian(studentId, v),
    onSuccess: () => {
      invalidate()
      setDialogOpen(false)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteGuardian,
    onSuccess: () => {
      invalidate()
      setDeleting(null)
    },
  })

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const openDialog = (g?: Guardian) => {
    setEditing(g ?? null)
    reset(
      g
        ? { ...g }
        : { relation: 'guardian', name: '', phone: '', email: '', occupation: '', isPrimary: false },
    )
    setDialogOpen(true)
  }

  return (
    <Box>
      {canWrite && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => openDialog()}>
            Add guardian
          </Button>
        </Box>
      )}
      <Grid container spacing={2}>
        {guardians.map((g) => (
          <Grid key={g.id} size={{ xs: 12, md: 6 }}>
            <Card variant="outlined">
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                    <Typography variant="h6">{g.name}</Typography>
                    {g.isPrimary && (
                      <Tooltip title="Primary guardian">
                        <StarIcon color="warning" fontSize="small" />
                      </Tooltip>
                    )}
                  </Box>
                  {canWrite && (
                    <Box>
                      <IconButton size="small" onClick={() => openDialog(g)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                      <IconButton size="small" onClick={() => setDeleting(g)}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  )}
                </Box>
                <Chip label={g.relation} size="small" sx={{ my: 1, textTransform: 'capitalize' }} />
                <Typography variant="body2">Phone: {g.phone}</Typography>
                <Typography variant="body2">Email: {g.email || '—'}</Typography>
                <Typography variant="body2">Occupation: {g.occupation || '—'}</Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
        {!guardians.length && (
          <Grid size={12}>
            <Typography color="text.secondary">No guardians recorded.</Typography>
          </Grid>
        )}
      </Grid>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))}>
          <DialogTitle>{editing ? 'Edit guardian' : 'Add guardian'}</DialogTitle>
          <DialogContent sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, pt: 2 }}>
            <Controller
              name="relation"
              control={control}
              render={({ field }) => (
                <TextField select label="Relation" {...field}>
                  <MenuItem value="father">Father</MenuItem>
                  <MenuItem value="mother">Mother</MenuItem>
                  <MenuItem value="guardian">Guardian</MenuItem>
                </TextField>
              )}
            />
            <TextField label="Name" error={!!errors.name} helperText={errors.name?.message} {...register('name')} />
            <TextField label="Phone" error={!!errors.phone} helperText={errors.phone?.message} {...register('phone')} />
            <TextField label="Email" error={!!errors.email} helperText={errors.email?.message} {...register('email')} />
            <TextField label="Occupation" {...register('occupation')} />
            <Controller
              name="isPrimary"
              control={control}
              render={({ field }) => (
                <FormControlLabel
                  control={<Checkbox checked={field.value} onChange={field.onChange} />}
                  label="Primary guardian"
                />
              )}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saveMutation.isPending}>
              {editing ? 'Save' : 'Add'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        title="Remove guardian"
        message={`Remove ${deleting?.name} as a guardian?`}
        loading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        onCancel={() => setDeleting(null)}
      />
    </Box>
  )
}
