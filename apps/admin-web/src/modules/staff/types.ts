import type { Role } from '@/shared/types/roles'

export interface StaffMember {
  id: string
  employeeId: string
  firstName: string
  lastName: string
  email: string
  phone: string
  role: Role
  designation: string // e.g. "Math Teacher", "Office Clerk"
  joiningDate: string
  isActive: boolean
}

export type StaffInput = Omit<StaffMember, 'id' | 'isActive'>
