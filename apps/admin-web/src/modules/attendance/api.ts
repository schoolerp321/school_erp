import { apiClient, mockDelay } from '@/shared/api/client'
import { isMockMode } from '@/shared/lib/firebase'
import { listStudents } from '@/modules/students/api'
import type {
  AttendanceStatus,
  LeaveInput,
  LeaveRequest,
  StaffAttendanceRecord,
  StudentAttendanceRecord,
} from './types'

const uid = () => `lv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

// Map key: `${studentId}|${date}` and `${staffId}|${date}`
const studentRecords = new Map<string, StudentAttendanceRecord>()
const staffRecords = new Map<string, StaffAttendanceRecord>()

let leaves: LeaveRequest[] = [
  { id: 'lv-1', staffId: 'stf-4', type: 'casual', fromDate: '2026-12-02', toDate: '2026-12-03', reason: 'Family function', status: 'pending', decidedBy: null, createdAt: '2026-11-25' },
  { id: 'lv-2', staffId: 'stf-7', type: 'sick', fromDate: '2026-11-28', toDate: '2026-11-28', reason: 'Fever', status: 'approved', decidedBy: 'Anita Sharma', createdAt: '2026-11-27' },
  { id: 'lv-3', staffId: 'stf-9', type: 'earned', fromDate: '2026-12-22', toDate: '2026-12-26', reason: 'Vacation', status: 'pending', decidedBy: null, createdAt: '2026-11-20' },
]

// ---------------------------------------------------------------------------

export async function getStudentAttendance(
  classId: string,
  sectionId: string,
  date: string,
): Promise<{ studentId: string; name: string; record: StudentAttendanceRecord | null }[]> {
  if (isMockMode) {
    const students = await listStudents({ classId, sectionId, status: 'active' })
    return mockDelay(
      students.map((s) => ({
        studentId: s.id,
        name: `${s.firstName} ${s.lastName}`,
        record: studentRecords.get(`${s.id}|${date}`) ?? null,
      })),
    )
  }
  const { data } = await apiClient.get('/attendance/students', { params: { classId, sectionId, date } })
  return data
}

export async function markStudentAttendance(
  records: Array<{ studentId: string; date: string; status: AttendanceStatus }>,
  markedBy: string,
): Promise<void> {
  if (isMockMode) {
    for (const r of records) {
      const key = `${r.studentId}|${r.date}`
      const existing = studentRecords.get(key)
      if (existing?.status === r.status) continue
      studentRecords.set(key, {
        ...r,
        markedBy,
        correctedAt: existing ? new Date().toISOString() : null,
        correctionNote: existing ? 'Corrected via admin portal' : null,
      })
    }
    return mockDelay(undefined, 600)
  }
  await apiClient.post('/attendance/students', { records })
}

export async function getStudentAttendanceHistory(studentId: string): Promise<StudentAttendanceRecord[]> {
  if (isMockMode) {
    return mockDelay(
      [...studentRecords.values()].filter((r) => r.studentId === studentId),
    )
  }
  const { data } = await apiClient.get(`/attendance/students/${studentId}`)
  return data
}

// Staff ----------------------------------------------------------------------

export async function getStaffAttendance(date: string): Promise<StaffAttendanceRecord[]> {
  if (isMockMode) {
    return mockDelay([...staffRecords.values()].filter((r) => r.date === date))
  }
  const { data } = await apiClient.get('/attendance/staff', { params: { date } })
  return data
}

export async function markStaffAttendance(
  staffId: string,
  date: string,
  status: StaffAttendanceRecord['status'],
): Promise<void> {
  if (isMockMode) {
    staffRecords.set(`${staffId}|${date}`, { staffId, date, status })
    return mockDelay(undefined)
  }
  await apiClient.post('/attendance/staff', { staffId, date, status })
}

// Leave ----------------------------------------------------------------------

export async function listLeaveRequests(status?: LeaveRequest['status']): Promise<LeaveRequest[]> {
  if (isMockMode) {
    const list = status ? leaves.filter((l) => l.status === status) : leaves
    return mockDelay(structuredClone(list))
  }
  const { data } = await apiClient.get<LeaveRequest[]>('/attendance/leave', { params: { status } })
  return data
}

export async function createLeaveRequest(input: LeaveInput): Promise<LeaveRequest> {
  if (isMockMode) {
    const l: LeaveRequest = {
      ...input,
      id: uid(),
      status: 'pending',
      decidedBy: null,
      createdAt: new Date().toISOString().slice(0, 10),
    }
    leaves.push(l)
    return mockDelay(l)
  }
  const { data } = await apiClient.post<LeaveRequest>('/attendance/leave', input)
  return data
}

export async function decideLeaveRequest(
  id: string,
  decision: 'approved' | 'rejected',
  decidedBy: string,
): Promise<LeaveRequest> {
  if (isMockMode) {
    leaves = leaves.map((l) => (l.id === id ? { ...l, status: decision, decidedBy } : l))
    const l = leaves.find((l) => l.id === id)!
    if (decision === 'approved') {
      // mark staff as on_leave for the approved range
      const from = new Date(l.fromDate)
      const to = new Date(l.toDate)
      for (let d = new Date(from); d <= to; d.setDate(d.getDate() + 1)) {
        const ds = d.toISOString().slice(0, 10)
        staffRecords.set(`${l.staffId}|${ds}`, { staffId: l.staffId, date: ds, status: 'on_leave' })
      }
    }
    return mockDelay(structuredClone(l))
  }
  const { data } = await apiClient.patch<LeaveRequest>(`/attendance/leave/${id}`, { decision })
  return data
}
