// Shared role definitions — keep in sync with the NestJS backend contract.
export const ROLES = [
  'super_admin',
  'principal',
  'admission_staff',
  'accountant',
  'academic_coordinator',
  'teacher',
  'parent',
  'staff',
] as const

export type Role = (typeof ROLES)[number]

export const ROLE_LABELS: Record<Role, string> = {
  super_admin: 'Super Admin',
  principal: 'Principal',
  admission_staff: 'Admission Staff',
  accountant: 'Accountant',
  academic_coordinator: 'Academic Coordinator',
  teacher: 'Teacher',
  parent: 'Parent / Guardian',
  staff: 'Staff',
}

export interface AuthUser {
  uid: string
  email: string | null
  displayName: string | null
  role: Role
  roles: Role[]
  permissions: string[]
}
