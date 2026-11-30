import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Box,
  Button,
  Chip,
  IconButton,
  InputAdornment,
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
import SearchIcon from '@mui/icons-material/Search'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import VisibilityIcon from '@mui/icons-material/Visibility'
import { CsvImportDialog } from '@/shared/ui/CsvImportDialog'
import { usePermission } from '@/shared/rbac/usePermission'
import { listClasses, listSections } from '@/modules/academics/api'
import { importStudents, listStudents } from './api'
import { StudentFormDialog } from './StudentFormDialog'
import type { StudentInput } from './types'

const CSV_COLUMNS = [
  'admissionNumber', 'firstName', 'lastName', 'dateOfBirth', 'gender',
  'bloodGroup', 'nationality', 'category',
  'addressLine1', 'addressLine2', 'city', 'state', 'pincode',
  'medicalNotes', 'emergencyContactName', 'emergencyContactPhone',
]

function parseStudentRow(record: Record<string, string>): StudentInput | string {
  for (const col of ['admissionNumber', 'firstName', 'lastName', 'dateOfBirth', 'gender']) {
    if (!record[col]) return `missing value for '${col}'`
  }
  if (!['male', 'female', 'other'].includes(record.gender)) {
    return `invalid gender '${record.gender}' (male|female|other)`
  }
  return {
    admissionNumber: record.admissionNumber,
    firstName: record.firstName,
    lastName: record.lastName,
    dateOfBirth: record.dateOfBirth,
    gender: record.gender as StudentInput['gender'],
    bloodGroup: record.bloodGroup ?? '',
    nationality: record.nationality || 'Indian',
    category: record.category ?? '',
    addressLine1: record.addressLine1 ?? '',
    addressLine2: record.addressLine2 ?? '',
    city: record.city ?? '',
    state: record.state ?? '',
    pincode: record.pincode ?? '',
    medicalNotes: record.medicalNotes ?? '',
    emergencyContactName: record.emergencyContactName ?? '',
    emergencyContactPhone: record.emergencyContactPhone ?? '',
    status: 'active',
  }
}

export function StudentsPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { can } = usePermission()
  const canWrite = can('students:write')

  const [search, setSearch] = useState('')
  const [classId, setClassId] = useState('')
  const [sectionId, setSectionId] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)

  const { data: classes = [] } = useQuery({ queryKey: ['classes-all'], queryFn: () => listClasses() })
  const { data: sections = [] } = useQuery({ queryKey: ['sections'], queryFn: () => listSections() })
  const filteredSections = useMemo(
    () => sections.filter((s) => !classId || s.classId === classId),
    [sections, classId],
  )

  const { data: students = [], isLoading } = useQuery({
    queryKey: ['students', search, classId, sectionId],
    queryFn: () => listStudents({ search, classId: classId || undefined, sectionId: sectionId || undefined }),
  })

  const enrMap = useMemo(() => {
    // mock listStudents already filters by class/section; names resolved client-side
    const cMap = new Map(classes.map((c) => [c.id, c.name]))
    const sMap = new Map(sections.map((s) => [s.id, s.name]))
    return { cMap, sMap }
  }, [classes, sections])

  const importMutation = useMutation({
    mutationFn: importStudents,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['students'] }),
  })

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant="h4">Students</Typography>
        {canWrite && (
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button variant="outlined" startIcon={<UploadFileIcon />} onClick={() => setImportOpen(true)}>
              Import CSV
            </Button>
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => setCreateOpen(true)}>
              New student
            </Button>
          </Box>
        )}
      </Box>

      <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
        <TextField
          size="small"
          placeholder="Search name, admission no…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
        />
        <TextField
          size="small"
          select
          label="Class"
          value={classId}
          onChange={(e) => { setClassId(e.target.value); setSectionId('') }}
          sx={{ minWidth: 150 }}
        >
          <MenuItem value="">All classes</MenuItem>
          {classes.map((c) => (
            <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
          ))}
        </TextField>
        <TextField
          size="small"
          select
          label="Section"
          value={sectionId}
          onChange={(e) => setSectionId(e.target.value)}
          sx={{ minWidth: 120 }}
          disabled={!classId}
        >
          <MenuItem value="">All sections</MenuItem>
          {filteredSections.map((s) => (
            <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>
          ))}
        </TextField>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Admission No.</TableCell>
              <TableCell>Name</TableCell>
              <TableCell>Class</TableCell>
              <TableCell>Gender</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading && (
              <TableRow><TableCell colSpan={6}>Loading…</TableCell></TableRow>
            )}
            {!isLoading && !students.length && (
              <TableRow><TableCell colSpan={6}>No students found.</TableCell></TableRow>
            )}
            {students.map((s) => {
              const enr = s.enrollment
              return (
                <TableRow
                  key={s.id}
                  hover
                  sx={{ cursor: 'pointer' }}
                  onClick={() => navigate(`/students/${s.id}`)}
                >
                  <TableCell>{s.admissionNumber}</TableCell>
                  <TableCell>{s.firstName} {s.lastName}</TableCell>
                  <TableCell>
                    {enr
                      ? `${enrMap.cMap.get(enr.classId) ?? '—'} · ${enrMap.sMap.get(enr.sectionId) ?? '—'}`
                      : '—'}
                  </TableCell>
                  <TableCell sx={{ textTransform: 'capitalize' }}>{s.gender}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={s.status}
                      color={s.status === 'active' ? 'success' : 'default'}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <Tooltip title="View profile">
                      <IconButton
                        size="small"
                        onClick={(e) => { e.stopPropagation(); navigate(`/students/${s.id}`) }}
                      >
                        <VisibilityIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </TableContainer>

      <StudentFormDialog open={createOpen} onClose={() => setCreateOpen(false)} />

      <CsvImportDialog<StudentInput>
        open={importOpen}
        title="Import students from CSV"
        columns={CSV_COLUMNS}
        templateName="student-import-template.csv"
        parseRow={parseStudentRow}
        onImport={async (rows) => (await importMutation.mutateAsync(rows)).imported}
        onClose={() => setImportOpen(false)}
      />
    </Box>
  )
}
