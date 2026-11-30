import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Box,
  InputAdornment,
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
import SearchIcon from '@mui/icons-material/Search'
import { listAuditLog } from '@/shared/audit/auditLog'

export function AuditLogPage() {
  const [search, setSearch] = useState('')
  const { data: entries = [], isLoading } = useQuery({
    queryKey: ['audit-log', search],
    queryFn: () => listAuditLog({ search }),
  })

  return (
    <Box>
      <Typography variant="h4" gutterBottom>Audit Logs</Typography>
      <Typography variant="body2" color="text.secondary" gutterBottom>
        Sensitive actions recorded per PRD §3.18 — admissions decisions, payments, publishing, imports, account changes.
      </Typography>
      <TextField
        size="small"
        placeholder="Search actor, action, entity…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        sx={{ mb: 2, minWidth: 320 }}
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
      <TableContainer component={Paper}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Time</TableCell>
              <TableCell>Actor</TableCell>
              <TableCell>Action</TableCell>
              <TableCell>Entity</TableCell>
              <TableCell>Detail</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={5}>Loading…</TableCell></TableRow>}
            {!isLoading && !entries.length && <TableRow><TableCell colSpan={5}>No audit entries.</TableCell></TableRow>}
            {entries.map((e) => (
              <TableRow key={e.id}>
                <TableCell>{new Date(e.at).toLocaleString()}</TableCell>
                <TableCell>{e.actor}</TableCell>
                <TableCell><code>{e.action}</code></TableCell>
                <TableCell>{e.entity}</TableCell>
                <TableCell>{e.detail}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  )
}
