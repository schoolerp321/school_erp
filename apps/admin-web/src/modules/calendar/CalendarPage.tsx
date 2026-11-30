import { localDateKey } from '@/shared/lib/dates'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Paper,
  TableContainer,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import DeleteIcon from '@mui/icons-material/Delete'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { usePermission } from '@/shared/rbac/usePermission'
import { listClasses } from '@/modules/academics/api'
import { createEvent, deleteEvent, listEvents, type SchoolEvent } from './api'

const schema = z.object({
  title: z.string().min(1, 'Title is required'),
  date: z.string().min(1, 'Date is required'),
  endDate: z.string(),
  type: z.enum(['holiday', 'exam', 'event', 'ptm']),
  scope: z.enum(['school', 'class']),
  classId: z.string(),
  description: z.string(),
})
type FormValues = z.infer<typeof schema>

const TYPE_COLORS: Record<SchoolEvent['type'], 'error' | 'info' | 'success' | 'warning'> = {
  holiday: 'error',
  exam: 'warning',
  event: 'success',
  ptm: 'info',
}

export function CalendarPage() {
  const queryClient = useQueryClient()
  const { can } = usePermission()
  const canWrite = can('calendar:write')

  const [month, setMonth] = useState(() => localDateKey().slice(0, 7))
  const [open, setOpen] = useState(false)
  const [deleting, setDeleting] = useState<SchoolEvent | null>(null)

  const { data: events = [], isLoading } = useQuery({
    queryKey: ['events', month],
    queryFn: () => listEvents(month),
  })
  const { data: classes = [] } = useQuery({ queryKey: ['classes-all'], queryFn: () => listClasses() })

  const createMutation = useMutation({
    mutationFn: (v: FormValues) =>
      createEvent({ ...v, endDate: v.endDate || null, classId: v.scope === 'class' ? v.classId : null }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] })
      setOpen(false)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteEvent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] })
      setDeleting(null)
    },
  })

  const { register, control, handleSubmit, reset, watch, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
  })
  const scope = watch('scope')

  const className = (id: string | null) => classes.find((c) => c.id === id)?.name ?? ''

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant="h4">School Calendar</Typography>
        {canWrite && (
          <Button variant="contained" startIcon={<AddIcon />}
            onClick={() => { reset({ title: '', date: '', endDate: '', type: 'event', scope: 'school', classId: '', description: '' }); setOpen(true) }}>
            New event
          </Button>
        )}
      </Box>
      <TextField size="small" label="Month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} sx={{ mb: 2 }} slotProps={{ inputLabel: { shrink: true } }} />

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              <TableCell>Event</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Scope</TableCell>
              <TableCell>Description</TableCell>
              {canWrite && <TableCell align="right">Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={6}>Loading…</TableCell></TableRow>}
            {!isLoading && !events.length && <TableRow><TableCell colSpan={6}>No events this month.</TableCell></TableRow>}
            {events.map((e) => (
              <TableRow key={e.id}>
                <TableCell>{e.date}{e.endDate && ` → ${e.endDate}`}</TableCell>
                <TableCell>{e.title}</TableCell>
                <TableCell><Chip size="small" label={e.type} color={TYPE_COLORS[e.type]} /></TableCell>
                <TableCell>
                  {e.scope === 'school' ? 'Whole school' : `Class · ${className(e.classId)}`}
                </TableCell>
                <TableCell>{e.description || '—'}</TableCell>
                {canWrite && (
                  <TableCell align="right">
                    <Tooltip title="Delete">
                      <IconButton size="small" onClick={() => setDeleting(e)}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleSubmit((v) => createMutation.mutate(v))}>
          <DialogTitle>New event</DialogTitle>
          <DialogContent sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, pt: 2 }}>
            <TextField label="Title" sx={{ gridColumn: '1 / -1' }} error={!!errors.title} helperText={errors.title?.message} {...register('title')} />
            <TextField label="Date" type="date" slotProps={{ inputLabel: { shrink: true } }} error={!!errors.date} helperText={errors.date?.message} {...register('date')} />
            <TextField label="End date (optional)" type="date" slotProps={{ inputLabel: { shrink: true } }} {...register('endDate')} />
            <Controller
              name="type" control={control}
              render={({ field }) => (
                <TextField select label="Type" {...field}>
                  {['holiday', 'exam', 'event', 'ptm'].map((t) => <MenuItem key={t} value={t}>{t.toUpperCase()}</MenuItem>)}
                </TextField>
              )}
            />
            <Controller
              name="scope" control={control}
              render={({ field }) => (
                <TextField select label="Scope" {...field}>
                  <MenuItem value="school">Whole school</MenuItem>
                  <MenuItem value="class">Class-specific</MenuItem>
                </TextField>
              )}
            />
            {scope === 'class' && (
              <Controller
                name="classId" control={control}
                render={({ field }) => (
                  <TextField select label="Class" sx={{ gridColumn: '1 / -1' }} {...field}>
                    {classes.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                  </TextField>
                )}
              />
            )}
            <TextField label="Description" multiline rows={2} sx={{ gridColumn: '1 / -1' }} {...register('description')} />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={createMutation.isPending}>Create</Button>
          </DialogActions>
        </form>
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        title="Delete event"
        message={`Delete "${deleting?.title}"?`}
        loading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        onCancel={() => setDeleting(null)}
      />
    </Box>
  )
}
