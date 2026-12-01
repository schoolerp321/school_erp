import { useAuth } from '@/modules/auth/AuthContext'
import { frontendPermissionsFromApi, ROLE_PERMISSIONS, type Permission } from './permissions'
import { isFirebaseEnabled } from '@/shared/lib/firebase'

export function usePermission() {
  const { user } = useAuth()
  const granted = user
    ? isFirebaseEnabled ? frontendPermissionsFromApi(user.permissions) : ROLE_PERMISSIONS[user.role]
    : []

  return {
    can: (permission: Permission) => granted.includes(permission),
    canAction: (apiPermission: string, mockFallback: Permission) =>
      !isFirebaseEnabled ? granted.includes(mockFallback) : Boolean(user?.permissions.includes(apiPermission)),
    canAny: (permissions: Permission[]) =>
      permissions.some((p) => granted.includes(p)),
  }
}
