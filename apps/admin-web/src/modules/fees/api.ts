import { apiClient, mockDelay } from '@/shared/api/client'
import { isMockMode } from '@/shared/lib/firebase'
import { listStudents } from '@/modules/students/api'
import { localDateKey } from '@/shared/lib/dates'
import { logAudit } from '@/shared/audit/auditLog'
import type {
  FeeHead,
  FeeHeadInput,
  FeeStructureItem,
  FeeStructureItemInput,
  Invoice,
  Payment,
  PaymentInput,
  Refund,
  RefundInput,
} from './types'

const uid = () => `id-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

// ---------------------------------------------------------------------------
// Mock store
// ---------------------------------------------------------------------------

let feeHeads: FeeHead[] = [
  { id: 'fh-tuition', name: 'Tuition Fee', isRefundable: false },
  { id: 'fh-admission', name: 'Admission Fee', isRefundable: false },
  { id: 'fh-transport', name: 'Transport Fee', isRefundable: true },
  { id: 'fh-exam', name: 'Examination Fee', isRefundable: true },
  { id: 'fh-activity', name: 'Activity Fee', isRefundable: true },
]

const TERMS = [
  { label: 'Term 1', dueDate: '2026-06-15' },
  { label: 'Term 2', dueDate: '2026-10-15' },
  { label: 'Term 3', dueDate: '2027-01-15' },
]

let structure: FeeStructureItem[] = [
  // Tuition for all classes — 3 terms, amount grows with class order
  ...Array.from({ length: 14 }, (_, i) => ({
    id: `fs-tuition-${i}`,
    academicYearId: 'ay-2026',
    classId: `cls-${i}`,
    feeHeadId: 'fh-tuition',
    installments: TERMS.map((t) => ({ ...t, amount: 12000 + i * 800 })),
  })),
  // One-time fees
  { id: 'fs-adm', academicYearId: 'ay-2026', classId: 'cls-0', feeHeadId: 'fh-admission', installments: [{ label: 'One-time', dueDate: '2026-04-30', amount: 25000 }] },
  { id: 'fs-exam', academicYearId: 'ay-2026', classId: 'cls-5', feeHeadId: 'fh-exam', installments: [{ label: 'Annual', dueDate: '2026-11-01', amount: 2000 }] },
]

const invoices: Invoice[] = []
let payments: Payment[] = []
let refunds: Refund[] = []

let invCounter = 100
let rcpCounter = 200
let rfdCounter = 10

// Generate invoices lazily for seeded students when first queried — mirrors
// what the backend does when a fee structure is published.
let invoiceSeed: Promise<void> | undefined

function ensureInvoices(): Promise<void> {
  invoiceSeed ??= seedInvoices().catch((error) => {
    invoiceSeed = undefined
    throw error
  })
  return invoiceSeed
}

async function seedInvoices() {
  const students = await listStudents()
  for (const s of students.slice(0, 40)) {
    for (const item of structure) {
      if (!item.installments.length) continue
      if (s.enrollment?.classId !== item.classId) continue
      for (const inst of item.installments) {
        const seededPayment = inst.label === 'Term 1' || item.feeHeadId === 'fh-exam'
        const gatewayStatus = payments.length === 3 ? 'pending' : payments.length === 7 ? 'failed' : 'captured'
        const paid = seededPayment && gatewayStatus === 'captured'
        invoices.push({
          id: `INV-2026-${String(++invCounter).padStart(4, '0')}`,
          studentId: s.id,
          academicYearId: item.academicYearId,
          feeHeadId: item.feeHeadId,
          installmentLabel: inst.label,
          amount: inst.amount,
          paidAmount: paid ? inst.amount : 0,
          dueDate: inst.dueDate,
          status: paid ? 'paid' : 'pending',
        })
        if (seededPayment) {
          payments.push({
            id: `RCP-2026-${String(++rcpCounter).padStart(4, '0')}`,
            invoiceId: invoices[invoices.length - 1].id,
            studentId: s.id,
            amount: inst.amount,
            method: 'online',
            gatewayTxnId: `pay_MOCK${rcpCounter}xK`,
            gatewayStatus,
            receivedBy: 'Razorpay',
            paidAt: '2026-06-10',
            refundedAmount: 0,
          })
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Fee heads
// ---------------------------------------------------------------------------

export async function listFeeHeads(): Promise<FeeHead[]> {
  if (isMockMode) return mockDelay(structuredClone(feeHeads))
  const { data } = await apiClient.get<FeeHead[]>('/fees/heads')
  return data
}

export async function createFeeHead(input: FeeHeadInput): Promise<FeeHead> {
  if (isMockMode) {
    const h: FeeHead = { ...input, id: uid() }
    feeHeads.push(h)
    return mockDelay(h)
  }
  const { data } = await apiClient.post<FeeHead>('/fees/heads', input)
  return data
}

export async function deleteFeeHead(id: string): Promise<void> {
  if (isMockMode) {
    await ensureInvoices()
    if (invoices.some((invoice) => invoice.feeHeadId === id)) throw new Error('This fee head is used by existing invoices')
    feeHeads = feeHeads.filter((h) => h.id !== id)
    structure = structure.filter((s) => s.feeHeadId !== id)
    return mockDelay(undefined)
  }
  await apiClient.delete(`/fees/heads/${id}`)
}

// ---------------------------------------------------------------------------
// Fee structure
// ---------------------------------------------------------------------------

export async function listFeeStructure(academicYearId?: string): Promise<FeeStructureItem[]> {
  if (isMockMode) {
    const list = academicYearId ? structure.filter((s) => s.academicYearId === academicYearId) : structure
    return mockDelay(structuredClone(list))
  }
  const { data } = await apiClient.get<FeeStructureItem[]>('/fees/structure', { params: { academicYearId } })
  return data
}

export async function upsertFeeStructure(input: FeeStructureItemInput): Promise<FeeStructureItem> {
  if (isMockMode) {
    const existing = structure.find(
      (s) => s.classId === input.classId && s.feeHeadId === input.feeHeadId && s.academicYearId === input.academicYearId,
    )
    if (existing) {
      structure = structure.map((s) => (s.id === existing.id ? { ...s, installments: input.installments } : s))
      return mockDelay(structuredClone(structure.find((s) => s.id === existing.id)!))
    }
    const item: FeeStructureItem = { ...input, id: uid() }
    structure.push(item)
    return mockDelay(item)
  }
  const { data } = await apiClient.put<FeeStructureItem>('/fees/structure', input)
  return data
}

export async function deleteFeeStructureItem(id: string): Promise<void> {
  if (isMockMode) {
    structure = structure.filter((s) => s.id !== id)
    return mockDelay(undefined)
  }
  await apiClient.delete(`/fees/structure/${id}`)
}

// ---------------------------------------------------------------------------
// Invoices / dues
// ---------------------------------------------------------------------------

export async function listInvoices(query?: {
  studentId?: string
  status?: Invoice['status']
}): Promise<Invoice[]> {
  if (isMockMode) {
    await ensureInvoices()
    // overdue = pending + past due date
    const today = localDateKey()
    let list = invoices.map((i) => ({
      ...i,
      status: (i.paidAmount < i.amount && i.dueDate < today ? 'overdue' : i.status) as Invoice['status'],
    }))
    if (query?.studentId) list = list.filter((i) => i.studentId === query.studentId)
    if (query?.status) list = list.filter((i) => i.status === query.status)
    return mockDelay(structuredClone(list))
  }
  const { data } = await apiClient.get<Invoice[]>('/fees/invoices', { params: query })
  return data
}

// ---------------------------------------------------------------------------
// Payments
// ---------------------------------------------------------------------------

export async function recordPayment(input: PaymentInput & { receivedBy: string }): Promise<Payment> {
  if (isMockMode) {
    await ensureInvoices()
    const inv = invoices.find((i) => i.id === input.invoiceId)
    if (!inv || inv.studentId !== input.studentId) throw new Error('Invoice not found')
    const remaining = inv.amount - inv.paidAmount
    if (input.amount > remaining) throw new Error(`Amount exceeds remaining due (₹${remaining})`)
    if (!Number.isFinite(input.amount) || input.amount <= 0) throw new Error('Amount must be positive')

    const p: Payment = {
      id: `RCP-2026-${String(++rcpCounter).padStart(4, '0')}`,
      invoiceId: input.invoiceId,
      studentId: input.studentId,
      amount: input.amount,
      method: input.method,
      gatewayTxnId: input.method === 'online' || input.method === 'upi' ? `pay_MOCK${rcpCounter}qR` : null,
      gatewayStatus: input.method === 'online' || input.method === 'upi' ? 'captured' : 'not_applicable',
      receivedBy: input.receivedBy,
      paidAt: localDateKey(),
      refundedAmount: 0,
    }
    payments.push(p)
    inv.paidAmount += input.amount
    inv.status = inv.paidAmount >= inv.amount ? 'paid' : 'partially_paid'
    logAudit('fees.payment', p.id, `Recorded payment ₹${input.amount} (${input.method})`, input.receivedBy)
    return mockDelay(p)
  }
  const { data } = await apiClient.post<Payment>('/fees/payments', input)
  return data
}

export async function listPayments(query?: { studentId?: string }): Promise<Payment[]> {
  if (isMockMode) {
    await ensureInvoices()
    const list = query?.studentId ? payments.filter((p) => p.studentId === query.studentId) : payments
    return mockDelay(structuredClone(list))
  }
  const { data } = await apiClient.get<Payment[]>('/fees/payments', { params: query })
  return data
}

export async function syncGatewayStatus(paymentId: string): Promise<Payment> {
  // Mock "fetch latest from Razorpay" — pending txns resolve randomly.
  if (isMockMode) {
    await ensureInvoices()
    const payment = payments.find((p) => p.id === paymentId)
    if (!payment) throw new Error('Payment not found')
    if (payment.gatewayStatus !== 'pending') return mockDelay(structuredClone(payment))

    const invoice = invoices.find((i) => i.id === payment.invoiceId)
    const canCapture = invoice && payment.amount <= invoice.amount - invoice.paidAmount
    const captured = Boolean(canCapture && Math.random() > 0.5)
    const updated: Payment = { ...payment, gatewayStatus: captured ? 'captured' : 'failed' }
    payments = payments.map((p) => p.id === paymentId ? updated : p)
    if (captured && invoice) {
      invoice.paidAmount += payment.amount
      invoice.status = invoice.paidAmount >= invoice.amount ? 'paid' : 'partially_paid'
    }
    return mockDelay(structuredClone(updated), 600)
  }
  const { data } = await apiClient.post<Payment>(`/fees/payments/${paymentId}/sync`)
  return data
}

// ---------------------------------------------------------------------------
// Refunds
// ---------------------------------------------------------------------------

export async function listRefunds(): Promise<Refund[]> {
  if (isMockMode) return mockDelay(structuredClone(refunds))
  const { data } = await apiClient.get<Refund[]>('/fees/refunds')
  return data
}

export async function createRefund(input: RefundInput): Promise<Refund> {
  if (isMockMode) {
    await ensureInvoices()
    const payment = payments.find((p) => p.id === input.paymentId)
    const invoice = invoices.find((i) => i.id === payment?.invoiceId)
    if (!payment || !invoice) throw new Error('Payment not found')
    if (payment.gatewayStatus === 'pending' || payment.gatewayStatus === 'failed') throw new Error('Refunds require a confirmed payment')
    if (!feeHeads.find((head) => head.id === invoice.feeHeadId)?.isRefundable) throw new Error('This fee is not refundable')
    if (!Number.isFinite(input.amount) || input.amount <= 0) throw new Error('Refund amount must be positive')
    const reserved = refunds
      .filter((r) => r.paymentId === payment.id && (r.status === 'initiated' || r.status === 'approved'))
      .reduce((total, r) => total + r.amount, 0)
    const refundable = payment.amount - payment.refundedAmount - reserved
    if (input.amount > refundable) throw new Error(`Refund exceeds remaining refundable amount (₹${refundable})`)
    const r: Refund = {
      ...input,
      id: `RFD-2026-${String(++rfdCounter).padStart(3, '0')}`,
      status: 'initiated',
      approvedBy: null,
      createdAt: localDateKey(),
    }
    refunds.push(r)
    return mockDelay(r)
  }
  const { data } = await apiClient.post<Refund>('/fees/refunds', input)
  return data
}

export async function updateRefundStatus(id: string, status: Refund['status'], approvedBy: string): Promise<Refund> {
  if (isMockMode) {
    const refund = refunds.find((r) => r.id === id)
    if (!refund) throw new Error('Refund not found')
    if (refund.status === status) return mockDelay(structuredClone(refund))
    const allowed = (refund.status === 'initiated' && (status === 'approved' || status === 'rejected')) ||
      (refund.status === 'approved' && (status === 'processed' || status === 'rejected'))
    if (!allowed) throw new Error('This refund status change is unavailable')

    if (status === 'processed') {
      const payment = payments.find((p) => p.id === refund.paymentId)
      const invoice = invoices.find((i) => i.id === payment?.invoiceId)
      if (!payment || !invoice || refund.amount > payment.amount - payment.refundedAmount || refund.amount > invoice.paidAmount) {
        throw new Error('The refundable balance changed')
      }
      payments = payments.map((p) => p.id === payment.id ? { ...p, refundedAmount: p.refundedAmount + refund.amount } : p)
      invoice.paidAmount -= refund.amount
      invoice.status = invoice.paidAmount === 0 ? 'pending' : 'partially_paid'
    }
    const updated = { ...refund, status, approvedBy: refund.approvedBy ?? approvedBy }
    refunds = refunds.map((r) => r.id === id ? updated : r)
    return mockDelay(structuredClone(updated))
  }
  const { data } = await apiClient.patch<Refund>(`/fees/refunds/${id}`, { status })
  return data
}
