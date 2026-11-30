import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Box,
  Chip,
  IconButton,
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
import RefreshIcon from '@mui/icons-material/Refresh'
import { useState } from 'react'
import { usePermission } from '@/shared/rbac/usePermission'
import { listStudents } from '@/modules/students/api'
import { listPayments, syncGatewayStatus } from './api'
import type { Payment } from './types'

const GATEWAY_COLORS: Record<Payment['gatewayStatus'], 'default' | 'success' | 'warning' | 'error'> = {
  captured: 'success',
  pending: 'warning',
  failed: 'error',
  not_applicable: 'default',
}

export function TransactionsTab() {
  const queryClient = useQueryClient()
  const { can } = usePermission()
  const [method, setMethod] = useState('')
  const [gateway, setGateway] = useState('')

  const { data: students = [] } = useQuery({ queryKey: ['students-all'], queryFn: () => listStudents() })
  const { data: payments = [], isLoading } = useQuery({ queryKey: ['payments'], queryFn: () => listPayments() })

  const syncMutation = useMutation({
    mutationFn: syncGatewayStatus,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['payments'] }),
        queryClient.invalidateQueries({ queryKey: ['invoices'] }),
        queryClient.invalidateQueries({ queryKey: ['invoices-report'] }),
      ])
    },
  })

  const studentName = (id: string) => {
    const s = students.find((s) => s.id === id)
    return s ? `${s.firstName} ${s.lastName}` : id
  }

  const filtered = payments.filter(
    (p) =>
      (!method || p.method === method) &&
      (!gateway || p.gatewayStatus === gateway),
  )

  const mismatches = payments.filter((p) => p.gatewayStatus === 'pending' || p.gatewayStatus === 'failed')

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        Transactions & reconciliation
      </Typography>
      {mismatches.length > 0 && (
        <Typography variant="body2" color="warning.main" sx={{ mb: 1 }}>
          {mismatches.length} online transaction(s) need attention (pending or failed at gateway).
        </Typography>
      )}
      <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
        <TextField size="small" select label="Method" value={method} onChange={(e) => setMethod(e.target.value)} sx={{ minWidth: 150 }}>
          <MenuItem value="">All methods</MenuItem>
          {['cash', 'cheque', 'upi', 'online'].map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
        </TextField>
        <TextField size="small" select label="Gateway status" value={gateway} onChange={(e) => setGateway(e.target.value)} sx={{ minWidth: 170 }}>
          <MenuItem value="">All statuses</MenuItem>
          {['captured', 'pending', 'failed', 'not_applicable'].map((s) => <MenuItem key={s} value={s}>{s.replace('_', ' ')}</MenuItem>)}
        </TextField>
      </Box>
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Receipt</TableCell>
              <TableCell>Invoice</TableCell>
              <TableCell>Student</TableCell>
              <TableCell align="right">Amount</TableCell>
              <TableCell>Method</TableCell>
              <TableCell>Gateway txn</TableCell>
              <TableCell>Gateway status</TableCell>
              <TableCell>Date</TableCell>
              <TableCell align="right">Sync</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={9}>Loading…</TableCell></TableRow>}
            {filtered.map((p) => (
              <TableRow key={p.id}>
                <TableCell>{p.id}</TableCell>
                <TableCell>{p.invoiceId}</TableCell>
                <TableCell>{studentName(p.studentId)}</TableCell>
                <TableCell align="right">₹{p.amount.toLocaleString('en-IN')}</TableCell>
                <TableCell sx={{ textTransform: 'capitalize' }}>{p.method}</TableCell>
                <TableCell>
                  <Typography variant="caption">{p.gatewayTxnId ?? '—'}</Typography>
                </TableCell>
                <TableCell>
                  <Chip size="small" label={p.gatewayStatus.replace('_', ' ')} color={GATEWAY_COLORS[p.gatewayStatus]} />
                </TableCell>
                <TableCell>{p.paidAt}</TableCell>
                <TableCell align="right">
                  {can('fees:write') && p.gatewayStatus === 'pending' && (
                    <Tooltip title="Fetch latest status from gateway">
                      <IconButton size="small" aria-label={`Sync ${p.id}`} onClick={() => syncMutation.mutate(p.id)} disabled={syncMutation.isPending}>
                        <RefreshIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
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
