import { useState } from 'react'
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
import { useAuth } from '@/modules/auth/AuthContext'
import { usePermission } from '@/shared/rbac/usePermission'
import { listStudents } from '@/modules/students/api'
import { createRefund, listFeeHeads, listInvoices, listPayments, listRefunds, updateRefundStatus } from './api'
import type { Refund, RefundStatus } from './types'

const STATUS_COLORS: Record<RefundStatus, 'default' | 'info' | 'success' | 'error' | 'warning'> = {
  initiated: 'info',
  approved: 'warning',
  processed: 'success',
  rejected: 'error',
}

const schema = z.object({
  paymentId: z.string().min(1, 'Select a payment'),
  amount: z.number().min(1, 'Amount must be positive'),
  reason: z.string().min(3, 'Reason is required'),
})
type FormValues = z.infer<typeof schema>

export function RefundsTab() {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const { can } = usePermission()
  const canWrite = can('fees:write')
  const canApprove = can('fees:approve_refunds')
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { data: refunds = [], isLoading } = useQuery({ queryKey: ['refunds'], queryFn: listRefunds })
  const { data: payments = [] } = useQuery({ queryKey: ['payments'], queryFn: () => listPayments() })
  const { data: invoices = [] } = useQuery({ queryKey: ['invoices', 'refunds'], queryFn: () => listInvoices() })
  const { data: heads = [] } = useQuery({ queryKey: ['fee-heads'], queryFn: listFeeHeads })
  const { data: students = [] } = useQuery({ queryKey: ['students-all'], queryFn: () => listStudents() })

  const studentName = (id: string) => {
    const s = students.find((s) => s.id === id)
    return s ? `${s.firstName} ${s.lastName}` : id
  }

  const remainingByPayment = new Map(payments.map((p) => {
    const invoice = invoices.find((item) => item.id === p.invoiceId)
    const head = heads.find((item) => item.id === invoice?.feeHeadId)
    const confirmed = p.gatewayStatus === 'captured' || p.gatewayStatus === 'not_applicable'
    const reserved = refunds
      .filter((refund) => refund.paymentId === p.id && (refund.status === 'approved' || refund.status === 'initiated'))
      .reduce((total, refund) => total + refund.amount, 0)
    return [p.id, confirmed && head?.isRefundable ? p.amount - p.refundedAmount - reserved : 0]
  }))
  const refundablePayments = payments.filter((p) => (remainingByPayment.get(p.id) ?? 0) > 0)

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['refunds'] })
    queryClient.invalidateQueries({ queryKey: ['payments'] })
    queryClient.invalidateQueries({ queryKey: ['invoices'] })
  }

  const createMutation = useMutation({
    mutationFn: (v: FormValues) =>
      createRefund({ ...v, requestedBy: user?.displayName ?? 'staff' }),
    onSuccess: () => { invalidate(); setOpen(false); setError(null) },
    onError: (e: Error) => setError(e.message),
  })

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: RefundStatus }) =>
      updateRefundStatus(id, status, user?.displayName ?? 'admin'),
    onSuccess: invalidate,
  })

  const { register, control, handleSubmit, reset, watch, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
  })
  const watchedPayment = watch('paymentId')
  const selected = payments.find((p) => p.id === watchedPayment)

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant="h6">Refunds</Typography>
        {canWrite && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => { setError(null); reset({ paymentId: '', amount: 0, reason: '' }); setOpen(true) }}>
            New refund
          </Button>
        )}
      </Box>
      {statusMutation.isError && <Alert severity="error" sx={{ mb: 2 }}>Could not update the refund. Refresh and review its status.</Alert>}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Refund ID</TableCell>
              <TableCell>Receipt</TableCell>
              <TableCell>Student</TableCell>
              <TableCell align="right">Amount</TableCell>
              <TableCell>Reason</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Requested by</TableCell>
              {canApprove && <TableCell align="right">Actions</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={8}>Loading…</TableCell></TableRow>}
            {!isLoading && !refunds.length && (
              <TableRow><TableCell colSpan={8}>No refunds yet.</TableCell></TableRow>
            )}
            {refunds.map((r: Refund) => {
              const p = payments.find((p) => p.id === r.paymentId)
              return (
                <TableRow key={r.id}>
                  <TableCell>{r.id}</TableCell>
                  <TableCell>{r.paymentId}</TableCell>
                  <TableCell>{p ? studentName(p.studentId) : '—'}</TableCell>
                  <TableCell align="right">₹{r.amount.toLocaleString('en-IN')}</TableCell>
                  <TableCell>{r.reason}</TableCell>
                  <TableCell><Chip size="small" label={r.status} color={STATUS_COLORS[r.status]} /></TableCell>
                  <TableCell>{r.requestedBy}</TableCell>
                  {canApprove && (
                    <TableCell align="right">
                      {r.status === 'initiated' && (
                        <>
                          <Button size="small" disabled={statusMutation.isPending} onClick={() => statusMutation.mutate({ id: r.id, status: 'approved' })}>Approve</Button>
                          <Button size="small" color="error" disabled={statusMutation.isPending} onClick={() => statusMutation.mutate({ id: r.id, status: 'rejected' })}>Reject</Button>
                        </>
                      )}
                      {r.status === 'approved' && (
                        <Button size="small" variant="contained" disabled={statusMutation.isPending} onClick={() => statusMutation.mutate({ id: r.id, status: 'processed' })}>
                          Mark processed
                        </Button>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="xs" fullWidth>
        <form onSubmit={handleSubmit((v) => createMutation.mutate(v))}>
          <DialogTitle>New refund</DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <Controller
              name="paymentId"
              control={control}
              render={({ field }) => (
                <TextField select label="Payment (receipt)" error={!!errors.paymentId} {...field}>
                  {refundablePayments.map((p) => (
                    <MenuItem key={p.id} value={p.id}>
                      {p.id} — {studentName(p.studentId)} — ₹{remainingByPayment.get(p.id)?.toLocaleString('en-IN')} refundable
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />
            <TextField
              label="Amount" type="number"
              helperText={selected ? `Max refundable: ₹${remainingByPayment.get(selected.id)?.toLocaleString('en-IN')}` : errors.amount?.message}
              error={!!errors.amount}
              {...register('amount', { valueAsNumber: true })}
            />
            <TextField
              label="Reason" multiline rows={2}
              error={!!errors.reason} helperText={errors.reason?.message}
              {...register('reason')}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={createMutation.isPending}>Initiate refund</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  )
}
