import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Grid,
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
import DownloadIcon from '@mui/icons-material/Download'
import { localDateKey } from '@/shared/lib/dates'
import { getStudentAttendance } from '@/modules/attendance/api'
import { listClasses, listSections } from '@/modules/academics/api'
import { listStudents } from '@/modules/students/api'
import { listInvoices, listFeeHeads } from '@/modules/fees/api'
import { listApplications } from '@/modules/admissions/api'
import { usePermission } from '@/shared/rbac/usePermission'
import { logAudit } from '@/shared/audit/auditLog'
import { useAuth } from '@/modules/auth/AuthContext'
import { STATUS_LABELS } from '@/modules/admissions/types'

function toCsv(rows: Array<Record<string, string | number>>): string {
  if (!rows.length) return ''
  const cols = Object.keys(rows[0])
  const esc = (v: string | number) => {
    const value = typeof v === 'string' && /^\s*[=+@-]/.test(v) ? `'${v}` : String(v)
    return `"${value.replace(/"/g, '""')}"`
  }
  return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n')
}

function downloadCsv(name: string, csv: string) {
  const blob = new Blob([csv], { type: 'text/csv' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

// Essential reports per PRD §3.17.
export function ReportsPage() {
  const { can } = usePermission()
  const { user } = useAuth()
  const canExport = can('reports:write')
  const [classId, setClassId] = useState('')
  const [sectionId, setSectionId] = useState('')
  const [date, setDate] = useState(localDateKey)
  const [report, setReport] = useState<'dues' | 'students' | 'admissions' | 'attendance' | null>(null)

  const { data: classes = [] } = useQuery({ queryKey: ['classes-all'], queryFn: () => listClasses() })
  const { data: sections = [] } = useQuery({ queryKey: ['sections'], queryFn: () => listSections() })
  const { data: heads = [] } = useQuery({ queryKey: ['fee-heads'], queryFn: listFeeHeads, enabled: report === 'dues' && can('fees:read') })
  const studentQuery = useQuery({
    queryKey: ['students-report', classId, sectionId],
    queryFn: () => listStudents({ classId: classId || undefined, sectionId: sectionId || undefined }),
    enabled: can('students:directory') && (report === 'students' || report === 'dues'),
  })
  const invoiceQuery = useQuery({
    queryKey: ['invoices-report'],
    queryFn: () => listInvoices(),
    enabled: report === 'dues' && can('fees:read'),
  })
  const applicationQuery = useQuery({
    queryKey: ['applications-report', classId],
    queryFn: () => listApplications({ classId: classId || undefined }),
    enabled: report === 'admissions' && can('admissions:read'),
  })

  const attendanceReady = Boolean(classId && sectionId && date)
  const attendanceQuery = useQuery({
    queryKey: ['attendance', classId, sectionId, date],
    queryFn: () => getStudentAttendance(classId, sectionId, date),
    enabled: report === 'attendance' && attendanceReady && can('attendance:read'),
  })

  const students = studentQuery.data ?? []
  const invoices = invoiceQuery.data ?? []
  const applications = applicationQuery.data ?? []
  const loading = report === 'dues' ? studentQuery.isLoading || invoiceQuery.isLoading : report === 'students' ? studentQuery.isLoading : report === 'attendance' ? attendanceQuery.isLoading : applicationQuery.isLoading
  const error = report === 'dues' ? studentQuery.isError || invoiceQuery.isError : report === 'students' ? studentQuery.isError : report === 'attendance' ? attendanceQuery.isError : applicationQuery.isError
  const retry = () => {
    if (report === 'dues' || report === 'students') void studentQuery.refetch()
    if (report === 'dues') void invoiceQuery.refetch()
    if (report === 'admissions') void applicationQuery.refetch()
    if (report === 'attendance') void attendanceQuery.refetch()
  }
  const filteredIds = new Set(students.map((student) => student.id))
  const className = (id: string) => classes.find((c) => c.id === id)?.name ?? id
  const headName = (id: string) => heads.find((h) => h.id === id)?.name ?? id
  const studentName = (id: string) => {
    const s = students.find((s) => s.id === id)
    return s ? `${s.firstName} ${s.lastName}` : id
  }

  const duesRows = invoices
    .filter((i) => i.amount > i.paidAmount && (!(classId || sectionId) || filteredIds.has(i.studentId)))
    .map((i) => ({
      invoice: i.id,
      student: studentName(i.studentId),
      feeHead: headName(i.feeHeadId),
      installment: i.installmentLabel,
      amount: i.amount,
      paid: i.paidAmount,
      due: i.amount - i.paidAmount,
      dueDate: i.dueDate,
      status: i.status,
    }))

  const studentRows = students.map((s) => ({
    admissionNumber: s.admissionNumber,
    name: `${s.firstName} ${s.lastName}`,
    gender: s.gender,
    class: className(s.enrollment?.classId ?? ''),
    section: sections.find((item) => item.id === s.enrollment?.sectionId)?.name ?? '',
    roll: s.enrollment?.rollNumber ?? '',
    status: s.status,
  }))

  const admissionRows = applications.map((a) => ({
    id: a.id,
    student: `${a.studentFirstName} ${a.studentLastName}`,
    class: className(a.applyingForClassId),
    source: a.source,
    status: STATUS_LABELS[a.status],
    guardian: a.guardianName,
    phone: a.guardianPhone,
    created: a.createdAt,
  }))

  const attendanceRows = (attendanceQuery.data ?? []).map((row) => ({
    studentId: row.studentId,
    name: row.name,
    class: className(classId),
    section: sections.find((item) => item.id === sectionId)?.name ?? sectionId,
    date,
    status: row.record?.status ?? 'Unmarked',
    markedBy: row.record?.markedBy ?? '',
  }))
  const rows = report === 'dues' ? duesRows : report === 'students' ? studentRows : report === 'attendance' ? attendanceRows : admissionRows
  const totalDue = duesRows.reduce((s, r) => s + r.due, 0)

  return (
    <Box>
      <Typography variant="h4" gutterBottom>Reports & Exports</Typography>

      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 6, md: 3 }}>
          <TextField size="small" select fullWidth label="Class" value={classId}
            onChange={(e) => { setClassId(e.target.value); setSectionId('') }}>
            <MenuItem value="">All classes</MenuItem>
            {classes.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <TextField size="small" select fullWidth label="Section" value={sectionId} disabled={!classId || report === 'admissions'}
            onChange={(e) => setSectionId(e.target.value)}>
            <MenuItem value="">All sections</MenuItem>
            {sections.filter((s) => s.classId === classId).map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
          </TextField>
        </Grid>
        {report === 'attendance' && (
          <Grid size={{ xs: 12, md: 3 }}>
            <TextField size="small" type="date" fullWidth label="Attendance date" value={date}
              onChange={(event) => setDate(event.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
          </Grid>
        )}
      </Grid>

      <Grid container spacing={2} sx={{ mb: 3 }}>
        {([
          { key: 'dues' as const, title: 'Fee dues & outstanding', desc: 'Unpaid balances by student', available: can('fees:read') && can('students:directory') },
          { key: 'students' as const, title: 'Student list', desc: 'Students by class and section', available: can('students:directory') },
          { key: 'attendance' as const, title: 'Student attendance', desc: 'Daily attendance by class and section', available: can('attendance:read') },
          { key: 'admissions' as const, title: 'Admissions pipeline', desc: 'Applications by class, status and source', available: can('admissions:read') },
        ]).filter((item) => item.available).map((r) => (
          <Grid key={r.key} size={{ xs: 12, sm: 6, xl: 3 }}>
            <Card variant="outlined">
              <CardContent>
                <Typography variant="h6">{r.title}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{r.desc}</Typography>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button size="small" variant={report === r.key ? 'contained' : 'outlined'}
                    aria-pressed={report === r.key} onClick={() => {
                      if (r.key === 'admissions') setSectionId('')
                      setReport(r.key)
                    }}>View report</Button>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {report && loading && <Alert severity="info" sx={{ mb: 2 }}>Loading report…</Alert>}
      {report && error && <Alert severity="error" sx={{ mb: 2 }} action={<Button onClick={retry}>Retry</Button>}>Could not load the report.</Alert>}
      {report === 'attendance' && !attendanceReady && <Alert severity="info" sx={{ mb: 2 }}>Choose a class, section and date.</Alert>}
      {report && (report !== 'attendance' || attendanceReady) && !loading && !error && !rows.length && <Alert severity="info" sx={{ mb: 2 }}>No records match these filters.</Alert>}
      {report && !loading && !error && rows.length > 0 && canExport && (
        <Button variant="outlined" startIcon={<DownloadIcon />} sx={{ mb: 2 }} onClick={() => {
          downloadCsv(`${report}-report.csv`, toCsv(rows))
          logAudit('report.export', report, `Exported ${rows.length} rows`, user?.displayName ?? 'Staff')
        }}>Download CSV</Button>
      )}

      {report === 'dues' && !loading && !error && rows.length > 0 && (
        <TableContainer component={Paper}>
          <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between' }}>
            <Typography variant="h6">Fee dues</Typography>
            <Typography variant="h6" color="error.main">Total outstanding: ₹{totalDue.toLocaleString('en-IN')}</Typography>
          </Box>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Invoice</TableCell><TableCell>Student</TableCell><TableCell>Fee</TableCell>
                <TableCell align="right">Due</TableCell><TableCell>Due date</TableCell><TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {duesRows.map((r) => (
                <TableRow key={r.invoice}>
                  <TableCell>{r.invoice}</TableCell>
                  <TableCell>{r.student}</TableCell>
                  <TableCell>{r.feeHead} · {r.installment}</TableCell>
                  <TableCell align="right">₹{r.due.toLocaleString('en-IN')}</TableCell>
                  <TableCell>{r.dueDate}</TableCell>
                  <TableCell>{r.status}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {report === 'students' && !loading && !error && rows.length > 0 && (
        <TableContainer component={Paper}>
          <Box sx={{ p: 2 }}><Typography variant="h6">Students ({studentRows.length})</Typography></Box>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Admission No.</TableCell><TableCell>Name</TableCell><TableCell>Class</TableCell>
                <TableCell>Section</TableCell><TableCell>Roll</TableCell><TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {studentRows.map((r) => (
                <TableRow key={r.admissionNumber}>
                  <TableCell>{r.admissionNumber}</TableCell>
                  <TableCell>{r.name}</TableCell>
                  <TableCell>{r.class}</TableCell>
                  <TableCell>{r.section}</TableCell><TableCell>{r.roll}</TableCell>
                  <TableCell>{r.status}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {report === 'attendance' && !loading && !error && attendanceRows.length > 0 && (
        <TableContainer component={Paper}>
          <Box sx={{ p: 2 }}><Typography variant="h6">Student attendance ({attendanceRows.length})</Typography></Box>
          <Table size="small">
            <TableHead><TableRow>
              <TableCell>Student</TableCell><TableCell>Date</TableCell><TableCell>Status</TableCell><TableCell>Marked by</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {attendanceRows.map((row) => <TableRow key={row.studentId}>
                <TableCell>{row.name}</TableCell><TableCell>{row.date}</TableCell><TableCell>{row.status}</TableCell><TableCell>{row.markedBy || '—'}</TableCell>
              </TableRow>)}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {report === 'admissions' && !loading && !error && rows.length > 0 && (
        <TableContainer component={Paper}>
          <Box sx={{ p: 2 }}><Typography variant="h6">Admissions ({admissionRows.length})</Typography></Box>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>ID</TableCell><TableCell>Student</TableCell><TableCell>Class</TableCell>
                <TableCell>Source</TableCell><TableCell>Status</TableCell><TableCell>Guardian</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {admissionRows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.id}</TableCell>
                  <TableCell>{r.student}</TableCell>
                  <TableCell>{r.class}</TableCell>
                  <TableCell>{r.source}</TableCell>
                  <TableCell>{r.status}</TableCell>
                  <TableCell>{r.guardian}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  )
}
