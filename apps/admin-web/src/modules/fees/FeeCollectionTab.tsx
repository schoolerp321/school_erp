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
import { usePermission } from '@/shared/rbac/usePermission'
import { useAuth } from '@/modules/auth/AuthContext'
import { listStudents } from '@/modules/students/api'
import { listFeeHeads, listInvoices, recordPayment } from './api'
import type { Invoice, PaymentMethod } from './types'

const STATUS_COLORS: Record<Invoice['status'], 'default' | 'warning' | 'error' | 'success' | 'info'> = {
  pending: 'warning',
  overdue: 'error',
  partially_paid: 'info',
  paid: 'success',
}

const paySchema = z.object({
  amount: z.number().min(1, 'Amount must be positive'),
  method: z.enum(['cash', 'online', 'cheque', 'upi']),
})
type PayValues = z.infer<typeof paySchema>

export function FeeCollectionTab() {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const { can } = usePermission()
  const [studentId, setStudentId] = useState('')
  const [paying, setPaying] = useState<Invoice | null>(null)
  const [receipt, setReceipt] = useState<string | null>(null)
  const [payError, setPayError] = useState<string | null>(null)

  const { data: students = [] } = useQuery({ queryKey: ['students-all'], queryFn: () => listStudents() })
  const { data: heads = [] } = useQuery({ queryKey: ['fee-heads'], queryFn: listFeeHeads })
  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ['invoices', studentId],
    queryFn: () => listInvoices({ studentId }),
    enabled: !!studentId,
  })
  const { data: allDues = [] } = useQuery({
    queryKey: ['invoices', 'dues'],
    queryFn: () => listInvoices({ status: 'overdue' }),
  })

  const payMutation = useMutation({
    mutationFn: (v: PayValues) =>
      recordPayment({ invoiceId: paying!.id, studentId: paying!.studentId, amount: v.amount, method: v.method as PaymentMethod, receivedBy: user?.displayName ?? 'staff' }),
    onSuccess: (p) => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] })
      queryClient.invalidateQueries({ queryKey: ['payments'] })
      queryClient.invalidateQueries({ queryKey: ['invoices-report'] })
      setPaying(null)
      setReceipt(p.id)
    },
    onError: (e: Error) => setPayError(e.message),
  })

  const { register, control, handleSubmit, reset, formState: { errors } } = useForm<PayValues>({
    resolver: zodResolver(paySchema),
  })

  const headName = (id: string) => heads.find((h) => h.id === id)?.name ?? id
  const studentName = (id: string) => {
    const s = students.find((s) => s.id === id)
    return s ? `${s.firstName} ${s.lastName}` : id
  }

  return (
    <Box>
      {receipt && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setReceipt(null)}>
          Payment recorded — receipt <strong>{receipt}</strong> generated.
        </Alert>
      )}
      <TextField
        select
        label="Select student"
        value={studentId}
        onChange={(e) => setStudentId(e.target.value)}
        sx={{ width: '100%', maxWidth: 360, mb: 2 }}
      >
        <MenuItem value="">Choose a student…</MenuItem>
        {students.map((s) => (
          <MenuItem key={s.id} value={s.id}>
            {s.firstName} {s.lastName} ({s.admissionNumber})
          </MenuItem>
        ))}
      </TextField>

      {!studentId && allDues.length > 0 && (
        <>
          <Typography variant="h6" gutterBottom>Overdue dues — all students</Typography>
          <TableContainer component={Paper} sx={{ mb: 3 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Student</TableCell>
                  <TableCell>Fee</TableCell>
                  <TableCell align="right">Due</TableCell>
                  <TableCell>Due date</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {allDues.slice(0, 15).map((i) => (
                  <TableRow key={i.id}>
                    <TableCell>{studentName(i.studentId)}</TableCell>
                    <TableCell>{headName(i.feeHeadId)} · {i.installmentLabel}</TableCell>
                    <TableCell align="right">₹{(i.amount - i.paidAmount).toLocaleString('en-IN')}</TableCell>
                    <TableCell>{i.dueDate}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}

      {studentId && (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Invoice</TableCell>
                <TableCell>Fee head</TableCell>
                <TableCell>Installment</TableCell>
                <TableCell align="right">Amount</TableCell>
                <TableCell align="right">Paid</TableCell>
                <TableCell>Due date</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Collect</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading && <TableRow><TableCell colSpan={8}>Loading…</TableCell></TableRow>}
              {!isLoading && !invoices.length && (
                <TableRow><TableCell colSpan={8}>No fee invoices for this student.</TableCell></TableRow>
              )}
              {invoices.map((i) => (
                <TableRow key={i.id}>
                  <TableCell>{i.id}</TableCell>
                  <TableCell>{headName(i.feeHeadId)}</TableCell>
                  <TableCell>{i.installmentLabel}</TableCell>
                  <TableCell align="right">₹{i.amount.toLocaleString('en-IN')}</TableCell>
                  <TableCell align="right">₹{i.paidAmount.toLocaleString('en-IN')}</TableCell>
                  <TableCell>{i.dueDate}</TableCell>
                  <TableCell><Chip size="small" label={i.status.replace('_', ' ')} color={STATUS_COLORS[i.status]} /></TableCell>
                  <TableCell align="right">
                    {can('fees:write') && i.status !== 'paid' && (
                      <Button size="small" variant="outlined" onClick={() => { setPayError(null); reset({ amount: i.amount - i.paidAmount, method: 'cash' }); setPaying(i) }}>
                        Collect
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Dialog open={!!paying} onClose={() => setPaying(null)} maxWidth="xs" fullWidth>
        <form onSubmit={handleSubmit((v) => payMutation.mutate(v))}>
          <DialogTitle>
            Collect fee — {paying && `${headName(paying.feeHeadId)} · ${paying.installmentLabel}`}
          </DialogTitle>
          <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            {payError && <Alert severity="error">{payError}</Alert>}
            <Typography variant="body2" color="text.secondary">
              Remaining due: ₹{paying ? (paying.amount - paying.paidAmount).toLocaleString('en-IN') : 0}
            </Typography>
            <TextField
              label="Amount" type="number"
              error={!!errors.amount} helperText={errors.amount?.message}
              {...register('amount', { valueAsNumber: true })}
            />
            <Controller
              name="method"
              control={control}
              render={({ field }) => (
                <TextField select label="Payment method" {...field}>
                  <MenuItem value="cash">Cash</MenuItem>
                  <MenuItem value="cheque">Cheque</MenuItem>
                  <MenuItem value="upi">UPI</MenuItem>
                  <MenuItem value="online">Online (Razorpay link)</MenuItem>
                </TextField>
              )}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setPaying(null)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={payMutation.isPending}>
              Record payment
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  )
}
