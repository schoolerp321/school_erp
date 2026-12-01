import { apiClient, mockDelay } from '@/shared/api/client'
import { isMockMode } from '@/shared/lib/firebase'

// PRD §3.14/3.15 — admin announcements + notification rules.
export type Channel = 'push' | 'sms' | 'email'
export type Audience = 'all_parents' | 'all_teachers' | 'all_staff' | 'class_parents'

export interface Announcement {
  id: string
  title: string
  body: string
  audience: Audience
  classId: string | null // set when audience='class_parents'
  channels: Channel[]
  mandatory: boolean // mandatory notifications can't be opted out of
  sentBy: string
  sentAt: string
}

export type AnnouncementInput = Omit<Announcement, 'id' | 'sentAt'>

// Events that can trigger automatic notifications (PRD §3.14).
export interface NotificationRule {
  event: string
  label: string
  channels: Channel[]
  mandatory: boolean // mandatory rules can't be disabled per PRD
  enabled: boolean
}

export const EVENT_LABELS: Record<string, string> = {
  fee_due_reminder: 'Fee due reminder',
  fee_receipt: 'Fee payment receipt',
  student_absent: 'Student marked absent',
  admission_status: 'Admission status update',
  marks_published: 'Exam results published',
  timetable_published: 'Timetable published',
  announcement: 'School announcement',
  leave_decision: 'Leave request decision',
}

const uid = () => `ann-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

let announcements: Announcement[] = [
  {
    id: 'ann-1',
    title: 'School closed on Nov 30',
    body: 'Due to heavy rain forecast, school will remain closed on Monday.',
    audience: 'all_parents',
    classId: null,
    channels: ['push', 'sms'],
    mandatory: true,
    sentBy: 'Anita Sharma',
    sentAt: '2026-11-28T17:30:00',
  },
  {
    id: 'ann-2',
    title: 'Annual Sports Day practice',
    body: 'Practice sessions begin Dec 1 after school hours.',
    audience: 'all_teachers',
    classId: null,
    channels: ['push'],
    mandatory: false,
    sentBy: 'Rajesh Kumar',
    sentAt: '2026-11-25T10:00:00',
  },
]

let rules: NotificationRule[] = [
  { event: 'fee_due_reminder', label: EVENT_LABELS.fee_due_reminder, channels: ['push', 'sms'], mandatory: true, enabled: true },
  { event: 'fee_receipt', label: EVENT_LABELS.fee_receipt, channels: ['push', 'email'], mandatory: true, enabled: true },
  { event: 'student_absent', label: EVENT_LABELS.student_absent, channels: ['push', 'sms'], mandatory: true, enabled: true },
  { event: 'admission_status', label: EVENT_LABELS.admission_status, channels: ['push', 'email'], mandatory: true, enabled: true },
  { event: 'marks_published', label: EVENT_LABELS.marks_published, channels: ['push'], mandatory: false, enabled: true },
  { event: 'timetable_published', label: EVENT_LABELS.timetable_published, channels: ['push'], mandatory: false, enabled: true },
  { event: 'announcement', label: EVENT_LABELS.announcement, channels: ['push'], mandatory: false, enabled: true },
  { event: 'leave_decision', label: EVENT_LABELS.leave_decision, channels: ['push'], mandatory: false, enabled: false },
]

export async function listAnnouncements(): Promise<Announcement[]> {
  if (isMockMode) return mockDelay(structuredClone([...announcements].sort((a, b) => b.sentAt.localeCompare(a.sentAt))))
  const { data } = await apiClient.get<Announcement[]>('/notifications/announcements')
  return data
}

export async function sendAnnouncement(input: AnnouncementInput): Promise<Announcement> {
  if (isMockMode) {
    const a: Announcement = { ...input, id: uid(), sentAt: new Date().toISOString() }
    announcements.push(a)
    return mockDelay(a, 800)
  }
  const { data } = await apiClient.post<Announcement>('/notifications/announcements', input)
  return data
}

export async function listNotificationRules(): Promise<NotificationRule[]> {
  if (isMockMode) return mockDelay(structuredClone(rules))
  const { data } = await apiClient.get<NotificationRule[]>('/notifications/rules')
  return data
}

export async function updateNotificationRule(event: string, patch: Partial<Pick<NotificationRule, 'channels' | 'enabled'>>): Promise<NotificationRule> {
  if (isMockMode) {
    rules = rules.map((r) => (r.event === event ? { ...r, ...patch } : r))
    return mockDelay(rules.find((r) => r.event === event)!)
  }
  const { data } = await apiClient.patch<NotificationRule>(`/notifications/rules/${event}`, patch)
  return data
}
