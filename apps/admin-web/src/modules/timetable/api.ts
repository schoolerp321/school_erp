import { apiClient, mockDelay } from '@/shared/api/client'
import { isMockMode } from '@/shared/lib/firebase'

// PRD §3.9 — timetable by class & section: subject, teacher, day, period.
export type DayOfWeek = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat'
export const DAYS: Array<{ key: DayOfWeek; label: string }> = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
]
export const PERIODS = [1, 2, 3, 4, 5, 6, 7, 8] as const

export interface TimetableSlot {
  day: DayOfWeek
  period: number
  subjectId: string | null
  teacherId: string | null
  classroom: string | null
}

export interface Timetable {
  sectionId: string
  academicYearId: string
  status: 'draft' | 'published'
  slots: TimetableSlot[]
}

// key: `${sectionId}|${academicYearId}`
const timetables = new Map<string, Timetable>()

const DEFAULT_SUBJECTS = ['sub-eng', 'sub-mat', 'sub-sci', 'sub-sst', 'sub-hin', 'sub-cs']

function seeded(sectionId: string, academicYearId: string): Timetable {
  const slots: TimetableSlot[] = []
  DAYS.forEach((d, di) => {
    PERIODS.forEach((p) => {
      slots.push({
        day: d.key,
        period: p,
        subjectId: DEFAULT_SUBJECTS[(di + p) % DEFAULT_SUBJECTS.length],
        teacherId: `stf-${4 + ((di + p) % 6)}`,
        classroom: null,
      })
    })
  })
  return { sectionId, academicYearId, status: 'draft', slots }
}

export async function getTimetable(sectionId: string, academicYearId: string): Promise<Timetable> {
  if (isMockMode) {
    const t = timetables.get(`${sectionId}|${academicYearId}`) ?? seeded(sectionId, academicYearId)
    return mockDelay(structuredClone(t))
  }
  const { data } = await apiClient.get<Timetable>('/timetable', { params: { sectionId, academicYearId } })
  return data
}

export async function saveTimetable(t: Timetable): Promise<Timetable> {
  if (isMockMode) {
    const saved = [...timetables.values()].filter((item) =>
      item.academicYearId === t.academicYearId && item.sectionId !== t.sectionId && item.status === 'published',
    )
    if (t.status === 'published') {
      for (const slot of t.slots) {
        if (!slot.teacherId) continue
        const conflict = saved.some((item) => item.slots.some((other) =>
          other.day === slot.day && other.period === slot.period && other.teacherId === slot.teacherId,
        ))
        if (conflict) throw new Error(`Teacher already scheduled on ${DAYS.find((day) => day.key === slot.day)?.label}, period ${slot.period}.`)
      }
    }
    timetables.set(`${t.sectionId}|${t.academicYearId}`, structuredClone(t))
    return mockDelay(structuredClone(t), 600)
  }
  const { data } = await apiClient.put<Timetable>('/timetable', t)
  return data
}
