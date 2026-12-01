// PRD §3.8 — examinations: setup, marks entry/review, publish, corrections.
export interface Exam {
  id: string
  academicYearId: string
  name: string // e.g. "Mid-Term Examination"
  classIds: string[]
  subjectIds: string[]
  maxMarks: number
  status: 'draft' | 'marks_entry' | 'published'
  startDate: string
  endDate: string
}

export interface Mark {
  studentId: string
  examId: string
  subjectId: string
  marks: number | null
  grade: string | null
  correctedAt: string | null
}

export type ExamInput = Omit<Exam, 'id' | 'status'>

// ICSE-style grade bands used for display in report cards.
export function gradeFor(marks: number | null, max: number): string {
  if (marks === null) return '—'
  const pct = (marks / max) * 100
  if (pct >= 90) return 'A1'
  if (pct >= 80) return 'A2'
  if (pct >= 70) return 'B1'
  if (pct >= 60) return 'B2'
  if (pct >= 50) return 'C1'
  if (pct >= 40) return 'C2'
  if (pct >= 33) return 'D'
  return 'E'
}
