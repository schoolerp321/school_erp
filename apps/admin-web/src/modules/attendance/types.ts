// PRD §3.13 — daily attendance (present/absent/late) with correction history,
// staff attendance and basic leave workflow.
export type AttendanceStatus = 'present' | 'absent' | 'late'

export interface StudentAttendanceRecord {
  studentId: string
  date: string // ISO
  status: AttendanceStatus
  markedBy: string
  correctedAt: string | null // audit trail per PRD
  correctionNote: string | null
}

export interface StaffAttendanceRecord {
  staffId: string
  date: string
  status: AttendanceStatus | 'on_leave'
}

export type LeaveStatus = 'pending' | 'approved' | 'rejected'

export interface LeaveRequest {
  id: string
  staffId: string
  type: 'casual' | 'sick' | 'earned' | 'unpaid'
  fromDate: string
  toDate: string
  reason: string
  status: LeaveStatus
  decidedBy: string | null
  createdAt: string
}

export type LeaveInput = Omit<LeaveRequest, 'id' | 'status' | 'decidedBy' | 'createdAt'>
