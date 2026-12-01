import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  Box,
  Button,
  Chip,
  MenuItem,
  Paper,
  TableContainer,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import SaveIcon from '@mui/icons-material/Save'
import { useAuth } from '@/modules/auth/AuthContext'
import { usePermission } from '@/shared/rbac/usePermission'
import { listClasses, listSections } from '@/modules/academics/api'
import { listStaff } from '@/modules/staff/api'
import {
  decideLeaveRequest,
  getStaffAttendance,
  getStudentAttendance,
  listLeaveRequests,
  markStaffAttendance,
  markStudentAttendance,
} from './api'
import type { AttendanceStatus } from './types'

import { localDateKey } from '@/shared/lib/dates'

function StatusPicker({
  value,
  onChange,
  disabled,
}: {
  value: AttendanceStatus | null
  disabled: boolean
  onChange: (s: AttendanceStatus) => void
}) {
  return (
    <ToggleButtonGroup
      size="small"
      exclusive
      disabled={disabled}
      value={value}
      onChange={(_, v) => v && onChange(v)}
    >
      <ToggleButton value="present" aria-label="Present" color="success">P</ToggleButton>
      <ToggleButton value="absent" aria-label="Absent" color="error">A</ToggleButton>
      <ToggleButton value="late" aria-label="Late" color="warning">L</ToggleButton>
    </ToggleButtonGroup>
  )
}

function StudentAttendanceTab() {
  const { user } = useAuth()
  const { can } = usePermission()
  const queryClient = useQueryClient()
  const [classId, setClassId] = useState('')
  const [sectionId, setSectionId] = useState('')
  const [date, setDate] = useState(localDateKey)
  const [edited, setEdited] = useState<Record<string, AttendanceStatus>>({})
  const [saved, setSaved] = useState(false)

  const { data: classes = [] } = useQuery({ queryKey: ['classes-all'], queryFn: () => listClasses() })
  const { data: sections = [] } = useQuery({ queryKey: ['sections'], queryFn: () => listSections() })
  const filteredSections = sections.filter((s) => s.classId === classId)

  const { data: rows = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['attendance', classId, sectionId, date],
    queryFn: () => getStudentAttendance(classId, sectionId, date),
    enabled: !!classId && !!sectionId && !!date,
  })

  const statuses = useMemo(() => {
    const m: Record<string, AttendanceStatus> = {}
    for (const r of rows) if (r.record) m[r.studentId] = r.record.status
    return { ...m, ...edited }
  }, [rows, edited])

  const changedRows = rows.flatMap((row) => {
    const status = edited[row.studentId]
    return status && status !== row.record?.status ? [{ studentId: row.studentId, date, status }] : []
  })

  const saveMutation = useMutation({
    mutationFn: () =>
      markStudentAttendance(
        changedRows,
        user?.displayName ?? 'admin',
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['attendance'] })
      setEdited({})
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    },
  })

  const canWrite = can('attendance:write')
  const hasCorrections = rows.some((r) => r.record?.correctedAt)

  return (
    <Box>
      <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <TextField size="small" select label="Class" value={classId} disabled={saveMutation.isPending} sx={{ minWidth: 150 }}
          onChange={(e) => { setClassId(e.target.value); setSectionId(''); setEdited({}) }}>
          {classes.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
        </TextField>
        <TextField size="small" select label="Section" value={sectionId} sx={{ minWidth: 120 }} disabled={!classId || saveMutation.isPending}
          onChange={(e) => { setSectionId(e.target.value); setEdited({}) }}>
          {filteredSections.map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
        </TextField>
        <TextField size="small" label="Date" type="date" value={date} disabled={saveMutation.isPending} onChange={(e) => { setDate(e.target.value); setEdited({}); setSaved(false) }}
          slotProps={{ inputLabel: { shrink: true } }} />
        {canWrite && rows.length > 0 && !isError && (
          <>
            <Button variant="outlined" disabled={saveMutation.isPending || rows.every((row) => statuses[row.studentId])}
              onClick={() => setEdited((previous) => ({
                ...previous,
                ...Object.fromEntries(rows.filter((row) => !statuses[row.studentId]).map((row) => [row.studentId, 'present'])),
              }))}>Mark unmarked present</Button>
            <Button variant="contained" startIcon={<SaveIcon />} onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending || !changedRows.length}>
              {saveMutation.isPending ? 'Saving…' : 'Save attendance'}
            </Button>
          </>
        )}
      </Box>

      {isError && <Alert severity="error" sx={{ mb: 2 }} action={<Button onClick={() => void refetch()}>Retry</Button>}>Could not load attendance.</Alert>}
      {saveMutation.isError && <Alert severity="error" sx={{ mb: 2 }}>Could not save attendance. Your changes are still here.</Alert>}
      {saved && <Alert severity="success" sx={{ mb: 2 }}>Attendance saved.</Alert>}
      {hasCorrections && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Rows marked as corrected were updated after the initial entry.
        </Alert>
      )}

      {!sectionId && <Alert severity="info">Choose a class and section to view attendance.</Alert>}
      {sectionId && date && !isError && (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Student</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Marked by</TableCell>
                <TableCell>Note</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading && <TableRow><TableCell colSpan={4}>Loading…</TableCell></TableRow>}
              {!isLoading && !rows.length && <TableRow><TableCell colSpan={4}>No active students in this section.</TableCell></TableRow>}
              {rows.map((r) => (
                <TableRow key={r.studentId}>
                  <TableCell>{r.name}</TableCell>
                  <TableCell>
                    {canWrite ? (
                      <StatusPicker
                        value={statuses[r.studentId] ?? null}
                        disabled={saveMutation.isPending}
                        onChange={(s) => setEdited((e) => ({ ...e, [r.studentId]: s }))}
                      />
                    ) : (
                      <Chip size="small" label={statuses[r.studentId] ?? 'not marked'} />
                    )}
                  </TableCell>
                  <TableCell>{r.record?.markedBy ?? '—'}</TableCell>
                  <TableCell>
                    {r.record?.correctedAt && (
                      <Chip size="small" color="info" label={`corrected · ${r.record.correctionNote}`} variant="outlined" />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  )
}

function StaffAttendanceTab() {
  const { can } = usePermission()
  const queryClient = useQueryClient()
  const [date, setDate] = useState(localDateKey)

  const { data: staff = [] } = useQuery({ queryKey: ['staff', '', '', false], queryFn: () => listStaff() })
  const { data: records = [] } = useQuery({
    queryKey: ['staff-attendance', date],
    queryFn: () => getStaffAttendance(date),
  })

  const markMutation = useMutation({
    mutationFn: ({ staffId, status }: { staffId: string; status: AttendanceStatus | 'on_leave' }) =>
      markStaffAttendance(staffId, date, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['staff-attendance'] }),
  })

  const statusOf = (id: string) => records.find((r) => r.staffId === id)?.status ?? null
  const canWrite = can('attendance:staff')

  return (
    <Box>
      <TextField size="small" label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)}
        slotProps={{ inputLabel: { shrink: true } }} sx={{ mb: 2 }} />
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Staff</TableCell>
              <TableCell>Designation</TableCell>
              <TableCell>Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {staff.map((s) => (
              <TableRow key={s.id}>
                <TableCell>{s.firstName} {s.lastName}</TableCell>
                <TableCell>{s.designation}</TableCell>
                <TableCell>
                  {canWrite ? (
                    <ToggleButtonGroup
                      size="small" exclusive
                      value={statusOf(s.id)}
                      onChange={(_, v) => v && markMutation.mutate({ staffId: s.id, status: v })}
                    >
                      <ToggleButton value="present" aria-label="Present" color="success">P</ToggleButton>
                      <ToggleButton value="absent" aria-label="Absent" color="error">A</ToggleButton>
                      <ToggleButton value="late" aria-label="Late" color="warning">L</ToggleButton>
                      <ToggleButton value="on_leave" color="info">OL</ToggleButton>
                    </ToggleButtonGroup>
                  ) : (
                    <Chip size="small" label={statusOf(s.id) ?? 'not marked'} />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  )
}

function LeaveTab() {
  const { user } = useAuth()
  const { can } = usePermission()
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState('')

  const { data: leaves = [] } = useQuery({
    queryKey: ['leave', filter],
    queryFn: () => listLeaveRequests((filter || undefined) as 'pending' | 'approved' | 'rejected' | undefined),
  })
  const { data: staff = [] } = useQuery({ queryKey: ['staff', '', '', false], queryFn: () => listStaff() })

  const decideMutation = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'approved' | 'rejected' }) =>
      decideLeaveRequest(id, decision, user?.displayName ?? 'admin'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leave'] })
      queryClient.invalidateQueries({ queryKey: ['staff-attendance'] })
    },
  })

  const staffName = (id: string) => {
    const s = staff.find((s) => s.id === id)
    return s ? `${s.firstName} ${s.lastName}` : id
  }

  return (
    <Box>
      <TextField size="small" select label="Status" value={filter} onChange={(e) => setFilter(e.target.value)} sx={{ minWidth: 150, mb: 2 }}>
        <MenuItem value="">All</MenuItem>
        {['pending', 'approved', 'rejected'].map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
      </TextField>
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Staff</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Dates</TableCell>
              <TableCell>Reason</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Decided by</TableCell>
              {can('attendance:leave') && <TableCell align="right">Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {!leaves.length && <TableRow><TableCell colSpan={7}>No leave requests.</TableCell></TableRow>}
            {leaves.map((l) => (
              <TableRow key={l.id}>
                <TableCell>{staffName(l.staffId)}</TableCell>
                <TableCell sx={{ textTransform: 'capitalize' }}>{l.type.replace('_', ' ')}</TableCell>
                <TableCell>{l.fromDate} → {l.toDate}</TableCell>
                <TableCell>{l.reason}</TableCell>
                <TableCell>
                  <Chip size="small" label={l.status}
                    color={l.status === 'approved' ? 'success' : l.status === 'rejected' ? 'error' : 'warning'} />
                </TableCell>
                <TableCell>{l.decidedBy ?? '—'}</TableCell>
                {can('attendance:leave') && (
                  <TableCell align="right">
                    {l.status === 'pending' && (
                      <>
                        <Button size="small" color="success" onClick={() => decideMutation.mutate({ id: l.id, decision: 'approved' })}>Approve</Button>
                        <Button size="small" color="error" onClick={() => decideMutation.mutate({ id: l.id, decision: 'rejected' })}>Reject</Button>
                      </>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  )
}

export function AttendancePage() {
  const { can } = usePermission()
  const [params, setParams] = useSearchParams()
  const tabs = [
    { value: 'students', label: 'Student attendance' },
    ...(can('attendance:staff') ? [{ value: 'staff', label: 'Staff attendance' }] : []),
    ...(can('attendance:leave') ? [{ value: 'leave', label: 'Leave requests' }] : []),
  ]
  const tab = tabs.find((item) => item.value === params.get('tab'))?.value ?? 'students'
  return (
    <Box>
      <Typography variant="h4" component="h1" gutterBottom>Attendance</Typography>
      <Tabs aria-label="Attendance views" value={tab} onChange={(_, value: string) => setParams({ tab: value })} sx={{ mb: 3 }}>
        {tabs.map((item) => <Tab key={item.value} value={item.value} label={item.label} />)}
      </Tabs>
      {tab === 'students' && <StudentAttendanceTab />}
      {tab === 'staff' && <StaffAttendanceTab />}
      {tab === 'leave' && <LeaveTab />}
    </Box>
  )
}
