import { apiClient, mockDelay } from '@/shared/api/client'
import { isMockMode } from '@/shared/lib/firebase'
import { listStudents } from '@/modules/students/api'
import { gradeFor, type Exam, type ExamInput, type Mark } from './types'

const uid = () => `ex-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

let exams: Exam[] = [
  {
    id: 'ex-midterm',
    academicYearId: 'ay-2026',
    name: 'Mid-Term Examination',
    classIds: Array.from({ length: 14 }, (_, i) => `cls-${i}`),
    subjectIds: ['sub-eng', 'sub-hin', 'sub-mat', 'sub-sci', 'sub-sst'],
    maxMarks: 100,
    status: 'marks_entry',
    startDate: '2026-09-20',
    endDate: '2026-09-30',
  },
  {
    id: 'ex-final',
    academicYearId: 'ay-2026',
    name: 'Final Examination',
    classIds: Array.from({ length: 14 }, (_, i) => `cls-${i}`),
    subjectIds: ['sub-eng', 'sub-hin', 'sub-mat', 'sub-sci', 'sub-sst'],
    maxMarks: 100,
    status: 'draft',
    startDate: '2027-03-01',
    endDate: '2027-03-15',
  },
]

// key: `${examId}|${subjectId}|${studentId}`
const marks = new Map<string, Mark>()

export async function listExams(academicYearId?: string): Promise<Exam[]> {
  if (isMockMode) {
    const list = academicYearId ? exams.filter((e) => e.academicYearId === academicYearId) : exams
    return mockDelay(structuredClone(list))
  }
  const { data } = await apiClient.get<Exam[]>('/exams', { params: { academicYearId } })
  return data
}

export async function createExam(input: ExamInput): Promise<Exam> {
  if (isMockMode) {
    const e: Exam = { ...input, id: uid(), status: 'draft' }
    exams.push(e)
    return mockDelay(e)
  }
  const { data } = await apiClient.post<Exam>('/exams', input)
  return data
}

export async function setExamStatus(id: string, status: Exam['status']): Promise<Exam> {
  if (isMockMode) {
    exams = exams.map((e) => (e.id === id ? { ...e, status } : e))
    return mockDelay(exams.find((e) => e.id === id)!)
  }
  const { data } = await apiClient.patch<Exam>(`/exams/${id}`, { status })
  return data
}

export interface MarkRow {
  studentId: string
  name: string
  mark: Mark | null
}

export async function getMarks(examId: string, subjectId: string, classId: string, sectionId: string): Promise<MarkRow[]> {
  if (isMockMode) {
    const students = await listStudents({ classId, sectionId })
    return mockDelay(
      students.map((s) => ({
        studentId: s.id,
        name: `${s.firstName} ${s.lastName}`,
        mark: marks.get(`${examId}|${subjectId}|${s.id}`) ?? null,
      })),
    )
  }
  const { data } = await apiClient.get(`/exams/${examId}/marks`, { params: { subjectId, classId, sectionId } })
  return data
}

export async function saveMarks(
  examId: string,
  subjectId: string,
  entries: Array<{ studentId: string; marks: number | null }>,
): Promise<void> {
  if (isMockMode) {
    const exam = exams.find((e) => e.id === examId)
    if (!exam || exam.status !== 'marks_entry' || !exam.subjectIds.includes(subjectId)) throw new Error('Marks entry is closed')
    if (entries.some(({ marks: value }) => value !== null && (!Number.isFinite(value) || value < 0 || value > exam.maxMarks))) {
      throw new Error('Marks are out of range')
    }
    for (const e of entries) {
      const key = `${examId}|${subjectId}|${e.studentId}`
      const existing = marks.get(key)
      marks.set(key, {
        studentId: e.studentId,
        examId,
        subjectId,
        marks: e.marks,
        grade: gradeFor(e.marks, exam.maxMarks),
        correctedAt: existing && existing.marks !== e.marks ? new Date().toISOString() : existing?.correctedAt ?? null,
      })
    }
    return mockDelay(undefined, 600)
  }
  await apiClient.post(`/exams/${examId}/marks`, { subjectId, entries })
}

// Report card: all published marks for a student grouped by exam.
export async function getReportCard(studentId: string) {
  if (isMockMode) {
    const published = exams.filter((e) => e.status === 'published')
    const rows = [...marks.values()].filter(
      (m) => m.studentId === studentId && published.some((e) => e.id === m.examId),
    )
    return mockDelay(structuredClone(rows))
  }
  const { data } = await apiClient.get(`/students/${studentId}/report-card`)
  return data
}
