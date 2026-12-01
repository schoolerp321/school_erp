// DTOs shared with the NestJS backend contract.
export interface AcademicYear {
  id: string
  name: string // e.g. "2026-27"
  startDate: string // ISO date
  endDate: string // ISO date
  isActive: boolean
}

export interface SchoolClass {
  id: string
  academicYearId: string
  name: string // e.g. "Class 5"
  order: number // sort order: Nursery=0 ... Class 10=13
  seatCapacity: number
  occupiedSeats: number
}

export interface Section {
  id: string
  classId: string
  name: string // e.g. "A"
  classTeacherId?: string | null
}

export interface Subject {
  id: string
  name: string
  code: string
  classIds: string[]
}

export interface SchoolSettings {
  schoolName: string
  address: string
  phone: string
  email: string
  admissionNumberPrefix: string
  sessionTimeoutMinutes: number
}

export type AcademicYearInput = Omit<AcademicYear, 'id' | 'isActive'>
export type SchoolClassInput = Omit<SchoolClass, 'id' | 'occupiedSeats'>
export type SectionInput = Omit<Section, 'id'>
export type SubjectInput = Omit<Subject, 'id'>
