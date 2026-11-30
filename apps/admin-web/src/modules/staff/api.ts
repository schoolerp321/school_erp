import { apiClient, mockDelay } from '@/shared/api/client'
import { isMockMode } from '@/shared/lib/firebase'
import type { Role } from '@/shared/types/roles'
import type { StaffInput, StaffMember } from './types'

const STAFF_SEED: Array<[string, string, Role, string]> = [
  ['Anita', 'Sharma', 'principal', 'Principal'],
  ['Rajesh', 'Kumar', 'academic_coordinator', 'Academic Coordinator'],
  ['Meena', 'Iyer', 'admission_staff', 'Admission Officer'],
  ['Suresh', 'Menon', 'accountant', 'Accountant'],
  ['Priya', 'Nair', 'teacher', 'English Teacher'],
  ['Vikram', 'Rao', 'teacher', 'Mathematics Teacher'],
  ['Divya', 'Patel', 'teacher', 'Science Teacher'],
  ['Arun', 'Singh', 'teacher', 'Hindi Teacher'],
  ['Kavita', 'Joshi', 'teacher', 'Social Studies Teacher'],
  ['Mohan', 'Das', 'teacher', 'Computer Science Teacher'],
  ['Lakshmi', 'Pillai', 'staff', 'Librarian'],
  ['Ravi', 'Verma', 'staff', 'Office Clerk'],
]

let staff: StaffMember[] = STAFF_SEED.map(([firstName, lastName, role, designation], i) => ({
  id: `stf-${i}`,
  employeeId: `EMP-${1000 + i}`,
  firstName,
  lastName,
  email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@school.test`,
  phone: `+91 98000 0${100 + i}`,
  role,
  designation,
  joiningDate: `202${i % 6}-0${(i % 9) + 1}-15`,
  isActive: true,
}))

const uid = () => `stf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

export async function listStaff(query?: {
  search?: string
  role?: Role
  includeInactive?: boolean
}): Promise<StaffMember[]> {
  if (isMockMode) {
    let list = staff
    if (!query?.includeInactive) list = list.filter((s) => s.isActive)
    if (query?.role) list = list.filter((s) => s.role === query.role)
    const q = query?.search?.trim().toLowerCase()
    if (q) {
      list = list.filter((s) =>
        `${s.firstName} ${s.lastName} ${s.email} ${s.employeeId}`.toLowerCase().includes(q),
      )
    }
    return mockDelay(structuredClone(list))
  }
  const { data } = await apiClient.get<StaffMember[]>('/staff', { params: query })
  return data
}

export async function createStaff(input: StaffInput): Promise<StaffMember> {
  if (isMockMode) {
    const member: StaffMember = { ...input, id: uid(), isActive: true }
    staff.push(member)
    return mockDelay(member)
  }
  const { data } = await apiClient.post<StaffMember>('/staff', input)
  return data
}

export async function updateStaff(id: string, input: StaffInput): Promise<StaffMember> {
  if (isMockMode) {
    staff = staff.map((s) => (s.id === id ? { ...s, ...input } : s))
    return mockDelay(staff.find((s) => s.id === id)!)
  }
  const { data } = await apiClient.put<StaffMember>(`/staff/${id}`, input)
  return data
}

export async function setStaffActive(id: string, isActive: boolean): Promise<void> {
  if (isMockMode) {
    staff = staff.map((s) => (s.id === id ? { ...s, isActive } : s))
    return mockDelay(undefined)
  }
  await apiClient.patch(`/staff/${id}/status`, { isActive })
}

export async function importStaff(rows: StaffInput[]): Promise<{ imported: number }> {
  if (isMockMode) {
    staff = staff.concat(rows.map((r) => ({ ...r, id: uid(), isActive: true })))
    return mockDelay({ imported: rows.length }, 800)
  }
  const { data } = await apiClient.post<{ imported: number }>('/staff/import', { rows })
  return data
}
