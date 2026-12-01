import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  onIdTokenChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from 'firebase/auth'
import { auth, isFirebaseEnabled } from '@/shared/lib/firebase'
import type { AuthUser, Role } from '@/shared/types/roles'
import { useQueryClient } from '@tanstack/react-query'
import { ROLES, ROLE_LABELS } from '@/shared/types/roles'
import { apiClient } from '@/shared/api/client'

interface AuthContextValue {
  user: AuthUser | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  setMockRole: (role: Role) => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

const MOCK_ROLE_KEY = 'erp.mock.role'
const MOCK_SESSION_KEY = 'erp.mock.session'

function mockUser(role: Role): AuthUser {
  return {
    uid: 'mock-user-1',
    email: 'admin@school.test',
    displayName: `Mock ${ROLE_LABELS[role]}`,
    role,
    roles: [role],
    permissions: [],
  }
}

function validRole(value: unknown, fallback: Role): Role {
  return ROLES.find((role) => role === value) ?? fallback
}

function initialUser() {
  if (isFirebaseEnabled || localStorage.getItem(MOCK_SESSION_KEY) !== 'active') return null
  return mockUser(validRole(localStorage.getItem(MOCK_ROLE_KEY), 'super_admin'))
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(initialUser)
  const [loading, setLoading] = useState(isFirebaseEnabled)
  const currentUser = useRef(user)
  const queryClient = useQueryClient()

  const updateUser = useCallback((next: AuthUser | null) => {
    const previous = currentUser.current
    if (previous?.uid !== next?.uid || previous?.role !== next?.role ||
      previous?.permissions.join('|') !== next?.permissions.join('|')) queryClient.clear()
    currentUser.current = next
    setUser(next)
  }, [queryClient])

  useEffect(() => {
    if (!isFirebaseEnabled) return
    let version = 0
    const unsubscribe = onIdTokenChanged(auth!, async (fbUser: User | null) => {
      const request = ++version
      let next: AuthUser | null = null

      try {
        if (fbUser) {
          const { data } = await apiClient.get<{
            userId: string
            displayName: string | null
            email: string | null
            roles: string[]
            permissions: string[]
          }>('/me')
          const roles = data.roles.filter((role): role is Role => (ROLES as readonly string[]).includes(role))
          if (!roles.length) throw new Error('The ERP user has no configured role.')
          next = {
            uid: fbUser.uid,
            email: data.email,
            displayName: data.displayName ?? fbUser.displayName,
            role: roles[0],
            roles,
            permissions: data.permissions,
          }
        }
      } catch {
        next = null
      }

      if (request !== version) return
      updateUser(next)
      setLoading(false)
    })

    return () => { version++; unsubscribe() }
  }, [updateUser])

  const login = useCallback(async (email: string, password: string) => {
    if (!isFirebaseEnabled) {
      const role = validRole(localStorage.getItem(MOCK_ROLE_KEY), 'super_admin')
      localStorage.setItem(MOCK_SESSION_KEY, 'active')
      updateUser(mockUser(role))
      return
    }
    await signInWithEmailAndPassword(auth!, email, password)
  }, [updateUser])

  const logout = useCallback(async () => {
    if (!isFirebaseEnabled) {
      localStorage.removeItem(MOCK_SESSION_KEY)
    } else {
      await signOut(auth!)
    }
    updateUser(null)
  }, [updateUser])

  const setMockRole = useCallback((role: Role) => {
    if (isFirebaseEnabled || !currentUser.current) return
    localStorage.setItem(MOCK_ROLE_KEY, role)
    updateUser(mockUser(role))
  }, [updateUser])

  const value = useMemo(
    () => ({ user, loading, login, logout, setMockRole }),
    [user, loading, login, logout, setMockRole],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
