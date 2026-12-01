import { apiClient, mockDelay } from '@/shared/api/client'
import { isAdmissionsMockMode as isMockMode } from '@/shared/lib/firebase'
import type {
  AdmissionApplication,
  ApplicationInput,
  ApplicationStatus,
} from './types'
import { createStudent, upsertEnrollment, createGuardian } from '@/modules/students/api'
import { listAcademicYears, listClasses, getSchoolSettings } from '@/modules/academics/api'
import { localDateKey } from '@/shared/lib/dates'
import { logAudit } from '@/shared/audit/auditLog'

// ---------------------------------------------------------------------------
// Mock store
// ---------------------------------------------------------------------------

const DOC_TYPES = ['birth_certificate', 'aadhaar', 'photo', 'tc'] as const

function docsFor(appId: string, n: number) {
  return DOC_TYPES.slice(0, n).map((t, i) => ({
    id: `${appId}-doc-${i}`,
    name: `${t.replace(/_/g, ' ')}.pdf`,
    type: t,
    url: `mock://admissions/${appId}/${t}.pdf`,
    status: 'pending' as const,
  }))
}

let counter = 42
const nextId = () => `APP-2026-${String(++counter).padStart(4, '0')}`
const SEED: Array<Partial<AdmissionApplication> & Pick<AdmissionApplication, 'id' | 'status'>> = [
  { id: 'APP-2026-0036', status: 'submitted' },
  { id: 'APP-2026-0037', status: 'submitted' },
  { id: 'APP-2026-0038', status: 'under_review' },
  { id: 'APP-2026-0039', status: 'correction_requested', correctionNote: 'Birth certificate is blurry — please re-upload.' },
  { id: 'APP-2026-0040', status: 'payment_pending', paymentStatus: 'pending', reviewedBy: 'Anita Sharma' },
  { id: 'APP-2026-0041', status: 'waitlisted', reviewedBy: 'Anita Sharma' },
  { id: 'APP-2026-0029', status: 'rejected', rejectionReason: 'No seats available in requested class.', reviewedBy: 'Anita Sharma' },
  { id: 'APP-2026-0021', status: 'enrolled', paymentStatus: 'paid', paidAt: '2026-05-12', enrolledStudentId: 'stu-70', reviewedBy: 'Meena Iyer' },
]

const NAMES: Array<[string, string, string]> = [
  ['Aarush', 'Verma', 'Rakesh Verma'],
  ['Saanvi', 'Kulkarni', 'Neha Kulkarni'],
  ['Vihaan', 'Chopra', 'Amit Chopra'],
  ['Zara', 'Sheikh', 'Imran Sheikh'],
  ['Advait', 'Nambiar', 'Sunil Nambiar'],
  ['Ira', 'Bhatt', 'Pooja Bhatt'],
  ['Rudra', 'Tiwari', 'Manoj Tiwari'],
  ['Anaya', 'Fernandes', 'Maria Fernandes'],
]

const applications: AdmissionApplication[] = SEED.map((s, i) => {
  const [fn, ln, gn] = NAMES[i % NAMES.length]
  return {
    id: s.id,
    status: s.status,
    source: i % 3 === 0 ? 'offline' : 'online',
    createdAt: `2026-05-${String(10 + i).padStart(2, '0')}`,
    updatedAt: `2026-05-${String(12 + i).padStart(2, '0')}`,
    studentFirstName: fn,
    studentLastName: ln,
    dateOfBirth: `201${i % 8}-0${(i % 9) + 1}-12`,
    gender: i % 2 ? 'female' : 'male',
    applyingForClassId: `cls-${3 + (i % 10)}`,
    guardianName: gn,
    guardianRelation: i % 2 ? 'mother' : 'father',
    guardianPhone: `+91 98${String(30000000 + i * 211).slice(0, 8)}`,
    guardianEmail: `${gn.toLowerCase().replace(/ /g, '.')}@mail.test`,
    address: `${30 + i} Lake View Road, Bengaluru`,
    documents: docsFor(s.id, 3 + (i % 2)),
    rejectionReason: s.rejectionReason ?? null,
    correctionNote: s.correctionNote ?? null,
    reviewedBy: s.reviewedBy ?? null,
    admissionFeeAmount: 25000,
    paymentStatus: s.paymentStatus ?? 'not_applicable',
    paidAt: s.paidAt ?? null,
    enrolledStudentId: s.enrolledStudentId ?? null,
  }
})

const touch = (a: AdmissionApplication) => {
  a.updatedAt = localDateKey()
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

export interface ApplicationQuery {
  status?: ApplicationStatus
  source?: 'online' | 'offline'
  classId?: string
  search?: string
  page?: number
  pageSize?: number
}

export interface AdmissionApplicationPage {
  items: AdmissionApplication[]
  page: number
  pageSize: number
  totalItems: number
  totalPages: number
}

type ApiApplication = {
  id: string
  applicationNumber: string
  applicationMode: 'ONLINE' | 'OFFLINE'
  status: 'DRAFT' | 'SUBMITTED' | 'UNDER_REVIEW' | 'CORRECTION_REQUIRED' | 'APPROVED' | 'REJECTED' | 'WAITLISTED' | 'WITHDRAWN' | 'CONVERTED'
  applyingForClassId: string
  applyingForClassName: string
  studentFirstName: string
  studentLastName: string
  dateOfBirth: string
  gender: 'male' | 'female' | 'other'
  guardianName: string
  guardianRelation: string
  guardianPhone: string
  guardianEmail: string | null
  address: string
  correctionNote: string | null
  rejectionReason: string | null
  submittedAt: string
  reviewedAt: string | null
  reviewedByName: string | null
  createdAt: string
  updatedAt: string
}

const statusFromApi: Record<ApiApplication['status'], ApplicationStatus> = {
  DRAFT: 'draft', SUBMITTED: 'submitted', UNDER_REVIEW: 'under_review',
  CORRECTION_REQUIRED: 'correction_requested', APPROVED: 'approved',
  REJECTED: 'rejected', WAITLISTED: 'waitlisted', WITHDRAWN: 'withdrawn', CONVERTED: 'enrolled',
}

function fromApiApplication(row: ApiApplication): AdmissionApplication {
  return {
    id: row.id,
    applicationNumber: row.applicationNumber,
    status: statusFromApi[row.status],
    source: row.applicationMode === 'ONLINE' ? 'online' : 'offline',
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    studentFirstName: row.studentFirstName,
    studentLastName: row.studentLastName,
    dateOfBirth: row.dateOfBirth,
    gender: row.gender,
    applyingForClassId: row.applyingForClassId,
    applyingForClassName: row.applyingForClassName,
    guardianName: row.guardianName,
    guardianRelation: row.guardianRelation,
    guardianPhone: row.guardianPhone,
    guardianEmail: row.guardianEmail ?? '',
    address: row.address,
    documents: [],
    rejectionReason: row.rejectionReason,
    correctionNote: row.correctionNote,
    reviewedBy: row.reviewedByName,
    admissionFeeAmount: 0,
    paymentStatus: 'not_applicable',
    paidAt: null,
    enrolledStudentId: null,
  }
}

const toApiStatus = (status?: ApplicationStatus) => ({
  draft: 'DRAFT', submitted: 'SUBMITTED', under_review: 'UNDER_REVIEW',
  correction_requested: 'CORRECTION_REQUIRED', approved: 'APPROVED', rejected: 'REJECTED',
  payment_pending: 'APPROVED', waitlisted: 'WAITLISTED', withdrawn: 'WITHDRAWN', enrolled: 'CONVERTED',
} as const)[status ?? 'submitted']

export async function getAdmissionOptions(): Promise<{ academicYear: { id: string; name: string }; classes: Array<{ id: string; name: string }> }> {
  if (isMockMode) {
    const [years, classes] = await Promise.all([listAcademicYears(), listClasses()])
    const year = years.find((item) => item.isActive)
    if (!year) throw new Error('No current academic year is configured.')
    return mockDelay({ academicYear: { id: year.id, name: year.name }, classes: classes.map(({ id, name }) => ({ id, name })) })
  }
  return (await apiClient.get('/public/admission-options')).data
}

export async function getApplicationSummary(): Promise<Partial<Record<ApplicationStatus, number>>> {
  if (isMockMode) {
    return mockDelay(applications.reduce<Partial<Record<ApplicationStatus, number>>>((counts, item) => {
      counts[item.status] = (counts[item.status] ?? 0) + 1
      return counts
    }, {}))
  }
  const { data } = await apiClient.get<Record<ApiApplication['status'], number>>('/admission-applications/summary')
  return Object.fromEntries(Object.entries(data).map(([status, count]) => [
    statusFromApi[status as ApiApplication['status']], count,
  ]))
}

export async function listApplicationsPage(query: ApplicationQuery = {}): Promise<AdmissionApplicationPage> {
  if (isMockMode) {
    let list = applications
    if (query?.status) list = list.filter((a) => a.status === query.status)
    if (query?.source) list = list.filter((a) => a.source === query.source)
    if (query?.classId) list = list.filter((a) => a.applyingForClassId === query.classId)
    const q = query?.search?.trim().toLowerCase()
    if (q) {
      list = list.filter((a) =>
        `${a.id} ${a.studentFirstName} ${a.studentLastName} ${a.guardianName}`.toLowerCase().includes(q),
      )
    }
    const page = query.page ?? 1
    const pageSize = query.pageSize ?? 20
    const totalItems = list.length
    return mockDelay({
      items: structuredClone(list.slice((page - 1) * pageSize, page * pageSize)),
      page,
      pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / pageSize),
    })
  }
  const params = {
    status: query?.status ? toApiStatus(query.status) : undefined,
    applicationMode: query?.source?.toUpperCase(),
    applyingForClassId: query?.classId,
    search: query?.search,
    page: query?.page ?? 1,
    pageSize: query?.pageSize ?? 100,
  }
  const response = await apiClient.get<ApiApplication[]>('/admission-applications', { params })
  const pagination = response.apiMeta?.pagination
  return {
    items: response.data.map(fromApiApplication),
    page: pagination?.page ?? params.page,
    pageSize: pagination?.pageSize ?? params.pageSize,
    totalItems: pagination?.totalItems ?? response.data.length,
    totalPages: pagination?.totalPages ?? 1,
  }
}

export async function listApplications(query?: ApplicationQuery): Promise<AdmissionApplication[]> {
  const firstPage = await listApplicationsPage({ ...query, page: 1, pageSize: 100 })
  if (firstPage.totalPages <= 1) return firstPage.items
  const laterPages = await Promise.all(
    Array.from({ length: firstPage.totalPages - 1 }, (_, index) =>
      listApplicationsPage({ ...query, page: index + 2, pageSize: 100 }),
    ),
  )
  return [...firstPage.items, ...laterPages.flatMap((page) => page.items)]
}

export async function getApplication(id: string): Promise<AdmissionApplication> {
  if (isMockMode) {
    const a = applications.find((a) => a.id === id)
    if (!a) throw new Error('Application not found')
    return mockDelay(structuredClone(a))
  }
  const { data } = await apiClient.get<ApiApplication>(`/admission-applications/${id}`)
  return fromApiApplication(data)
}

const normalizePhone = (phone: string) => phone.replace(/\D/g, '').slice(-10)
const normalizeName = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase()

export function isDuplicate(application: AdmissionApplication, all: AdmissionApplication[]): boolean {
  const matches = (candidate: AdmissionApplication) =>
    normalizeName(candidate.studentFirstName) === normalizeName(application.studentFirstName) &&
    normalizeName(candidate.studentLastName) === normalizeName(application.studentLastName) &&
    candidate.dateOfBirth === application.dateOfBirth &&
    normalizePhone(candidate.guardianPhone) === normalizePhone(application.guardianPhone)

  return all.some((candidate) => candidate.id !== application.id && candidate.status !== 'draft' && matches(candidate))
}

// ---------------------------------------------------------------------------
// Public (unauthenticated) endpoints
// ---------------------------------------------------------------------------

export async function createApplication(input: ApplicationInput): Promise<AdmissionApplication | { applicationNumber: string; status: ApplicationStatus }> {
  if (isMockMode) {
    const a: AdmissionApplication = {
      ...input,
      id: nextId(),
      status: 'submitted',
      createdAt: localDateKey(),
      updatedAt: localDateKey(),
      documents: [],
      rejectionReason: null,
      correctionNote: null,
      reviewedBy: null,
      admissionFeeAmount: 25000,
      paymentStatus: 'not_applicable',
      paidAt: null,
      enrolledStudentId: null,
    }
    a.applicationNumber = a.id
    applications.push(a)
    return mockDelay(structuredClone(a), 800)
  }
  const payload = {
    studentFirstName: input.studentFirstName,
    studentLastName: input.studentLastName,
    dateOfBirth: input.dateOfBirth,
    gender: input.gender,
    applyingForClassId: input.applyingForClassId,
    guardianName: input.guardianName,
    guardianRelation: input.guardianRelation,
    guardianPhone: input.guardianPhone,
    guardianEmail: input.guardianEmail || undefined,
    address: input.address,
  }
  if (input.source === 'online') {
    const { data } = await apiClient.post<{ applicationNumber: string; status: 'SUBMITTED' }>('/public/admission-applications', payload)
    return { applicationNumber: data.applicationNumber, status: 'submitted' }
  }
  const { data } = await apiClient.post<ApiApplication>('/admission-applications', payload)
  return fromApiApplication(data)
}

// Status tracking for parents by application ID + guardian phone.
export async function trackApplication(
  id: string,
  phone: string,
): Promise<Pick<AdmissionApplication, 'id' | 'status' | 'studentFirstName' | 'studentLastName' | 'correctionNote' | 'paymentStatus'>> {
  if (isMockMode) {
    const a = applications.find((a) => a.id.toLowerCase() === id.trim().toLowerCase())
    if (!a || normalizePhone(phone).length !== 10 || normalizePhone(a.guardianPhone) !== normalizePhone(phone)) {
      throw new Error('No application found for this ID and phone number.')
    }
    return mockDelay({
      id: a.id,
      status: a.status,
      studentFirstName: a.studentFirstName,
      studentLastName: a.studentLastName,
      correctionNote: a.correctionNote,
      paymentStatus: a.paymentStatus,
    })
  }
  void id
  void phone
  throw new Error('Public application status lookup is disabled for the demo.')
}

const enrolling = new Set<string>()

export async function payAdmissionFee(id: string): Promise<AdmissionApplication> {
  if (!isMockMode) throw new Error('The payment provider is required to confirm admission fees.')

  const application = applications.find((item) => item.id === id)
  if (!application) throw new Error('Application not found')
  if (application.status === 'enrolled') return structuredClone(application)
  if (application.status !== 'payment_pending' || enrolling.has(id)) {
    throw new Error('Payment is not open for this application')
  }

  enrolling.add(id)
  try {
    const [years, classes, settings] = await Promise.all([listAcademicYears(), listClasses(), getSchoolSettings()])
    const year = years.find((item) => item.isActive)
    const schoolClass = classes.find((item) => item.id === application.applyingForClassId)
    if (!year || schoolClass?.academicYearId !== year.id) throw new Error('Choose a class in the active academic year before enrolling.')

    const student = await createStudent({
      admissionNumber: `${settings.admissionNumberPrefix}-${year.startDate.slice(0, 4)}-${application.id.split('-').at(-1)}`,
      firstName: application.studentFirstName,
      lastName: application.studentLastName,
      dateOfBirth: application.dateOfBirth,
      gender: application.gender,
      bloodGroup: '',
      nationality: 'Indian',
      category: 'General',
      addressLine1: application.address,
      addressLine2: '',
      city: '',
      state: '',
      pincode: '',
      medicalNotes: '',
      emergencyContactName: application.guardianName,
      emergencyContactPhone: application.guardianPhone,
      status: 'active',
    })
    await upsertEnrollment({
      studentId: student.id,
      academicYearId: year.id,
      classId: application.applyingForClassId,
      sectionId: '',
      rollNumber: 0,
    })
    await createGuardian(student.id, {
      relation: application.guardianRelation === 'mother' || application.guardianRelation === 'father'
        ? application.guardianRelation
        : 'guardian',
      name: application.guardianName,
      phone: application.guardianPhone,
      email: application.guardianEmail,
      occupation: '',
      isPrimary: true,
    })
    application.enrolledStudentId = student.id
    application.paymentStatus = 'paid'
    application.paidAt = localDateKey()
    application.status = 'enrolled'
    touch(application)
    return structuredClone(application)
  } finally {
    enrolling.delete(id)
  }
}

// ---------------------------------------------------------------------------
// Staff workflow actions
// ---------------------------------------------------------------------------

async function mutate(id: string, fn: (a: AdmissionApplication) => void): Promise<AdmissionApplication> {
  if (!isMockMode) throw new Error('unreachable')
  const a = applications.find((a) => a.id === id)
  if (!a) throw new Error('Application not found')
  fn(a)
  touch(a)
  return mockDelay(structuredClone(a))
}

function requireReviewable(application: AdmissionApplication) {
  if (!['submitted', 'under_review', 'correction_requested', 'waitlisted'].includes(application.status)) {
    throw new Error('This application is no longer open for review.')
  }
}

export async function startReview(id: string): Promise<AdmissionApplication> {
  if (isMockMode) return mutate(id, (a) => {
    if (a.status !== 'submitted') throw new Error('Only submitted applications can start review.')
    a.status = 'under_review'
  })
  const { data } = await apiClient.post<ApiApplication>(`/admission-applications/${id}/review`)
  return fromApiApplication(data)
}

export async function approveApplication(id: string, reviewedBy: string): Promise<AdmissionApplication> {
  if (isMockMode) {
    return mutate(id, (a) => {
      requireReviewable(a)
      a.status = 'payment_pending'
      a.paymentStatus = 'pending'
      a.reviewedBy = reviewedBy
      a.rejectionReason = null
      logAudit('admission.approve', id, 'Application approved; admission fee payment opened', reviewedBy)
    })
  }
  const { data } = await apiClient.post<ApiApplication>(`/admission-applications/${id}/approve`)
  return fromApiApplication(data)
}

export async function rejectApplication(id: string, reason: string, reviewedBy: string): Promise<AdmissionApplication> {
  if (isMockMode) {
    return mutate(id, (a) => {
      requireReviewable(a)
      a.status = 'rejected'
      a.rejectionReason = reason
      a.reviewedBy = reviewedBy
    })
  }
  const { data } = await apiClient.post<ApiApplication>(`/admission-applications/${id}/reject`, { reason })
  return fromApiApplication(data)
}

export async function waitlistApplication(id: string, reviewedBy: string): Promise<AdmissionApplication> {
  if (isMockMode) {
    return mutate(id, (a) => {
      requireReviewable(a)
      a.status = 'waitlisted'
      a.reviewedBy = reviewedBy
    })
  }
  const { data } = await apiClient.post<ApiApplication>(`/admission-applications/${id}/waitlist`)
  return fromApiApplication(data)
}

export async function requestCorrections(id: string, note: string, reviewedBy: string): Promise<AdmissionApplication> {
  if (isMockMode) {
    return mutate(id, (a) => {
      requireReviewable(a)
      a.status = 'correction_requested'
      a.correctionNote = note
      a.reviewedBy = reviewedBy
    })
  }
  const { data } = await apiClient.post<ApiApplication>(`/admission-applications/${id}/request-correction`, { note })
  return fromApiApplication(data)
}

export async function verifyDocument(appId: string, docId: string, verified: boolean): Promise<AdmissionApplication> {
  if (isMockMode) {
    return mutate(appId, (a) => {
      a.documents = a.documents.map((d) =>
        d.id === docId ? { ...d, status: verified ? 'verified' : 'rejected' } : d,
      )
    })
  }
  void appId
  void docId
  void verified
  throw new Error('Document review is not part of the first admissions slice.')
}
