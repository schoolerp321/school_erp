import { apiClient, mockDelay } from '@/shared/api/client'
import { isMockMode } from '@/shared/lib/firebase'

// PRD §3.18 — audit log of important/sensitive actions. Callers write entries
// via logAudit(); the backend will own the durable store in real mode.
export interface AuditEntry {
  id: string
  at: string // ISO timestamp
  actor: string
  action: string // e.g. 'admission.approve'
  entity: string // e.g. 'APP-2026-0042'
  detail: string
}

const uid = () => `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

const entries: AuditEntry[] = [
  { id: 'aud-1', at: '2026-05-12T09:14:00', actor: 'Anita Sharma', action: 'admission.approve', entity: 'APP-2026-0040', detail: 'Application approved; admission fee payment opened' },
  { id: 'aud-2', at: '2026-05-12T09:20:00', actor: 'Suresh Menon', action: 'fees.payment', entity: 'RCP-2026-0201', detail: 'Recorded payment ₹13,600 (online)' },
  { id: 'aud-3', at: '2026-05-13T11:02:00', actor: 'Rajesh Kumar', action: 'exam.publish', entity: 'ex-midterm', detail: 'Mid-Term Examination results published' },
  { id: 'aud-4', at: '2026-05-14T08:45:00', actor: 'Anita Sharma', action: 'staff.deactivate', entity: 'EMP-1011', detail: 'Staff account deactivated' },
  { id: 'aud-5', at: '2026-05-14T10:30:00', actor: 'Meena Iyer', action: 'student.import', entity: 'student-import-template.csv', detail: 'Bulk import: 60 students' },
]

export function logAudit(action: string, entity: string, detail: string, actor: string) {
  entries.unshift({ id: uid(), at: new Date().toISOString(), actor, action, entity, detail })
  if (!isMockMode) {
    // fire-and-forget; UI does not depend on persistence succeeding
    void apiClient.post('/audit', { action, entity, detail }).catch(() => {})
  }
}

export async function listAuditLog(query?: { search?: string }): Promise<AuditEntry[]> {
  if (isMockMode) {
    const q = query?.search?.trim().toLowerCase()
    const list = q
      ? entries.filter((e) => `${e.actor} ${e.action} ${e.entity} ${e.detail}`.toLowerCase().includes(q))
      : entries
    return mockDelay(structuredClone(list))
  }
  const { data } = await apiClient.get<AuditEntry[]>('/audit', { params: query })
  return data
}
