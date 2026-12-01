import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Paper,
  TableContainer,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import SaveIcon from '@mui/icons-material/Save'
import { usePermission } from '@/shared/rbac/usePermission'
import { listAcademicYears, listClasses, listSections, listSubjects } from '@/modules/academics/api'
import { createExam, getMarks, listExams, saveMarks, setExamStatus } from './api'
import { gradeFor, type Exam } from './types'

const examSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  maxMarks: z.number().int().min(1),
  startDate: z.string().min(1, 'Start date required'),
  endDate: z.string().min(1, 'End date required'),
}).refine((value) => value.endDate >= value.startDate, { path: ['endDate'], message: 'End date must be on or after the start date' })
type ExamFormValues = z.infer<typeof examSchema>

const STATUS_COLORS: Record<Exam['status'], 'default' | 'info' | 'success'> = {
  draft: 'default',
  marks_entry: 'info',
  published: 'success',
}

export function ExaminationsPage() {
  const queryClient = useQueryClient()
  const { can } = usePermission()
  const canWrite = can('examinations:write')

  const [examId, setExamId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [classId, setClassId] = useState('')
  const [sectionId, setSectionId] = useState('')
  const [edited, setEdited] = useState<Record<string, number | null>>({})
  const [createOpen, setCreateOpen] = useState(false)
  const [saved, setSaved] = useState(false)

  const { data: years = [] } = useQuery({ queryKey: ['academic-years'], queryFn: listAcademicYears })
  const activeYear = years.find((y) => y.isActive)
  const { data: exams = [] } = useQuery({
    queryKey: ['exams', activeYear?.id],
    queryFn: () => listExams(activeYear?.id),
    enabled: !!activeYear,
  })
  const { data: classes = [] } = useQuery({ queryKey: ['classes-all'], queryFn: () => listClasses() })
  const { data: sections = [] } = useQuery({ queryKey: ['sections'], queryFn: () => listSections() })
  const { data: subjects = [] } = useQuery({ queryKey: ['subjects'], queryFn: listSubjects })

  const exam = exams.find((e) => e.id === examId)
  const marksEditable = canWrite && exam?.status === 'marks_entry'

  const { data: rows = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['marks', examId, subjectId, classId, sectionId],
    queryFn: () => getMarks(examId, subjectId, classId, sectionId),
    enabled: !!examId && !!subjectId && !!classId && !!sectionId,
  })

  const current = useMemo(() => {
    const m: Record<string, number | null> = {}
    for (const r of rows) if (r.mark) m[r.studentId] = r.mark.marks
    return { ...m, ...edited }
  }, [rows, edited])

  const createMutation = useMutation({
    mutationFn: (v: ExamFormValues) =>
      createExam({
        ...v,
        academicYearId: activeYear?.id ?? '',
        classIds: classes.filter((c) => c.academicYearId === activeYear?.id).map((c) => c.id),
        subjectIds: subjects.map((s) => s.id),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exams'] })
      setCreateOpen(false)
    },
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Exam['status'] }) => setExamStatus(id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['exams'] }),
  })

  const changedMarks = rows.flatMap((row) => {
    if (!Object.hasOwn(edited, row.studentId) || edited[row.studentId] === (row.mark?.marks ?? null)) return []
    return [{ studentId: row.studentId, marks: edited[row.studentId] }]
  })
  const validMarks = changedMarks.every(({ marks }) =>
    marks === null || (Number.isFinite(marks) && marks >= 0 && marks <= (exam?.maxMarks ?? 0)),
  )
  const saveMutation = useMutation({
    mutationFn: () =>
      saveMarks(
        examId,
        subjectId,
        changedMarks,
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['marks'] })
      setEdited({})
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    },
  })

  const { register, control, handleSubmit, reset, formState: { errors } } = useForm<ExamFormValues>({
    resolver: zodResolver(examSchema),
  })

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant="h4">Examinations</Typography>
        {canWrite && activeYear && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => { reset({ name: '', maxMarks: 100, startDate: '', endDate: '' }); setCreateOpen(true) }}>
            New exam
          </Button>
        )}
      </Box>

      {/* Exam selector + lifecycle */}
      <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        <TextField size="small" select label="Exam" value={examId} disabled={saveMutation.isPending || statusMutation.isPending} sx={{ minWidth: 220 }}
          onChange={(e) => { setExamId(e.target.value); setClassId(''); setSectionId(''); setSubjectId(''); setEdited({}) }}>
          {exams.map((e) => <MenuItem key={e.id} value={e.id}>{e.name}</MenuItem>)}
        </TextField>
        {exam && (
          <>
            <Chip label={exam.status.replace('_', ' ')} color={STATUS_COLORS[exam.status]} />
            <Typography variant="body2" color="text.secondary">
              {exam.startDate} → {exam.endDate} · max {exam.maxMarks}
            </Typography>
            {canWrite && exam.status === 'draft' && (
              <Button size="small" disabled={statusMutation.isPending} onClick={() => statusMutation.mutate({ id: exam.id, status: 'marks_entry' })}>
                Open marks entry
              </Button>
            )}
            {canWrite && exam.status === 'marks_entry' && (
              <Button size="small" variant="contained" color="success" disabled={statusMutation.isPending || saveMutation.isPending || Boolean(changedMarks.length)} onClick={() => statusMutation.mutate({ id: exam.id, status: 'published' })}>
                Publish results
              </Button>
            )}
          </>
        )}
      </Box>

      {exam && (
        <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
          <TextField size="small" select label="Subject" value={subjectId} disabled={!classId || saveMutation.isPending} sx={{ minWidth: 170 }}
            onChange={(e) => { setSubjectId(e.target.value); setEdited({}) }}>
            {subjects.filter((s) => exam.subjectIds.includes(s.id) && s.classIds.includes(classId)).map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
          </TextField>
          <TextField size="small" select label="Class" value={classId} disabled={saveMutation.isPending} sx={{ minWidth: 140 }}
            onChange={(e) => { setClassId(e.target.value); setSectionId(''); setSubjectId(''); setEdited({}) }}>
            {classes.filter((c) => exam.classIds.includes(c.id)).map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          </TextField>
          <TextField size="small" select label="Section" value={sectionId} sx={{ minWidth: 110 }} disabled={!classId || saveMutation.isPending}
            onChange={(e) => { setSectionId(e.target.value); setEdited({}) }}>
            {sections.filter((s) => s.classId === classId).map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
          </TextField>
          {marksEditable && rows.length > 0 && !isError && (
            <Button variant="contained" startIcon={<SaveIcon />} onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending || !validMarks || !changedMarks.length}>
              Save marks
            </Button>
          )}
        </Box>
      )}

      {isError && <Alert severity="error" sx={{ mb: 2 }} action={<Button onClick={() => void refetch()}>Retry</Button>}>Could not load marks.</Alert>}
      {(saveMutation.isError || statusMutation.isError) && <Alert severity="error" sx={{ mb: 2 }}>Could not update this exam. Review its status and try again.</Alert>}
      {!validMarks && <Alert severity="error" sx={{ mb: 2 }}>Enter marks between 0 and {exam?.maxMarks}.</Alert>}
      {saved && <Alert severity="success" sx={{ mb: 2 }}>Marks saved.</Alert>}
      {exam?.status === 'published' && (
        <Alert severity="info" sx={{ mb: 2 }}>Results are published.</Alert>
      )}

      {sectionId && subjectId && !isError && (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Student</TableCell>
                <TableCell sx={{ width: 140 }}>Marks (/{exam?.maxMarks})</TableCell>
                <TableCell>Grade</TableCell>
                <TableCell>Correction</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading && <TableRow><TableCell colSpan={4}>Loading…</TableCell></TableRow>}
              {!isLoading && !rows.length && <TableRow><TableCell colSpan={4}>No students in this section.</TableCell></TableRow>}
              {rows.map((r) => (
                <TableRow key={r.studentId}>
                  <TableCell>{r.name}</TableCell>
                  <TableCell>
                    {marksEditable ? (
                      <TextField
                        size="small" type="number" sx={{ width: 100 }}
                        slotProps={{ htmlInput: { min: 0, max: exam?.maxMarks, 'aria-label': `Marks for ${r.name}` } }}
                        value={current[r.studentId] ?? ''}
                        disabled={saveMutation.isPending || statusMutation.isPending}
                        onChange={(e) =>
                          setEdited((x) => ({
                            ...x,
                            [r.studentId]: e.target.value === '' ? null : Number(e.target.value),
                          }))
                        }
                      />
                    ) : (
                      (current[r.studentId] ?? '—')
                    )}
                  </TableCell>
                  <TableCell>
                    <Chip size="small" variant="outlined" label={gradeFor(current[r.studentId] ?? null, exam?.maxMarks ?? 100)} />
                  </TableCell>
                  <TableCell>
                    {r.mark?.correctedAt && <Chip size="small" color="info" variant="outlined" label="corrected" />}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="xs" fullWidth>
        <form onSubmit={handleSubmit((v) => createMutation.mutate(v))}>
          <DialogTitle>New exam — {activeYear?.name}</DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            {createMutation.isError && <Alert severity="error">Could not create the exam.</Alert>}
            <TextField label="Exam name" placeholder="e.g. Unit Test 1" error={!!errors.name} helperText={errors.name?.message} {...register('name')} />
            <Controller
              name="maxMarks"
              control={control}
              render={({ field }) => (
                <TextField label="Max marks" type="number" {...field} onChange={(e) => field.onChange(Number(e.target.value))} />
              )}
            />
            <TextField label="Start date" type="date" slotProps={{ inputLabel: { shrink: true } }} error={!!errors.startDate} helperText={errors.startDate?.message} {...register('startDate')} />
            <TextField label="End date" type="date" slotProps={{ inputLabel: { shrink: true } }} error={!!errors.endDate} helperText={errors.endDate?.message} {...register('endDate')} />
            <Typography variant="caption" color="text.secondary">
              Applies to all classes and subjects. Per-class exam scoping can be configured later.
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={createMutation.isPending}>Create</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  )
}
