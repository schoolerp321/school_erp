// Admission workflow per PRD §3.1 — online and offline applications share
// the same pipeline; source is recorded on each application.
export type ApplicationStatus =
  | 'draft' // parent saved but not submitted (resume allowed)
  | 'submitted'
  | 'under_review'
  | 'correction_requested' // docs sent back for fixes
  | 'approved' // admission fee payment unlocked
  | 'rejected'
  | 'waitlisted'
  | 'payment_pending' // approved, awaiting fee payment
  | 'enrolled' // fee paid + student profile created
  | 'withdrawn'

export type ApplicationSource = 'online' | 'offline'

export interface ApplicationDocument {
  id: string
  name: string
  type: string
  url: string
  status: 'pending' | 'verified' | 'rejected'
}

export interface AdmissionApplication {
  id: string // e.g. "APP-2026-0042"
  applicationNumber?: string
  status: ApplicationStatus
  source: ApplicationSource
  createdAt: string
  updatedAt: string

  // student info
  studentFirstName: string
  studentLastName: string
  dateOfBirth: string
  gender: 'male' | 'female' | 'other'
  applyingForClassId: string
  applyingForClassName?: string

  // guardian info
  guardianName: string
  guardianRelation: string
  guardianPhone: string
  guardianEmail: string

  // address
  address: string

  // workflow
  documents: ApplicationDocument[]
  rejectionReason: string | null
  correctionNote: string | null
  reviewedBy: string | null

  // fee
  admissionFeeAmount: number
  paymentStatus: 'not_applicable' | 'pending' | 'paid' | 'failed'
  paidAt: string | null

  // set on enrollment
  enrolledStudentId: string | null
}

export type ApplicationInput = Pick<
  AdmissionApplication,
  | 'studentFirstName'
  | 'studentLastName'
  | 'dateOfBirth'
  | 'gender'
  | 'applyingForClassId'
  | 'guardianName'
  | 'guardianRelation'
  | 'guardianPhone'
  | 'guardianEmail'
  | 'address'
  | 'source'
>

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  draft: 'Draft',
  submitted: 'Submitted',
  under_review: 'Under review',
  correction_requested: 'Correction requested',
  approved: 'Approved',
  rejected: 'Rejected',
  waitlisted: 'Waitlisted',
  payment_pending: 'Payment pending',
  enrolled: 'Enrolled',
  withdrawn: 'Withdrawn',
}

export const STATUS_COLORS: Record<
  ApplicationStatus,
  'default' | 'info' | 'warning' | 'success' | 'error' | 'secondary'
> = {
  draft: 'default',
  submitted: 'info',
  under_review: 'info',
  correction_requested: 'warning',
  approved: 'success',
  rejected: 'error',
  waitlisted: 'secondary',
  payment_pending: 'warning',
  enrolled: 'success',
  withdrawn: 'default',
}
