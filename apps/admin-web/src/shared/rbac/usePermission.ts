import { useAuth } from '@/modules/auth/AuthContext'
import { ROLE_PERMISSIONS, type Permission } from './permissions'

export function usePermission() {
  const { user } = useAuth()
  const granted = user ? ROLE_PERMISSIONS[user.role] : []

  return {
    can: (permission: Permission) => granted.includes(permission),
    canAny: (permissions: Permission[]) =>
      permissions.some((p) => granted.includes(p)),
  }
}
