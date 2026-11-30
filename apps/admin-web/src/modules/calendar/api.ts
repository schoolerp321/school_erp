import { apiClient, mockDelay } from '@/shared/api/client'
import { isMockMode } from '@/shared/lib/firebase'

// PRD §3.10 — whole-school and class-specific events.
export type EventScope = 'school' | 'class'
export interface SchoolEvent {
  id: string
  title: string
  date: string
  endDate: string | null // multi-day events
  type: 'holiday' | 'exam' | 'event' | 'ptm'
  scope: EventScope
  classId: string | null // set when scope='class'
  description: string
}

export type SchoolEventInput = Omit<SchoolEvent, 'id'>

const uid = () => `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

let events: SchoolEvent[] = [
  { id: 'ev-1', title: 'Winter Vacation', date: '2026-12-24', endDate: '2027-01-05', type: 'holiday', scope: 'school', classId: null, description: 'Christmas & New Year break' },
  { id: 'ev-2', title: 'Annual Sports Day', date: '2026-12-12', endDate: null, type: 'event', scope: 'school', classId: null, description: 'All students participate' },
  { id: 'ev-3', title: 'Republic Day', date: '2027-01-26', endDate: null, type: 'holiday', scope: 'school', classId: null, description: '' },
  { id: 'ev-4', title: 'Class 10 PTM', date: '2026-12-05', endDate: null, type: 'ptm', scope: 'class', classId: 'cls-13', description: 'Parent-teacher meeting — midterm results' },
  { id: 'ev-5', title: 'Science Exhibition', date: '2026-12-18', endDate: null, type: 'event', scope: 'class', classId: 'cls-8', description: 'Class 9 students' },
]

export async function listEvents(month?: string): Promise<SchoolEvent[]> {
  if (isMockMode) {
    const list = month ? events.filter((e) => e.date.startsWith(month)) : events
    return mockDelay(structuredClone([...list].sort((a, b) => a.date.localeCompare(b.date))))
  }
  const { data } = await apiClient.get<SchoolEvent[]>('/calendar/events', { params: { month } })
  return data
}

export async function createEvent(input: SchoolEventInput): Promise<SchoolEvent> {
  if (isMockMode) {
    const e: SchoolEvent = { ...input, id: uid() }
    events.push(e)
    return mockDelay(e)
  }
  const { data } = await apiClient.post<SchoolEvent>('/calendar/events', input)
  return data
}

export async function deleteEvent(id: string): Promise<void> {
  if (isMockMode) {
    events = events.filter((e) => e.id !== id)
    return mockDelay(undefined)
  }
  await apiClient.delete(`/calendar/events/${id}`)
}
