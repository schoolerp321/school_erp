import { apiClient, mockDelay } from '@/shared/api/client'
import { isMockMode } from '@/shared/lib/firebase'
import { countMockOccupiedSeats } from '@/modules/students/api'
import type {
  AcademicYear,
  AcademicYearInput,
  SchoolClass,
  SchoolClassInput,
  SchoolSettings,
  Section,
  SectionInput,
  Subject,
  SubjectInput,
} from './types'

// ---------------------------------------------------------------------------
// Mock store — seeded with an ICSE Nursery–Class 10 structure. All mutation
// functions mutate this in-memory store so the UI behaves end-to-end; swap to
// the apiClient branches once the NestJS API lands.
// ---------------------------------------------------------------------------

let years: AcademicYear[] = [
  { id: 'ay-2025', name: '2025-26', startDate: '2025-04-01', endDate: '2026-03-31', isActive: false },
  { id: 'ay-2026', name: '2026-27', startDate: '2026-04-01', endDate: '2027-03-31', isActive: true },
]

const CLASS_NAMES = [
  'Nursery', 'LKG', 'UKG',
  'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5',
  'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10',
]

let classes: SchoolClass[] = CLASS_NAMES.map((name, i) => ({
  id: `cls-${i}`,
  academicYearId: 'ay-2026',
  name,
  order: i,
  seatCapacity: 120,
  occupiedSeats: 0,
}))

let sections: Section[] = classes.flatMap((c, i) =>
  ['A', 'B', 'C'].map((s, j) => ({ id: `sec-${i}-${j}`, classId: c.id, name: s })),
)

let subjects: Subject[] = [
  { id: 'sub-eng', name: 'English', code: 'ENG', classIds: classes.map((c) => c.id) },
  { id: 'sub-hin', name: 'Hindi', code: 'HIN', classIds: classes.map((c) => c.id) },
  { id: 'sub-mat', name: 'Mathematics', code: 'MAT', classIds: classes.map((c) => c.id) },
  { id: 'sub-sci', name: 'Science', code: 'SCI', classIds: classes.slice(3).map((c) => c.id) },
  { id: 'sub-sst', name: 'Social Studies', code: 'SST', classIds: classes.slice(3).map((c) => c.id) },
  { id: 'sub-cs', name: 'Computer Science', code: 'CS', classIds: classes.slice(6).map((c) => c.id) },
]

let settings: SchoolSettings = {
  schoolName: 'Springfield ICSE School',
  address: '12 School Road, Bengaluru 560001',
  phone: '080-41111111',
  email: 'office@springfield.edu',
  admissionNumberPrefix: 'ADM',
  sessionTimeoutMinutes: 30,
}

const uid = () => `id-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

// ---------------------------------------------------------------------------
// Academic years
// ---------------------------------------------------------------------------

export async function listAcademicYears(): Promise<AcademicYear[]> {
  if (isMockMode) return mockDelay(structuredClone(years))
  const { data } = await apiClient.get<AcademicYear[]>('/academic-years')
  return data
}

export async function createAcademicYear(input: AcademicYearInput): Promise<AcademicYear> {
  if (isMockMode) {
    const year: AcademicYear = { ...input, id: uid(), isActive: false }
    years.push(year)
    return mockDelay(year)
  }
  const { data } = await apiClient.post<AcademicYear>('/academic-years', input)
  return data
}

export async function updateAcademicYear(id: string, input: AcademicYearInput): Promise<AcademicYear> {
  if (isMockMode) {
    years = years.map((y) => (y.id === id ? { ...y, ...input } : y))
    return mockDelay(years.find((y) => y.id === id)!)
  }
  const { data } = await apiClient.put<AcademicYear>(`/academic-years/${id}`, input)
  return data
}

export async function setActiveAcademicYear(id: string): Promise<void> {
  if (isMockMode) {
    years = years.map((y) => ({ ...y, isActive: y.id === id }))
    return mockDelay(undefined)
  }
  await apiClient.post(`/academic-years/${id}/activate`)
}

export async function deleteAcademicYear(id: string): Promise<void> {
  if (isMockMode) {
    years = years.filter((y) => y.id !== id)
    return mockDelay(undefined)
  }
  await apiClient.delete(`/academic-years/${id}`)
}

// ---------------------------------------------------------------------------
// Classes & sections
// ---------------------------------------------------------------------------

export async function listClasses(academicYearId?: string): Promise<SchoolClass[]> {
  if (isMockMode) {
    const list = academicYearId ? classes.filter((c) => c.academicYearId === academicYearId) : classes
    return mockDelay(
      [...list].sort((a, b) => a.order - b.order).map((item) => ({
        ...item,
        occupiedSeats: countMockOccupiedSeats(item.academicYearId, item.id),
      })),
    )
  }
  const { data } = await apiClient.get<SchoolClass[]>('/classes', { params: { academicYearId } })
  return data
}

export async function createClass(input: SchoolClassInput): Promise<SchoolClass> {
  if (isMockMode) {
    const cls: SchoolClass = { ...input, id: uid(), occupiedSeats: 0 }
    classes.push(cls)
    return mockDelay(cls)
  }
  const { data } = await apiClient.post<SchoolClass>('/classes', input)
  return data
}

export async function updateClass(id: string, input: SchoolClassInput): Promise<SchoolClass> {
  if (isMockMode) {
    classes = classes.map((c) => (c.id === id ? { ...c, ...input } : c))
    return mockDelay(classes.find((c) => c.id === id)!)
  }
  const { data } = await apiClient.put<SchoolClass>(`/classes/${id}`, input)
  return data
}

export async function deleteClass(id: string): Promise<void> {
  if (isMockMode) {
    classes = classes.filter((c) => c.id !== id)
    sections = sections.filter((s) => s.classId !== id)
    subjects = subjects.map((s) => ({ ...s, classIds: s.classIds.filter((c) => c !== id) }))
    return mockDelay(undefined)
  }
  await apiClient.delete(`/classes/${id}`)
}

export async function listSections(classId?: string): Promise<Section[]> {
  if (isMockMode) {
    const list = classId ? sections.filter((s) => s.classId === classId) : sections
    return mockDelay(structuredClone(list))
  }
  const { data } = await apiClient.get<Section[]>('/sections', { params: { classId } })
  return data
}

export async function createSection(input: SectionInput): Promise<Section> {
  if (isMockMode) {
    const sec: Section = { ...input, id: uid() }
    sections.push(sec)
    return mockDelay(sec)
  }
  const { data } = await apiClient.post<Section>('/sections', input)
  return data
}

export async function deleteSection(id: string): Promise<void> {
  if (isMockMode) {
    sections = sections.filter((s) => s.id !== id)
    return mockDelay(undefined)
  }
  await apiClient.delete(`/sections/${id}`)
}

// ---------------------------------------------------------------------------
// Subjects
// ---------------------------------------------------------------------------

export async function listSubjects(): Promise<Subject[]> {
  if (isMockMode) return mockDelay(structuredClone(subjects))
  const { data } = await apiClient.get<Subject[]>('/subjects')
  return data
}

export async function createSubject(input: SubjectInput): Promise<Subject> {
  if (isMockMode) {
    const sub: Subject = { ...input, id: uid() }
    subjects.push(sub)
    return mockDelay(sub)
  }
  const { data } = await apiClient.post<Subject>('/subjects', input)
  return data
}

export async function updateSubject(id: string, input: SubjectInput): Promise<Subject> {
  if (isMockMode) {
    subjects = subjects.map((s) => (s.id === id ? { ...s, ...input } : s))
    return mockDelay(subjects.find((s) => s.id === id)!)
  }
  const { data } = await apiClient.put<Subject>(`/subjects/${id}`, input)
  return data
}

export async function deleteSubject(id: string): Promise<void> {
  if (isMockMode) {
    subjects = subjects.filter((s) => s.id !== id)
    return mockDelay(undefined)
  }
  await apiClient.delete(`/subjects/${id}`)
}

// ---------------------------------------------------------------------------
// School settings
// ---------------------------------------------------------------------------

export async function getSchoolSettings(): Promise<SchoolSettings> {
  if (isMockMode) return mockDelay(structuredClone(settings))
  const { data } = await apiClient.get<SchoolSettings>('/settings/school')
  return data
}

export async function updateSchoolSettings(input: SchoolSettings): Promise<SchoolSettings> {
  if (isMockMode) {
    settings = { ...input }
    return mockDelay(structuredClone(settings))
  }
  const { data } = await apiClient.put<SchoolSettings>('/settings/school', input)
  return data
}
