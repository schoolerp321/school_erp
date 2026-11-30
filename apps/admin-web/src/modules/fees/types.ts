// Fee domain per PRD §3.11: configurable fee heads, class-wise structures
// with installments, collections, receipts, refunds and reconciliation.

export interface FeeHead {
  id: string
  name: string // e.g. "Tuition Fee", "Transport", "Admission Fee"
  isRefundable: boolean
}

export interface FeeInstallment {
  label: string // e.g. "Term 1"
  dueDate: string
  amount: number
}

export interface FeeStructureItem {
  id: string
  academicYearId: string
  classId: string
  feeHeadId: string
  installments: FeeInstallment[]
}

// Per-student payable generated from the structure.
export type InvoiceStatus = 'pending' | 'partially_paid' | 'paid' | 'overdue'

export interface Invoice {
  id: string // e.g. "INV-2026-0001"
  studentId: string
  academicYearId: string
  feeHeadId: string
  installmentLabel: string
  amount: number
  paidAmount: number
  dueDate: string
  status: InvoiceStatus
}

export type PaymentMethod = 'cash' | 'online' | 'cheque' | 'upi'

export interface Payment {
  id: string // receipt number, e.g. "RCP-2026-0012"
  invoiceId: string
  studentId: string
  amount: number
  method: PaymentMethod
  gatewayTxnId: string | null // Razorpay txn ref for online payments
  gatewayStatus: 'not_applicable' | 'captured' | 'pending' | 'failed'
  receivedBy: string
  paidAt: string
  refundedAmount: number
}

export type RefundStatus = 'initiated' | 'approved' | 'processed' | 'rejected'

export interface Refund {
  id: string
  paymentId: string
  amount: number
  reason: string
  status: RefundStatus
  requestedBy: string
  approvedBy: string | null
  createdAt: string
}

export type FeeHeadInput = Omit<FeeHead, 'id'>
export type FeeStructureItemInput = Omit<FeeStructureItem, 'id'>
export type PaymentInput = Pick<Payment, 'invoiceId' | 'studentId' | 'amount' | 'method'>
export type RefundInput = Pick<Refund, 'paymentId' | 'amount' | 'reason' | 'requestedBy'>
