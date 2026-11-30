import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Autocomplete,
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
  createSubject,
  deleteSubject,
  listClasses,
  listSubjects,
  updateSubject,
} from './api'
import type { Subject } from './types'

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  code: z.string().min(1, 'Code is required').max(10, 'Max 10 characters'),
  classIds: z.array(z.string()).min(1, 'Assign to at least one class'),
})
type FormValues = z.infer<typeof schema>

export function SubjectsTab() {
  const queryClient = useQueryClient()
  const { can } = usePermission()
  const canWrite = can('academics:write')
  const { data: subjects = [], isLoading } = useQuery({
    queryKey: ['subjects'],
    queryFn: listSubjects,
  })
  const { data: classes = [] } = useQuery({ queryKey: ['classes-all'], queryFn: () => listClasses() })

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Subject | null>(null)
  const [deleting, setDeleting] = useState<Subject | null>(null)

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['subjects'] })

  const saveMutation = useMutation({
    mutationFn: (values: FormValues) =>
      editing ? updateSubject(editing.id, values) : createSubject(values),
    onSuccess: () => {
      invalidate()
      setDialogOpen(false)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteSubject(id),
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
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { classIds: [] } })

  const openDialog = (subject?: Subject) => {
    setEditing(subject ?? null)
    reset(
      subject
        ? { name: subject.name, code: subject.code, classIds: subject.classIds }
        : { name: '', code: '', classIds: [] },
    )
    setDialogOpen(true)
  }

  const className = (id: string) => classes.find((c) => c.id === id)?.name ?? id

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant="h6">Subjects</Typography>
        {canWrite && <Button variant="contained" startIcon={<AddIcon />} onClick={() => openDialog()}>
          New subject
        </Button>}
      </Box>
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Subject</TableCell>
              <TableCell>Code</TableCell>
              <TableCell>Assigned classes</TableCell>
              {canWrite && <TableCell align="right">Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={canWrite ? 4 : 3}>Loading…</TableCell>
              </TableRow>
            )}
            {subjects.map((s) => (
              <TableRow key={s.id}>
                <TableCell>{s.name}</TableCell>
                <TableCell>
                  <Chip label={s.code} size="small" variant="outlined" />
                </TableCell>
                <TableCell>
                  <Typography variant="body2" color="text.secondary">
                    {s.classIds.length === classes.length
                      ? 'All classes'
                      : s.classIds.map(className).join(', ')}
                  </Typography>
                </TableCell>
                {canWrite && <TableCell align="right">
                  <Tooltip title="Edit">
                    <IconButton size="small" onClick={() => openDialog(s)}>
                      <EditIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Delete">
                    <IconButton size="small" onClick={() => setDeleting(s)}>
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </TableCell>}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))}>
          <DialogTitle>{editing ? 'Edit subject' : 'New subject'}</DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            <TextField
              label="Name"
              placeholder="e.g. Mathematics"
              error={!!errors.name}
              helperText={errors.name?.message}
              {...register('name')}
            />
            <TextField
              label="Code"
              placeholder="e.g. MAT"
              error={!!errors.code}
              helperText={errors.code?.message}
              {...register('code')}
            />
            <Controller
              name="classIds"
              control={control}
              render={({ field }) => (
                <Autocomplete
                  multiple
                  options={classes}
                  getOptionLabel={(c) => c.name}
                  value={classes.filter((c) => field.value.includes(c.id))}
                  onChange={(_, v) => field.onChange(v.map((c) => c.id))}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Assigned classes"
                      error={!!errors.classIds}
                      helperText={errors.classIds?.message}
                    />
                  )}
                />
              )}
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
        title="Delete subject"
        message={`Delete "${deleting?.name}"? This cannot be undone.`}
        loading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        onCancel={() => setDeleting(null)}
      />
    </Box>
  )
}
