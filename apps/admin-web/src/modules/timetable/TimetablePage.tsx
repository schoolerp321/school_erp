import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  Box,
  Button,
  Chip,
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
import SaveIcon from '@mui/icons-material/Save'
import { usePermission } from '@/shared/rbac/usePermission'
import { listAcademicYears, listClasses, listSections, listSubjects } from '@/modules/academics/api'
import { listStaff } from '@/modules/staff/api'
import { DAYS, getTimetable, PERIODS, saveTimetable, type Timetable } from './api'

export function TimetablePage() {
  const queryClient = useQueryClient()
  const { can } = usePermission()
  const canWrite = can('timetable:write')

  const [classId, setClassId] = useState('')
  const [sectionId, setSectionId] = useState('')
  const [edited, setEdited] = useState<Timetable | null>(null)

  const { data: years = [] } = useQuery({ queryKey: ['academic-years'], queryFn: listAcademicYears })
  const activeYear = years.find((y) => y.isActive)
  const { data: classes = [] } = useQuery({ queryKey: ['classes-all'], queryFn: () => listClasses() })
  const { data: sections = [] } = useQuery({ queryKey: ['sections'], queryFn: () => listSections() })
  const { data: subjects = [] } = useQuery({ queryKey: ['subjects'], queryFn: listSubjects })
  const { data: staff = [] } = useQuery({
    queryKey: ['teachers'],
    queryFn: () => listStaff({ role: 'teacher' }),
  })

  const { data: timetable, isLoading, isError, refetch } = useQuery({
    queryKey: ['timetable', sectionId, activeYear?.id],
    queryFn: () => getTimetable(sectionId, activeYear!.id),
    enabled: !!sectionId && !!activeYear,
  })

  const draft = edited?.sectionId === sectionId && edited.academicYearId === activeYear?.id ? edited : timetable

  const saveMutation = useMutation({
    mutationFn: saveTimetable,
    onSuccess: (result) => {
      queryClient.setQueryData(['timetable', result.sectionId, result.academicYearId], result)
      setEdited(null)
    },
  })

  const resetSelection = () => {
    setEdited(null)
    saveMutation.reset()
  }

  const slotOf = (day: string, period: number) =>
    draft?.slots.find((s) => s.day === day && s.period === period)

  const updateSlot = (day: string, period: number, patch: Partial<{ subjectId: string | null; teacherId: string | null }>) => {
    if (!draft) return
    saveMutation.reset()
    setEdited({
      ...draft,
      slots: draft.slots.map((slot) =>
        slot.day === day && slot.period === period ? { ...slot, ...patch } : slot,
      ),
    })
  }

  const teacherName = (id: string | null) => {
    const t = staff.find((s) => s.id === id)
    return t ? `${t.firstName[0]}. ${t.lastName}` : '—'
  }

  return (
    <Box>
      <Typography variant="h4" gutterBottom>Timetable</Typography>
      <Box sx={{ display: 'flex', gap: 2, mb: 2, alignItems: 'center', flexWrap: 'wrap' }}>
        <TextField size="small" select label="Class" value={classId} disabled={saveMutation.isPending} sx={{ minWidth: 150 }}
          onChange={(e) => { setClassId(e.target.value); setSectionId(''); resetSelection() }}>
          {classes.filter((c) => c.academicYearId === activeYear?.id).map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
        </TextField>
        <TextField size="small" select label="Section" value={sectionId} sx={{ minWidth: 120 }} disabled={!classId || saveMutation.isPending}
          onChange={(e) => { setSectionId(e.target.value); resetSelection() }}>
          {sections.filter((s) => s.classId === classId).map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
        </TextField>
        {draft && (
          <>
            <Chip size="small" label={draft.status} color={draft.status === 'published' ? 'success' : 'default'} />
            {canWrite && (
              <>
                <Button variant="outlined" startIcon={<SaveIcon />} onClick={() => saveMutation.mutate(draft)} disabled={saveMutation.isPending || !edited}>
                  {draft.status === 'published' ? 'Save & publish changes' : 'Save draft'}
                </Button>
                <Button
                  variant="outlined" color="success"
                  onClick={() => saveMutation.mutate({ ...draft, status: 'published' })}
                  disabled={draft.status === 'published' || saveMutation.isPending}
                >
                  Publish
                </Button>
              </>
            )}
          </>
        )}
      </Box>
      {saveMutation.isSuccess && <Alert severity="success" sx={{ mb: 2 }}>Timetable saved.</Alert>}
      {saveMutation.isError && <Alert severity="error" sx={{ mb: 2 }}>{saveMutation.error.message}</Alert>}
      {isError && <Alert severity="error" action={<Button onClick={() => void refetch()}>Retry</Button>}>Could not load the timetable.</Alert>}
      {isLoading && <Typography role="status">Loading timetable…</Typography>}
      {!sectionId && <Alert severity="info">Choose a class and section to view the timetable.</Alert>}
      {draft?.status === 'draft' && !canWrite && <Alert severity="info">This section’s timetable is awaiting publication.</Alert>}

      {draft && (canWrite || draft.status === 'published') && (
        <TableContainer component={Paper}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Period</TableCell>
                {DAYS.map((d) => <TableCell key={d.key}>{d.label}</TableCell>)}
              </TableRow>
            </TableHead>
            <TableBody>
              {PERIODS.map((p) => (
                <TableRow key={p}>
                  <TableCell><strong>{p}</strong></TableCell>
                  {DAYS.map((d) => {
                    const slot = slotOf(d.key, p)
                    return (
                      <TableCell key={d.key} sx={{ minWidth: 160 }}>
                        {canWrite ? (
                          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                            <TextField
                              size="small" select disabled={saveMutation.isPending}
                              slotProps={{ select: { inputProps: { 'aria-label': `${d.label} period ${p} subject` } } }}
                              value={slot?.subjectId ?? ''}
                              onChange={(e) => updateSlot(d.key, p, { subjectId: e.target.value || null })}
                            >
                              <MenuItem value="">—</MenuItem>
                              {subjects.map((s) => <MenuItem key={s.id} value={s.id}>{s.code}</MenuItem>)}
                            </TextField>
                            <TextField
                              size="small" select disabled={saveMutation.isPending}
                              slotProps={{ select: { inputProps: { 'aria-label': `${d.label} period ${p} teacher` } } }}
                              value={slot?.teacherId ?? ''}
                              onChange={(e) => updateSlot(d.key, p, { teacherId: e.target.value || null })}
                            >
                              <MenuItem value="">No teacher</MenuItem>
                              {staff.map((s) => <MenuItem key={s.id} value={s.id}>{s.firstName} {s.lastName}</MenuItem>)}
                            </TextField>
                          </Box>
                        ) : (
                          <>
                            <Typography variant="body2">
                              {subjects.find((s) => s.id === slot?.subjectId)?.code ?? '—'}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              {teacherName(slot?.teacherId ?? null)}
                            </Typography>
                          </>
                        )}
                      </TableCell>
                    )
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  )
}
