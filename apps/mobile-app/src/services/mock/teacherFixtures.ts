import type { Dashboard, Profile, Student } from '@/types/teacher';

export const demoTeacher: Profile = {
  id: 'demo-teacher', name: 'Asha Raman', email: 'teacher@example.test',
  department: 'Mathematics', school: 'Cedar Grove School',
};
export const demoCredentials = { identifier: 'teacher', password: 'Teacher123!' };

export const demoDashboard: Dashboard = {
  assignments: [
    { id: '7a', grade: 'Grade 7', section: 'A', subject: 'Mathematics' },
    { id: '8b', grade: 'Grade 8', section: 'B', subject: 'Mathematics' },
    { id: '9a', grade: 'Grade 9', section: 'A', subject: 'Mathematics' },
  ],
  lessons: [1, 2, 3, 4, 5].flatMap((weekday) => [
    { id: weekday + '-1', assignmentId: '7a', weekday, time: '08:45', room: 'Room 204' },
    { id: weekday + '-2', assignmentId: weekday % 2 ? '8b' : '9a', weekday, time: '10:15', room: 'Room 310' },
  ]),
  notices: [
    { id: 'orientation', title: 'Assessment moderation', date: '2026-12-02', kind: 'Announcement', body: 'Bring one sample script from each section to the mathematics department meeting.' },
    { id: 'fair', title: 'Science and mathematics fair', date: '2026-12-11', kind: 'Event', body: 'Class exhibits open in the assembly hall at 10:00 AM.' },
  ],
  attendance: [],
  homework: [{
    id: 'demo-homework', assignmentId: '7a', title: 'Fractions practice', body: 'Complete exercises 1–8 and show the steps you used.',
    state: 'Draft', attachments: [], canEdit: true, canDelete: true,
  }],
  exams: [
    { id: 'unit-7', assignmentId: '7a', title: 'Unit assessment', maximum: 40, canEnter: true },
    { id: 'unit-8', assignmentId: '8b', title: 'Midterm assessment', maximum: 80, canEnter: false },
    { id: 'practice-9', assignmentId: '9a', title: 'Approved practice assessment', maximum: 20, canEnter: true },
  ],
  correctionPolicy: { attendanceHours: 24, attendanceApproval: true, marksApproval: true },
};
export const demoRosters: Record<string, Student[]> = Object.fromEntries(
  demoDashboard.assignments.map(({ id }, section) => {
    const given = ['Maya', 'Arjun', 'Diya', 'Ishaan', 'Nila', 'Kabir'];
    const family = ['Shah', 'Rao', 'Menon', 'Das', 'Iyer', 'Jain'];
    return [id, Array.from({ length: 12 }, (_, index) => ({
      id: id + '-' + index, roll: index + 1, name: given[index % 6] + ' ' + family[(index + section + Math.floor(index / 6)) % 6],
    }))];
  }),
);
