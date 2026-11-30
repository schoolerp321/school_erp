import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from './AuthContext'
import { getSchoolSettings } from '@/modules/academics/api'

const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'] as const

// PRD §6.4 — automatic logout after configurable inactivity.
export function useSessionTimeout() {
  const { user, logout } = useAuth()
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const { data: settings } = useQuery({
    queryKey: ['school-settings'],
    queryFn: getSchoolSettings,
    staleTime: 60_000,
  })
  const timeoutMs = (settings?.sessionTimeoutMinutes ?? 30) * 60_000

  useEffect(() => {
    if (!user) return
    const reset = () => {
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => void logout(), timeoutMs)
    }
    reset()
    for (const e of ACTIVITY_EVENTS) window.addEventListener(e, reset, { passive: true })
    return () => {
      if (timer.current) clearTimeout(timer.current)
      for (const e of ACTIVITY_EVENTS) window.removeEventListener(e, reset)
    }
  }, [user, logout, timeoutMs])
}
