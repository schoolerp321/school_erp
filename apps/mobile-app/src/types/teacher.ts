export type Assignment = { id: string; grade: string; section: string; subject: string };
export type Student = { id: string; name: string; roll: number };
export type Profile = { id: string; name: string; email: string; school: string; department: string; roles?: string[]; permissions?: string[] };
export type Session = { token: string; teacher: Profile };
export type Lesson = { id: string; assignmentId: string; weekday: number; time: string; room: string };
export type Notice = { id: string; title: string; body: string; date: string; kind: 'Announcement' | 'Event' };
export type Attachment = { name: string; uri: string; mimeType?: string; size?: number; id?: string };
export type Review = 'Submitted' | 'Pending approval' | 'Approved' | 'Rejected';
export type AuditEntry = { at: string; actor: string; action: string; reason?: string; changes?: { studentId: string; from?: string | number; to: string | number }[] };
export type AttendanceStatus = 'Present' | 'Absent' | 'Late';
export type AttendanceInput = {
  assignmentId: string; date: string; statuses: Record<string, AttendanceStatus>; reason?: string;
};
export type AttendanceRecord = AttendanceInput & { proposedStatuses?: AttendanceInput['statuses']; review: Review; audit: AuditEntry[] };
export type HomeworkInput = {
  id?: string; assignmentId: string; title: string; body: string;
  state: 'Draft' | 'Published'; attachments: Attachment[];
};
export type Homework = HomeworkInput & { id: string; canEdit: boolean; canDelete: boolean };
export type Exam = { id: string; assignmentId: string; title: string; maximum: number; canEnter: boolean };
export type MarksInput = { examId: string; scores: Record<string, number>; reason?: string };
export type Marks = MarksInput & { proposedScores?: MarksInput['scores']; review: Review; audit: AuditEntry[] };
export type Dashboard = {
  assignments: Assignment[]; lessons: Lesson[]; notices: Notice[];
  attendance: AttendanceRecord[]; homework: Homework[]; exams: Exam[];
  correctionPolicy: { attendanceHours: number; attendanceApproval: boolean; marksApproval: boolean };
};
