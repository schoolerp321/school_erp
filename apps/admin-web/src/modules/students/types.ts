// Student profile per PRD §3.2: basic, admission, parent/guardian, address,
// academic, health/emergency, documents, photograph.
export type Gender = 'male' | 'female' | 'other'
export type StudentStatus = 'active' | 'alumni' | 'withdrawn'
export type GuardianRelation = 'father' | 'mother' | 'guardian'

export interface Guardian {
  id: string
  studentId: string
  relation: GuardianRelation
  name: string
  phone: string
  email: string
  occupation: string
  isPrimary: boolean
}

export interface StudentDocument {
  id: string
  studentId: string
  name: string
  type: string // e.g. 'birth_certificate', 'tc', 'aadhaar'
  url: string // GCS path in real mode
  uploadedAt: string
}

export interface Student {
  id: string // permanent system-generated Student ID
  admissionNumber: string // school-assigned
  firstName: string
  lastName: string
  dateOfBirth: string
  gender: Gender
  bloodGroup: string
  nationality: string
  category: string // General / OBC / SC / ST / EWS
  photoUrl: string | null

  // address
  addressLine1: string
  addressLine2: string
  city: string
  state: string
  pincode: string

  // health & emergency
  medicalNotes: string
  emergencyContactName: string
  emergencyContactPhone: string

  status: StudentStatus
}

// Current-year academic placement; history lives in Enrollment records later.
export interface Enrollment {
  id: string
  studentId: string
  academicYearId: string
  classId: string
  sectionId: string
  rollNumber: number
}

export interface StudentListItem extends Student {
  enrollment?: Pick<Enrollment, 'classId' | 'sectionId' | 'rollNumber'>
}

export type StudentInput = Omit<Student, 'id' | 'photoUrl'>
export type GuardianInput = Omit<Guardian, 'id' | 'studentId'>
export type EnrollmentInput = Omit<Enrollment, 'id'>
