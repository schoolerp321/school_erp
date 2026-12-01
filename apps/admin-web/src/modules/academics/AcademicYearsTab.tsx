import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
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
import { usePermission } from '@/shared/rbac/usePermission'
import AddIcon from '@mui/icons-material/Add'
import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import {
  createAcademicYear,
  deleteAcademicYear,
  listAcademicYears,
  setActiveAcademicYear,
  updateAcademicYear,
} from './api'
import type { AcademicYear } from './types'

const schema = z
  .object({
    name: z.string().min(1, 'Name is required'),
    startDate: z.string().min(1, 'Start date is required'),
    endDate: z.string().min(1, 'End date is required'),
  })
  .refine((v) => v.startDate < v.endDate, {
    message: 'End date must be after start date',
    path: ['endDate'],
  })
type FormValues = z.infer<typeof schema>

export function AcademicYearsTab() {
  const queryClient = useQueryClient()
  const { can } = usePermission()
  const canWrite = can('academics:write')
  const { data: years = [], isLoading } = useQuery({
    queryKey: ['academic-years'],
    queryFn: listAcademicYears,
  })

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<AcademicYear | null>(null)
  const [deleting, setDeleting] = useState<AcademicYear | null>(null)

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['academic-years'] })

  const saveMutation = useMutation({
    mutationFn: (values: FormValues) =>
      editing ? updateAcademicYear(editing.id, values) : createAcademicYear(values),
    onSuccess: () => {
      invalidate()
      setDialogOpen(false)
    },
  })

  const activateMutation = useMutation({
    mutationFn: setActiveAcademicYear,
    onSuccess: invalidate,
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAcademicYear(id),
    onSuccess: () => {
      invalidate()
      setDeleting(null)
    },
  })

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  const openDialog = (year?: AcademicYear) => {
    setEditing(year ?? null)
    reset(
      year
        ? { name: year.name, startDate: year.startDate, endDate: year.endDate }
        : { name: '', startDate: '', endDate: '' },
    )
    setDialogOpen(true)
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant="h6">Academic Years</Typography>
        {canWrite && <Button variant="contained" startIcon={<AddIcon />} onClick={() => openDialog()}>
          New year
        </Button>}
      </Box>
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Start date</TableCell>
              <TableCell>End date</TableCell>
              <TableCell>Status</TableCell>
              {canWrite && <TableCell align="right">Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={canWrite ? 5 : 4}>Loading…</TableCell>
              </TableRow>
            )}
            {years.map((y) => (
              <TableRow key={y.id}>
                <TableCell>{y.name}</TableCell>
                <TableCell>{y.startDate}</TableCell>
                <TableCell>{y.endDate}</TableCell>
                <TableCell>
                  {y.isActive ? (
                    <Chip color="success" size="small" label="Active" />
                  ) : canWrite ? (
                    <Button
                      size="small"
                      onClick={() => activateMutation.mutate(y.id)}
                      disabled={activateMutation.isPending}
                    >
                      Set active
                    </Button>
                  ) : <Chip size="small" label="Inactive" />}
                </TableCell>
                {canWrite && <TableCell align="right">
                  <Tooltip title="Edit">
                    <IconButton size="small" onClick={() => openDialog(y)}>
                      <EditIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title={y.isActive ? 'Cannot delete the active year' : 'Delete'}>
                    <span>
                      <IconButton
                        size="small"
                        disabled={y.isActive}
                        onClick={() => setDeleting(y)}
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </span>
                  </Tooltip>
                </TableCell>}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="xs" fullWidth>
        <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))}>
          <DialogTitle>{editing ? 'Edit academic year' : 'New academic year'}</DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            <TextField
              label="Name"
              placeholder="e.g. 2026-27"
              error={!!errors.name}
              helperText={errors.name?.message}
              {...register('name')}
            />
            <TextField
              label="Start date"
              type="date"
              slotProps={{ inputLabel: { shrink: true } }}
              error={!!errors.startDate}
              helperText={errors.startDate?.message}
              {...register('startDate')}
            />
            <TextField
              label="End date"
              type="date"
              slotProps={{ inputLabel: { shrink: true } }}
              error={!!errors.endDate}
              helperText={errors.endDate?.message}
              {...register('endDate')}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saveMutation.isPending}>
              {editing ? 'Save' : 'Create'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        title="Delete academic year"
        message={`Delete "${deleting?.name}"? This cannot be undone.`}
        loading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        onCancel={() => setDeleting(null)}
      />
    </Box>
  )
}
