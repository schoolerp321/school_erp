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
  LinearProgress,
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
import { usePermission } from '@/shared/rbac/usePermission'
import AddIcon from '@mui/icons-material/Add'
import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import {
  createClass,
  createSection,
  deleteClass,
  deleteSection,
  listAcademicYears,
  listClasses,
  listSections,
  updateClass,
} from './api'
import type { SchoolClass } from './types'

const classSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  order: z.number().int().min(0),
  seatCapacity: z.number().int().min(1, 'Capacity must be at least 1'),
  academicYearId: z.string().min(1),
})
type ClassFormValues = z.infer<typeof classSchema>

const sectionSchema = z.object({
  name: z.string().min(1, 'Section name is required'),
})
type SectionFormValues = z.infer<typeof sectionSchema>

export function ClassesTab() {
  const queryClient = useQueryClient()
  const { can } = usePermission()
  const canWrite = can('academics:write')
  const { data: years = [] } = useQuery({ queryKey: ['academic-years'], queryFn: listAcademicYears })
  const activeYear = years.find((y) => y.isActive) ?? years[0]

  const { data: classes = [], isLoading } = useQuery({
    queryKey: ['classes', activeYear?.id],
    queryFn: () => listClasses(activeYear?.id),
    enabled: !!activeYear,
  })
  const { data: allSections = [] } = useQuery({
    queryKey: ['sections'],
    queryFn: () => listSections(),
  })

  const [classDialogOpen, setClassDialogOpen] = useState(false)
  const [editing, setEditing] = useState<SchoolClass | null>(null)
  const [deleting, setDeleting] = useState<SchoolClass | null>(null)
  const [sectionsFor, setSectionsFor] = useState<SchoolClass | null>(null)

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['classes'] })
    queryClient.invalidateQueries({ queryKey: ['sections'] })
  }

  const saveMutation = useMutation({
    mutationFn: (values: ClassFormValues) =>
      editing ? updateClass(editing.id, values) : createClass(values),
    onSuccess: () => {
      invalidate()
      setClassDialogOpen(false)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteClass(id),
    onSuccess: () => {
      invalidate()
      setDeleting(null)
    },
  })

  const addSectionMutation = useMutation({
    mutationFn: (input: { classId: string; name: string }) => createSection(input),
    onSuccess: invalidate,
  })

  const removeSectionMutation = useMutation({
    mutationFn: (id: string) => deleteSection(id),
    onSuccess: invalidate,
  })

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ClassFormValues>({ resolver: zodResolver(classSchema) })

  const {
    register: registerSection,
    handleSubmit: handleSectionSubmit,
    reset: resetSection,
    formState: { errors: sectionErrors },
  } = useForm<SectionFormValues>({ resolver: zodResolver(sectionSchema) })

  const openDialog = (cls?: SchoolClass) => {
    setEditing(cls ?? null)
    reset(
      cls
        ? {
            name: cls.name,
            order: cls.order,
            seatCapacity: cls.seatCapacity,
            academicYearId: cls.academicYearId,
          }
        : {
            name: '',
            order: classes.length,
            seatCapacity: 40,
            academicYearId: activeYear?.id ?? '',
          },
    )
    setClassDialogOpen(true)
  }

  const sectionsOf = (classId: string) => allSections.filter((s) => s.classId === classId)

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant="h6">
          Classes {activeYear ? `(${activeYear.name})` : ''}
        </Typography>
        {canWrite && <Button variant="contained" startIcon={<AddIcon />} onClick={() => openDialog()}>
          New class
        </Button>}
      </Box>
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Class</TableCell>
              <TableCell>Sections</TableCell>
              <TableCell sx={{ width: 220 }}>Seat occupancy</TableCell>
              {canWrite && <TableCell align="right">Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={canWrite ? 4 : 3}>Loading…</TableCell>
              </TableRow>
            )}
            {classes.map((c) => {
              const pct = c.seatCapacity ? Math.round((c.occupiedSeats / c.seatCapacity) * 100) : 0
              return (
                <TableRow key={c.id}>
                  <TableCell>{c.name}</TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', alignItems: 'center' }}>
                      {sectionsOf(c.id).map((s) => (
                        <Chip
                          key={s.id}
                          label={s.name}
                          size="small"
                          onDelete={canWrite ? () => removeSectionMutation.mutate(s.id) : undefined}
                        />
                      ))}
                      {canWrite && <Button size="small" onClick={() => { setSectionsFor(c); resetSection({ name: '' }) }}>
                        Add section
                      </Button>}
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Tooltip title={`${c.occupiedSeats} / ${c.seatCapacity} seats filled`}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <LinearProgress
                          variant="determinate"
                          value={Math.min(pct, 100)}
                          color={pct >= 100 ? 'error' : pct >= 90 ? 'warning' : 'primary'}
                          sx={{ flexGrow: 1 }}
                        />
                        <Typography variant="caption">{pct}%</Typography>
                      </Box>
                    </Tooltip>
                  </TableCell>
                  {canWrite && <TableCell align="right">
                    <Tooltip title="Edit">
                      <IconButton size="small" onClick={() => openDialog(c)}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton size="small" onClick={() => setDeleting(c)}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Class create/edit dialog */}
      <Dialog open={classDialogOpen} onClose={() => setClassDialogOpen(false)} maxWidth="xs" fullWidth>
        <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))}>
          <DialogTitle>{editing ? 'Edit class' : 'New class'}</DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            <TextField
              label="Name"
              placeholder="e.g. Class 5"
              error={!!errors.name}
              helperText={errors.name?.message}
              {...register('name')}
            />
            <TextField
              label="Order"
              type="number"
              helperText="Sort order (Nursery=0 … Class 10=13)"
              error={!!errors.order}
              {...register('order', { valueAsNumber: true })}
            />
            <TextField
              label="Seat capacity"
              type="number"
              error={!!errors.seatCapacity}
              helperText={errors.seatCapacity?.message}
              {...register('seatCapacity', { valueAsNumber: true })}
            />
            <TextField
              label="Academic year"
              select
              defaultValue={activeYear?.id ?? ''}
              {...register('academicYearId')}
            >
              {years.map((y) => (
                <MenuItem key={y.id} value={y.id}>
                  {y.name}
                </MenuItem>
              ))}
            </TextField>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setClassDialogOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={saveMutation.isPending}>
              {editing ? 'Save' : 'Create'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Add section dialog */}
      <Dialog open={!!sectionsFor} onClose={() => setSectionsFor(null)} maxWidth="xs" fullWidth>
        <form
          onSubmit={handleSectionSubmit((v) => {
            if (!sectionsFor) return
            addSectionMutation.mutate({ classId: sectionsFor.id, name: v.name })
            setSectionsFor(null)
          })}
        >
          <DialogTitle>Add section — {sectionsFor?.name}</DialogTitle>
          <DialogContent sx={{ pt: 2 }}>
            <TextField
              label="Section name"
              placeholder="e.g. D"
              fullWidth
              error={!!sectionErrors.name}
              helperText={sectionErrors.name?.message}
              {...registerSection('name')}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setSectionsFor(null)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={addSectionMutation.isPending}>
              Add
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        title="Delete class"
        message={`Delete "${deleting?.name}"? Its sections and subject links will also be removed.`}
        loading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        onCancel={() => setDeleting(null)}
      />
    </Box>
  )
}