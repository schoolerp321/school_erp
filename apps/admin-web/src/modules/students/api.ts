import { apiClient, mockDelay } from '@/shared/api/client'
import { isMockMode } from '@/shared/lib/firebase'
import type {
  Enrollment,
  EnrollmentInput,
  Guardian,
  GuardianInput,
  Student,
  StudentDocument,
  StudentInput,
  StudentListItem,
} from './types'

const FIRST = ['Aarav', 'Diya', 'Ishaan', 'Ananya', 'Vihaan', 'Sara', 'Arjun', 'Myra', 'Kabir', 'Anika', 'Reyansh', 'Navya', 'Aditya', 'Kiara', 'Dev', 'Ira']
const LAST = ['Sharma', 'Patel', 'Iyer', 'Khan', 'Menon', 'Gupta', 'Nair', 'Singh', 'Das', 'Joshi', 'Rao', 'Pillai', 'Verma', 'Kumar', 'Mehta', 'Reddy']

let students: Student[] = Array.from({ length: 60 }, (_, i) => {
  const fn = FIRST[i % FIRST.length]
  const ln = LAST[(i * 3) % LAST.length]
  return {
    id: `stu-${i}`,
    admissionNumber: `ADM-2026-${String(1000 + i)}`,
    firstName: fn,
    lastName: ln,
    dateOfBirth: `201${i % 9}-0${(i % 9) + 1}-1${i % 9}`,
    gender: i % 3 === 0 ? 'female' : i % 3 === 1 ? 'male' : 'other',
    bloodGroup: ['A+', 'B+', 'O+', 'AB+'][i % 4],
    nationality: 'Indian',
    category: ['General', 'OBC', 'SC', 'EWS'][i % 4],
    photoUrl: null,
    addressLine1: `${10 + i} Rose Street`,
    addressLine2: 'Indiranagar',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: `5600${10 + (i % 40)}`,
    medicalNotes: i % 7 === 0 ? 'Asthma — inhaler in bag' : '',
    emergencyContactName: `${ln} (parent)`,
    emergencyContactPhone: `+91 98${String(10000000 + i * 137).slice(0, 8)}`,
    status: 'active',
  }
})

let enrollments: Enrollment[] = students.map((s, i) => ({
  id: `enr-${i}`,
  studentId: s.id,
  academicYearId: 'ay-2026',
  classId: `cls-${3 + (i % 10)}`, // spread across Class 1–10
  sectionId: `sec-${3 + (i % 10)}-${i % 3}`,
  rollNumber: (i % 40) + 1,
}))

let guardians: Guardian[] = students.flatMap((s, i) => [
  {
    id: `gdn-${i}-f`,
    studentId: s.id,
    relation: 'father',
    name: `${LAST[(i * 3) % LAST.length]} Sr.`,
    phone: `+91 98${String(10000000 + i * 137).slice(0, 8)}`,
    email: `parent${i}@mail.test`,
    occupation: ['Engineer', 'Doctor', 'Business', 'Teacher'][i % 4],
    isPrimary: i % 2 === 0,
  },
  {
    id: `gdn-${i}-m`,
    studentId: s.id,
    relation: 'mother',
    name: `Mrs. ${LAST[(i * 3) % LAST.length]}`,
    phone: `+91 98${String(20000000 + i * 173).slice(0, 8)}`,
    email: `parent${i}m@mail.test`,
    occupation: ['Homemaker', 'Accountant', 'Nurse', 'Designer'][i % 4],
    isPrimary: i % 2 === 1,
  },
])

let documents: StudentDocument[] = students.slice(0, 20).map((s, i) => ({
  id: `doc-${i}`,
  studentId: s.id,
  name: 'Birth Certificate.pdf',
  type: 'birth_certificate',
  url: `mock://documents/${s.id}/birth-certificate.pdf`,
  uploadedAt: '2026-04-10',
}))

const uid = () => `id-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

// ---------------------------------------------------------------------------

export interface StudentQuery {
  search?: string
  classId?: string
  sectionId?: string
  status?: Student['status']
}

export async function listStudents(query?: StudentQuery): Promise<StudentListItem[]> {
  if (isMockMode) {
    let list = students
    if (query?.status) list = list.filter((s) => s.status === query.status)
    const q = query?.search?.trim().toLowerCase()
    if (q) {
      list = list.filter((s) =>
        `${s.firstName} ${s.lastName} ${s.admissionNumber} ${s.id}`.toLowerCase().includes(q),
      )
    }
    let enr = enrollments
    if (query?.classId) enr = enr.filter((e) => e.classId === query.classId)
    if (query?.sectionId) enr = enr.filter((e) => e.sectionId === query.sectionId)
    const byStudent = new Map(enr.map((e) => [e.studentId, e]))
    const items: StudentListItem[] = list
      .filter((s) => (!query?.classId && !query?.sectionId) || byStudent.has(s.id))
      .map((s) => ({ ...s, enrollment: byStudent.get(s.id) }) as StudentListItem)
    return mockDelay(structuredClone(items))
  }
  const { data } = await apiClient.get<StudentListItem[]>('/students', { params: query })
  return data
}

export function countMockOccupiedSeats(academicYearId: string, classId: string): number {
  const activeIds = new Set(students.filter((student) => student.status === 'active').map((student) => student.id))
  return enrollments.filter((item) => item.academicYearId === academicYearId && item.classId === classId && activeIds.has(item.studentId)).length
}

export async function getStudent(id: string): Promise<Student> {
  if (isMockMode) {
    const s = students.find((s) => s.id === id)
    if (!s) throw new Error('Student not found')
    return mockDelay(structuredClone(s))
  }
  const { data } = await apiClient.get<Student>(`/students/${id}`)
  return data
}

export async function createStudent(input: StudentInput): Promise<Student> {
  if (isMockMode) {
    const s: Student = { ...input, id: `stu-${uid()}`, photoUrl: null }
    students.push(s)
    return mockDelay(s)
  }
  const { data } = await apiClient.post<Student>('/students', input)
  return data
}

export async function updateStudent(id: string, input: Partial<StudentInput>): Promise<Student> {
  if (isMockMode) {
    students = students.map((s) => (s.id === id ? { ...s, ...input } : s))
    return mockDelay(students.find((s) => s.id === id)!)
  }
  const { data } = await apiClient.patch<Student>(`/students/${id}`, input)
  return data
}

export async function importStudents(rows: StudentInput[]): Promise<{ imported: number }> {
  if (isMockMode) {
    students = students.concat(rows.map((r) => ({ ...r, id: `stu-${uid()}`, photoUrl: null })))
    return mockDelay({ imported: rows.length }, 800)
  }
  const { data } = await apiClient.post<{ imported: number }>('/students/import', { rows })
  return data
}

// Enrollments -----------------------------------------------------------------

export async function getEnrollment(studentId: string, academicYearId?: string): Promise<Enrollment | null> {
  if (isMockMode) {
    const e = enrollments.find(
      (e) => e.studentId === studentId && (!academicYearId || e.academicYearId === academicYearId),
    )
    return mockDelay(e ? structuredClone(e) : null)
  }
  const { data } = await apiClient.get<Enrollment>(`/students/${studentId}/enrollment`, {
    params: { academicYearId },
  })
  return data
}

export async function upsertEnrollment(input: EnrollmentInput): Promise<Enrollment> {
  if (isMockMode) {
    const existing = enrollments.find(
      (e) => e.studentId === input.studentId && e.academicYearId === input.academicYearId,
    )
    if (existing) {
      enrollments = enrollments.map((e) => (e.id === existing.id ? { ...e, ...input, id: e.id } : e))
      return mockDelay(enrollments.find((e) => e.id === existing.id)!)
    }
    const e: Enrollment = { ...input, id: uid() }
    enrollments.push(e)
    return mockDelay(e)
  }
  const { data } = await apiClient.put<Enrollment>(`/students/${input.studentId}/enrollment`, input)
  return data
}

// Guardians --------------------------------------------------------------------

export async function listGuardians(studentId: string): Promise<Guardian[]> {
  if (isMockMode) return mockDelay(structuredClone(guardians.filter((g) => g.studentId === studentId)))
  const { data } = await apiClient.get<Guardian[]>(`/students/${studentId}/guardians`)
  return data
}

export async function createGuardian(studentId: string, input: GuardianInput): Promise<Guardian> {
  if (isMockMode) {
    if (input.isPrimary) {
      guardians = guardians.map((g) =>
        g.studentId === studentId ? { ...g, isPrimary: false } : g,
      )
    }
    const g: Guardian = { ...input, id: uid(), studentId }
    guardians.push(g)
    return mockDelay(g)
  }
  const { data } = await apiClient.post<Guardian>(`/students/${studentId}/guardians`, input)
  return data
}

export async function updateGuardian(
  studentId: string,
  guardianId: string,
  input: GuardianInput,
): Promise<Guardian> {
  if (isMockMode) {
    if (input.isPrimary) {
      guardians = guardians.map((g) =>
        g.studentId === studentId && g.id !== guardianId ? { ...g, isPrimary: false } : g,
      )
    }
    guardians = guardians.map((g) => (g.id === guardianId ? { ...g, ...input } : g))
    return mockDelay(guardians.find((g) => g.id === guardianId)!)
  }
  const { data } = await apiClient.put<Guardian>(`/guardians/${guardianId}`, input)
  return data
}

export async function deleteGuardian(guardianId: string): Promise<void> {
  if (isMockMode) {
    guardians = guardians.filter((g) => g.id !== guardianId)
    return mockDelay(undefined)
  }
  await apiClient.delete(`/guardians/${guardianId}`)
}

// Documents --------------------------------------------------------------------

export async function listDocuments(studentId: string): Promise<StudentDocument[]> {
  if (isMockMode) return mockDelay(structuredClone(documents.filter((d) => d.studentId === studentId)))
  const { data } = await apiClient.get<StudentDocument[]>(`/students/${studentId}/documents`)
  return data
}

export async function addDocument(
  studentId: string,
  input: Omit<StudentDocument, 'id' | 'studentId' | 'uploadedAt'>,
): Promise<StudentDocument> {
  if (isMockMode) {
    const d: StudentDocument = {
      ...input,
      id: uid(),
      studentId,
      uploadedAt: new Date().toISOString().slice(0, 10),
    }
    documents.push(d)
    return mockDelay(d)
  }
  const { data } = await apiClient.post<StudentDocument>(`/students/${studentId}/documents`, input)
  return data
}

export async function deleteDocument(documentId: string): Promise<void> {
  if (isMockMode) {
    documents = documents.filter((d) => d.id !== documentId)
    return mockDelay(undefined)
  }
  await apiClient.delete(`/documents/${documentId}`)
}
