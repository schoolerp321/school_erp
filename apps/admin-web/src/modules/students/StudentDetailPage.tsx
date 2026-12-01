import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  IconButton,
  Link,
  List,
  ListItem,
  ListItemText,
  MenuItem,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import EditIcon from '@mui/icons-material/Edit'
import DeleteIcon from '@mui/icons-material/Delete'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import { isMockMode } from '@/shared/lib/firebase'
import { usePermission } from '@/shared/rbac/usePermission'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import {
  listAcademicYears,
  listClasses,
  listSections,
} from '@/modules/academics/api'
import {
  addDocument,
  deleteDocument,
  getEnrollment,
  getStudent,
  listDocuments,
  listGuardians,
  upsertEnrollment,
} from './api'
import { StudentFormDialog } from './StudentFormDialog'
import { GuardiansTab } from './GuardiansTab'
import type { StudentDocument } from './types'

function Field({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      <Typography variant="body2">{value || '—'}</Typography>
    </Box>
  )
}

const enrollmentSchema = z.object({
  academicYearId: z.string().min(1),
  classId: z.string().min(1, 'Class is required'),
  sectionId: z.string().min(1, 'Section is required'),
  rollNumber: z.number().int().min(1),
})
type EnrollmentFormValues = z.infer<typeof enrollmentSchema>

function AcademicTab({ studentId }: { studentId: string }) {
  const queryClient = useQueryClient()
  const { can } = usePermission()
  const canWrite = can('students:write')
  const [editing, setEditing] = useState(false)

  const { data: years = [] } = useQuery({ queryKey: ['academic-years'], queryFn: listAcademicYears })
  const activeYear = years.find((y) => y.isActive)
  const { data: classes = [] } = useQuery({ queryKey: ['classes-all'], queryFn: () => listClasses() })
  const { data: sections = [] } = useQuery({ queryKey: ['sections'], queryFn: () => listSections() })
  const { data: enrollment } = useQuery({
    queryKey: ['enrollment', studentId, activeYear?.id],
    queryFn: () => getEnrollment(studentId, activeYear?.id),
    enabled: !!activeYear,
  })

  const saveMutation = useMutation({
    mutationFn: (v: EnrollmentFormValues) =>
      upsertEnrollment({ ...v, studentId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['enrollment', studentId] })
      queryClient.invalidateQueries({ queryKey: ['students'] })
      queryClient.invalidateQueries({ queryKey: ['classes'] })
      queryClient.invalidateQueries({ queryKey: ['classes-all'] })
      setEditing(false)
    },
  })

  const { register, control, handleSubmit, watch, reset, setValue, formState: { errors } } =
    useForm<EnrollmentFormValues>({ resolver: zodResolver(enrollmentSchema) })
  const watchClass = watch('classId')

  const className = (id?: string) => classes.find((c) => c.id === id)?.name ?? '—'
  const sectionName = (id?: string) => sections.find((s) => s.id === id)?.name ?? '—'

  return (
    <Card variant="outlined">
      <CardContent>
        {saveMutation.isError && <Alert severity="error" sx={{ mb: 2 }}>Could not save enrollment.</Alert>}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
          <Typography variant="h6">Enrollment — {activeYear?.name}</Typography>
          {canWrite && activeYear && !editing && (
            <Button
              startIcon={<EditIcon />}
              onClick={() => {
                reset({
                  academicYearId: activeYear?.id ?? '',
                  classId: enrollment?.classId ?? '',
                  sectionId: enrollment?.sectionId ?? '',
                  rollNumber: enrollment?.rollNumber ?? 1,
                })
                setEditing(true)
              }}
            >
              Edit
            </Button>
          )}
        </Box>
        {!editing ? (
          <Grid container spacing={2}>
            <Grid size={{ xs: 6, md: 3 }}><Field label="Class" value={className(enrollment?.classId)} /></Grid>
            <Grid size={{ xs: 6, md: 3 }}><Field label="Section" value={sectionName(enrollment?.sectionId)} /></Grid>
            <Grid size={{ xs: 6, md: 3 }}><Field label="Roll number" value={enrollment?.rollNumber} /></Grid>
          </Grid>
        ) : (
          <form onSubmit={handleSubmit((v) => saveMutation.mutate(v))}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 6, md: 3 }}>
                <Controller
                  name="classId"
                  control={control}
                  render={({ field }) => (
                    <TextField select fullWidth label="Class" error={!!errors.classId} helperText={errors.classId?.message} {...field} onChange={(event) => { field.onChange(event); setValue('sectionId', '') }}>
                      {classes.filter((c) => c.academicYearId === activeYear?.id).map((c) => (
                        <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
                      ))}
                    </TextField>
                  )}
                />
              </Grid>
              <Grid size={{ xs: 6, md: 3 }}>
                <Controller
                  name="sectionId"
                  control={control}
                  render={({ field }) => (
                    <TextField select fullWidth label="Section" error={!!errors.sectionId} helperText={errors.sectionId?.message} {...field}>
                      {sections.filter((s) => s.classId === watchClass).map((s) => (
                        <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>
                      ))}
                    </TextField>
                  )}
                />
              </Grid>
              <Grid size={{ xs: 6, md: 3 }}>
                <TextField
                  fullWidth
                  label="Roll number"
                  type="number"
                  error={!!errors.rollNumber}
                  {...register('rollNumber', { valueAsNumber: true })}
                />
              </Grid>
            </Grid>
            <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
              <Button variant="contained" type="submit" disabled={saveMutation.isPending}>Save</Button>
              <Button onClick={() => setEditing(false)}>Cancel</Button>
            </Box>
          </form>
        )}
      </CardContent>
    </Card>
  )
}

function DocumentsTab({ studentId }: { studentId: string }) {
  const queryClient = useQueryClient()
  const { can } = usePermission()
  const canWrite = can('students:write')
  const [deleting, setDeleting] = useState<StudentDocument | null>(null)

  const { data: docs = [] } = useQuery({
    queryKey: ['documents', studentId],
    queryFn: () => listDocuments(studentId),
  })

  const addMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) throw new Error('Choose a PDF, PNG, or JPEG file.')
      if (file.size > 10 * 1024 * 1024) throw new Error('Choose a file under 10 MB.')
      const url = URL.createObjectURL(file)
      try {
        return await addDocument(studentId, { name: file.name, type: 'other', url })
      } catch (error) {
        URL.revokeObjectURL(url)
        throw error
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['documents', studentId] }),
  })

  const deleteMutation = useMutation({
    mutationFn: deleteDocument,
    onSuccess: () => {
      if (deleting?.url.startsWith('blob:')) URL.revokeObjectURL(deleting.url)
      queryClient.invalidateQueries({ queryKey: ['documents', studentId] })
      setDeleting(null)
    },
  })

  return (
    <Box>
      {addMutation.isError && <Alert severity="error" sx={{ mb: 2 }}>{addMutation.error.message}</Alert>}
      {canWrite && isMockMode && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
          <Button variant="contained" component="label" disabled={addMutation.isPending} startIcon={<UploadFileIcon />}>
            {addMutation.isPending ? 'Adding…' : 'Add demo document'}
            <input hidden type="file" accept="application/pdf,image/jpeg,image/png" onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) addMutation.mutate(file)
            }} />
          </Button>
        </Box>
      )}
      <Card variant="outlined">
        <List>
          {docs.map((d) => (
            <ListItem
              key={d.id}
              secondaryAction={
                canWrite && (
                  <IconButton edge="end" size="small" onClick={() => setDeleting(d)}>
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                )
              }
            >
              <ListItemText
                primary={d.url.startsWith('mock:') ? d.name : <Link href={d.url} target="_blank" rel="noopener noreferrer" underline="hover">{d.name}</Link>}
                secondary={`${d.type} · uploaded ${d.uploadedAt}`}
              />
            </ListItem>
          ))}
          {!docs.length && (
            <ListItem>
              <ListItemText primary="No documents uploaded." />
            </ListItem>
          )}
        </List>
      </Card>
      <ConfirmDialog
        open={!!deleting}
        title="Delete document"
        message={`Delete "${deleting?.name}"?`}
        loading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
        onCancel={() => setDeleting(null)}
      />
    </Box>
  )
}

const TABS = [
  { id: 0, label: 'Profile' }, { id: 1, label: 'Guardians', permission: 'students:guardians' },
  { id: 2, label: 'Academic' }, { id: 3, label: 'Health & emergency', permission: 'students:health' },
  { id: 4, label: 'Documents', permission: 'students:documents' },
] as const

export function StudentDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { can } = usePermission()
  const [tab, setTab] = useState(0)
  const [editOpen, setEditOpen] = useState(false)

  const canViewGuardians = can('students:guardians')
  const canViewHealth = can('students:health')
  const canViewDocuments = can('students:documents')
  const { data: student, isLoading, isError, refetch } = useQuery({
    queryKey: ['student', id],
    queryFn: () => getStudent(id!),
    enabled: !!id,
  })
  const { data: guardians = [] } = useQuery({
    queryKey: ['guardians', id],
    queryFn: () => listGuardians(id!),
    enabled: !!id && canViewGuardians,
  })
  const primaryGuardian = guardians.find((g) => g.isPrimary)

  if (isLoading) return <Typography role="status">Loading student…</Typography>
  if (isError || !student) return (
    <Alert severity="error" action={<Button onClick={() => void refetch()}>Retry</Button>}>Could not load this student profile.</Alert>
  )

  return (
    <Box>
      <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/students')} sx={{ mb: 2 }}>
        Back to students
      </Button>

      {/* Header: photo + identifiers (PRD §3.2) */}
      <Card sx={{ mb: 3 }}>
        <CardContent sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <Avatar sx={{ width: { xs: 52, sm: 72 }, height: { xs: 52, sm: 72 } }} src={student.photoUrl ?? undefined}>
            {student.firstName[0]}{student.lastName[0]}
          </Avatar>
          <Box sx={{ flexGrow: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography variant="h5">{student.firstName} {student.lastName}</Typography>
              <Chip size="small" label={student.status} color={student.status === 'active' ? 'success' : 'default'} />
            </Box>
            <Typography variant="body2" color="text.secondary">
              Student ID: {student.id} · Admission No: {student.admissionNumber}
            </Typography>
            {primaryGuardian && (
              <Typography variant="body2" color="text.secondary">
                Primary guardian: {primaryGuardian.name} ({primaryGuardian.phone})
              </Typography>
            )}
          </Box>
          {can('students:write') && (
            <Button variant="outlined" startIcon={<EditIcon />} onClick={() => setEditOpen(true)}>
              Edit profile
            </Button>
          )}
        </CardContent>
      </Card>

      <Tabs aria-label="Student profile views" value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3 }}>
        {TABS.filter((t) => !('permission' in t) || can(t.permission)).map((t) => <Tab key={t.id} value={t.id} label={t.label} />)}
      </Tabs>

      {tab === 0 && (
        <Card variant="outlined">
          <CardContent>
            <Grid container spacing={2}>
              <Grid size={{ xs: 6, md: 3 }}><Field label="Date of birth" value={student.dateOfBirth} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Field label="Gender" value={student.gender} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Field label="Nationality" value={student.nationality} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Field label="Category" value={student.category} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}>
                <Field
                  label="Address"
                  value={[student.addressLine1, student.addressLine2, student.city, student.state, student.pincode].filter(Boolean).join(', ')}
                />
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      )}

      {tab === 1 && canViewGuardians && <GuardiansTab studentId={student.id} />}
      {tab === 2 && <AcademicTab studentId={student.id} />}

      {tab === 3 && canViewHealth && (
        <Card variant="outlined">
          <CardContent>
            <Grid container spacing={2}>
              <Grid size={{ xs: 6, md: 3 }}><Field label="Blood group" value={student.bloodGroup} /></Grid>
              <Grid size={{ xs: 12, md: 6 }}><Field label="Medical notes" value={student.medicalNotes} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Field label="Emergency contact" value={student.emergencyContactName} /></Grid>
              <Grid size={{ xs: 6, md: 3 }}><Field label="Emergency phone" value={student.emergencyContactPhone} /></Grid>
            </Grid>
          </CardContent>
        </Card>
      )}

      {tab === 4 && canViewDocuments && <DocumentsTab studentId={student.id} />}

      <StudentFormDialog open={editOpen} student={student} onClose={() => setEditOpen(false)} />
    </Box>
  )
}
