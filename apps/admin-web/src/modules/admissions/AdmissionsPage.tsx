import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Alert,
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
import LinkIcon from '@mui/icons-material/Link'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import VisibilityIcon from '@mui/icons-material/Visibility'
import { usePermission } from '@/shared/rbac/usePermission'
import { listClasses } from '@/modules/academics/api'
import { isDuplicate, listApplications } from './api'
import { STATUS_COLORS, STATUS_LABELS, type ApplicationStatus } from './types'

export function AdmissionsPage() {
  const navigate = useNavigate()
  const { can } = usePermission()
  const canWrite = can('admissions:write')

  const [copyStatus, setCopyStatus] = useState<'success' | 'error' | null>(null)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<ApplicationStatus | ''>('')
  const [source, setSource] = useState<'online' | 'offline' | ''>('')
  const [classId, setClassId] = useState('')

  const { data: classes = [] } = useQuery({ queryKey: ['classes-all'], queryFn: () => listClasses() })
  const { data: allApplications = [] } = useQuery({
    queryKey: ['applications'],
    queryFn: () => listApplications(),
  })
  const { data: applications = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['applications', search, status, source, classId],
    queryFn: () =>
      listApplications({
        search,
        status: status || undefined,
        source: source || undefined,
        classId: classId || undefined,
      }),
  })

  const className = (id: string) => classes.find((c) => c.id === id)?.name ?? id

  const counts = allApplications.reduce<Record<string, number>>((acc, a) => {
    acc[a.status] = (acc[a.status] ?? 0) + 1
    return acc
  }, {})

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
        <Typography variant="h4" component="h1">Admissions</Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Tooltip title="Copy the public application link">
            <Button
              variant="outlined"
              startIcon={<LinkIcon />}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(new URL('/apply', window.location.origin).href)
                  setCopyStatus('success')
                } catch {
                  setCopyStatus('error')
                }
              }}
            >
              Copy application link
            </Button>
          </Tooltip>
          {canWrite && (
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => navigate('/admissions/new')}>
              New application
            </Button>
          )}
        </Box>
      </Box>

      {copyStatus && <Alert severity={copyStatus} sx={{ mb: 2 }} onClose={() => setCopyStatus(null)}>
        {copyStatus === 'success' ? 'Application link copied.' : <>Could not copy the link. Open the <a href="/apply">public application form</a>.</>}
      </Alert>}
      {isError && <Alert severity="error" sx={{ mb: 2 }} action={<Button onClick={() => void refetch()}>Retry</Button>}>Could not load applications.</Alert>}

      {/* Status summary */}
      <Box sx={{ display: 'flex', gap: 1, mb: 2, flexWrap: 'wrap' }}>
        {(Object.keys(STATUS_LABELS) as ApplicationStatus[])
          .filter((s) => counts[s])
          .map((s) => (
            <Chip
              key={s}
              label={`${STATUS_LABELS[s]}: ${counts[s]}`}
              color={STATUS_COLORS[s]}
              variant={status === s ? 'filled' : 'outlined'}
              onClick={() => setStatus(status === s ? '' : s)}
            />
          ))}
      </Box>

      <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
        <TextField
          size="small"
          label="Search applications"
          placeholder="ID, student or guardian"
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
          size="small" select label="Status" value={status}
          onChange={(e) => setStatus(e.target.value as ApplicationStatus | '')}
          sx={{ minWidth: 180 }}
        >
          <MenuItem value="">All statuses</MenuItem>
          {(Object.keys(STATUS_LABELS) as ApplicationStatus[]).map((s) => (
            <MenuItem key={s} value={s}>{STATUS_LABELS[s]}</MenuItem>
          ))}
        </TextField>
        <TextField
          size="small" select label="Source" value={source}
          onChange={(e) => setSource(e.target.value as 'online' | 'offline' | '')}
          sx={{ minWidth: 130 }}
        >
          <MenuItem value="">All sources</MenuItem>
          <MenuItem value="online">Online</MenuItem>
          <MenuItem value="offline">Offline</MenuItem>
        </TextField>
        <TextField
          size="small" select label="Class" value={classId}
          onChange={(e) => setClassId(e.target.value)}
          sx={{ minWidth: 150 }}
        >
          <MenuItem value="">All classes</MenuItem>
          {classes.map((c) => (
            <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
          ))}
        </TextField>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Application</TableCell>
              <TableCell>Student</TableCell>
              <TableCell>Applying for</TableCell>
              <TableCell>Guardian</TableCell>
              <TableCell>Source</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={7}>Loading…</TableCell></TableRow>}
            {!isLoading && !isError && !applications.length && (
              <TableRow><TableCell colSpan={7}>No applications found.</TableCell></TableRow>
            )}
            {applications.map((a) => (
              <TableRow
                key={a.id}
                hover
                sx={{ cursor: 'pointer' }}
                onClick={() => navigate(`/admissions/${a.id}`)}
              >
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    {a.id}
                    {isDuplicate(a, allApplications) && (
                      <Tooltip title="Possible duplicate application">
                        <WarningAmberIcon color="warning" fontSize="small" />
                      </Tooltip>
                    )}
                  </Box>
                </TableCell>
                <TableCell>{a.studentFirstName} {a.studentLastName}</TableCell>
                <TableCell>{className(a.applyingForClassId)}</TableCell>
                <TableCell>
                  <Typography variant="body2">{a.guardianName}</Typography>
                  <Typography variant="caption" color="text.secondary">{a.guardianPhone}</Typography>
                </TableCell>
                <TableCell>
                  <Chip size="small" label={a.source} variant="outlined" />
                </TableCell>
                <TableCell>
                  <Chip size="small" label={STATUS_LABELS[a.status]} color={STATUS_COLORS[a.status]} />
                </TableCell>
                <TableCell align="right">
                  <Tooltip title="View">
                    <IconButton size="small" aria-label={`Open application ${a.id}`} onClick={(e) => { e.stopPropagation(); navigate(`/admissions/${a.id}`) }}>
                      <VisibilityIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  )
}
