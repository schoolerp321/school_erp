import type { Role } from '@/shared/types/roles'

// Client-side permissions for the admin portal.
export const MODULES = [
  'dashboard',
  'admissions',
  'students',
  'staff',
  'academics',
  'attendance',
  'examinations',
  'timetable',
  'calendar',
  'fees',
  'notifications',
  'reports',
  'settings',
  'audit_logs',
] as const

export type Module = (typeof MODULES)[number]

const ACTION_PERMISSIONS = ['attendance:staff', 'attendance:leave', 'students:directory', 'students:guardians', 'students:health', 'students:documents', 'fees:approve_refunds'] as const
export type Permission = `${Module}:read` | `${Module}:write` | (typeof ACTION_PERMISSIONS)[number]

const ALL_READ: Permission[] = MODULES.map((m) => `${m}:read` as const)
const ALL_WRITE: Permission[] = MODULES.flatMap(
  (m) => [`${m}:read`, `${m}:write`] as Permission[],
)

// MVP permission matrix — refine per school requirements.
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  super_admin: [...ALL_WRITE, ...ACTION_PERMISSIONS],
  principal: [
    ...ALL_READ,
    ...ACTION_PERMISSIONS,
    'students:write',
    'admissions:write',
    'fees:write',
    'staff:write',
    'notifications:write',
    'settings:write',
    'reports:write',
  ],
  admission_staff: [
    'dashboard:read',
    'admissions:read',
    'admissions:write',
    'students:read',
    'students:write',
    'students:directory',
    'students:guardians',
    'students:documents',
    'academics:read',
    'calendar:read',
  ],
  accountant: [
    'dashboard:read',
    'fees:read',
    'fees:write',
    'students:read',
    'students:directory',
    'reports:read',
    'reports:write',
  ],
  academic_coordinator: [
    'dashboard:read',
    'academics:read',
    'academics:write',
    'examinations:read',
    'examinations:write',
    'timetable:read',
    'timetable:write',
    'calendar:read',
    'calendar:write',
    'students:read',
    'students:directory',
    'staff:read',
    'attendance:read',
  ],
  teacher: [
    'dashboard:read',
    'attendance:read',
    'attendance:write',
    'examinations:read',
    'timetable:read',
    'calendar:read',
    'students:read',
  ],
  parent: ['dashboard:read'],
  staff: ['dashboard:read'],
}

const API_MODULES: Record<string, Module> = {
  dashboard: 'dashboard', admissions: 'admissions', students: 'students', guardians: 'students',
  staff: 'staff', academic: 'academics', teaching: 'academics', attendance: 'attendance',
  'staff-attendance': 'attendance', 'staff-leave': 'attendance', exams: 'examinations', marks: 'examinations',
  timetable: 'timetable', calendar: 'calendar', fees: 'fees', payments: 'fees', refunds: 'fees',
  announcements: 'notifications', reports: 'reports', exports: 'reports', roles: 'settings', users: 'settings',
  imports: 'settings', files: 'students',
}

export function frontendPermissionsFromApi(codes: string[]): Permission[] {
  const permissions = new Set<Permission>()
  for (const code of codes) {
    const [apiModule, ...actionParts] = code.split('.')
    const action = actionParts.join('.')
    const module = API_MODULES[apiModule]
    if (!module) continue
    if (action === 'read' || action.endsWith('.read')) permissions.add(`${module}:read`)
    else permissions.add(`${module}:write`)
    if (code === 'students.health.read') permissions.add('students:health')
    if (code === 'students.emergency.read') permissions.add('students:directory')
    if (apiModule === 'guardians') permissions.add('students:guardians')
    if (apiModule === 'files') permissions.add('students:documents')
    if (apiModule === 'staff-attendance') permissions.add('attendance:staff')
    if (apiModule === 'staff-leave') permissions.add('attendance:leave')
    if (code === 'refunds.approve') permissions.add('fees:approve_refunds')
  }
  return [...permissions]
}
