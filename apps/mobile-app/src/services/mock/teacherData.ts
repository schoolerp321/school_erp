import AsyncStorage from '@react-native-async-storage/async-storage';
import { demoDashboard, demoRosters, demoTeacher } from './teacherFixtures';
import { schoolDate } from '@/utils/schoolDate';
import type { AttendanceInput, AttendanceRecord, Homework, HomeworkInput, Marks, MarksInput } from '@/types/teacher';

type DemoData = { attendance: AttendanceRecord[]; homework: Homework[]; marks: Record<string, Marks> };
const key = 'school-erp-demo-data-v1';
let writes = Promise.resolve();
async function read(): Promise<DemoData> {
  const saved = await AsyncStorage.getItem(key);
  const data: DemoData = saved ? JSON.parse(saved) : { attendance: [], homework: demoDashboard.homework, marks: {} };
  data.marks['practice-9'] ??= {
    examId: 'practice-9', review: 'Approved',
    scores: Object.fromEntries(demoRosters['9a'].map(({ id, roll }) => [id, 10 + roll % 10])),
    audit: [{ at: '2026-11-26T06:00:00Z', actor: 'Demo school administrator', action: 'Marks approved' }],
  };
  return data;
}
function update<T>(mutate: (data: DemoData) => T): Promise<T> {
  const result = writes.then(async () => {
    const data = await read();
    const value = mutate(data);
    await AsyncStorage.setItem(key, JSON.stringify(data));
    return value;
  });
  writes = result.then(() => undefined, () => undefined);
  return result;
}
function audit(
  action: string, reason: string | undefined,
  next: Record<string, number | string>, previous: Record<string, number | string> = {},
) {
  const changes = Object.entries(next).filter(([id, value]) => value !== previous[id])
    .map(([studentId, to]) => ({ studentId, from: previous[studentId], to }));
  return { at: new Date().toISOString(), actor: demoTeacher.name, action, reason, changes };
}
function assignment(id: string) {
  const item = demoDashboard.assignments.find((entry) => entry.id === id);
  if (!item) throw new Error('This class is outside your assignments.');
  return item;
}
function roster(id: string) {
  assignment(id);
  return demoRosters[id];
}
function validateRoster(id: string, values: Record<string, unknown>, valid: (value: unknown) => boolean) {
  const students = roster(id);
  if (Object.keys(values).length !== students.length || students.some(({ id: studentId }) => !valid(values[studentId]))) {
    throw new Error('Enter a valid value for every student.');
  }
}

export const mockTeacher = {
  async dashboard() {
    const data = await read();
    return { ...demoDashboard, attendance: data.attendance, homework: data.homework };
  },
  async roster(id: string) { return roster(id); },
  async marks(id: string) { return (await read()).marks[id] ?? null; },
  saveAttendance(input: AttendanceInput) {
    return update((data) => {
      validateRoster(input.assignmentId, input.statuses, (value) => ['Present', 'Absent', 'Late'].includes(String(value)));
      const selected = assignment(input.assignmentId);
      const previous = data.attendance.find((record) => {
        const item = assignment(record.assignmentId);
        return item.grade === selected.grade && item.section === selected.section && record.date === input.date;
      });
      const policy = demoDashboard.correctionPolicy;
      if (previous) {
        if (!input.reason?.trim()) throw new Error('Attendance has already been submitted for this section today.');
        if (previous.review === 'Pending approval') throw new Error('A correction is already awaiting approval.');
        if (Date.now() - Date.parse(previous.audit[0].at) > policy.attendanceHours * 3600000) {
          throw new Error('The correction window has closed. Contact your school administrator.');
        }
      } else if (input.date !== schoolDate()) {
        throw new Error('New attendance can only be recorded for today.');
      }
      const review = previous && policy.attendanceApproval ? 'Pending approval' : 'Submitted';
      const record: AttendanceRecord = {
        ...input, review, statuses: review === 'Pending approval' && previous ? previous.statuses : input.statuses,
        proposedStatuses: review === 'Pending approval' ? input.statuses : undefined,
        audit: [...(previous?.audit ?? []), audit(previous ? 'Correction requested' : 'Attendance submitted', input.reason, input.statuses, previous?.statuses)],
      };
      data.attendance = [record, ...data.attendance.filter((item) => item !== previous)];
      return record;
    });
  },
  saveHomework(input: HomeworkInput) {
    return update((data) => {
      assignment(input.assignmentId);
      if (!input.title.trim() || !input.body.trim()) throw new Error('Enter a title and instructions.');
      const previous = data.homework.find(({ id }) => id === input.id);
      if (input.id && !previous?.canEdit) throw new Error('This homework cannot be edited.');
      const item: Homework = {
        ...input, id: previous?.id ?? 'homework-' + Date.now(), canEdit: previous?.canEdit ?? true,
        canDelete: previous?.canDelete ?? true,
      };
      data.homework = [item, ...data.homework.filter(({ id }) => id !== item.id)];
      return item;
    });
  },
  deleteHomework(id: string) {
    return update((data) => {
      if (!data.homework.find((item) => item.id === id)?.canDelete) throw new Error('This homework cannot be deleted.');
      data.homework = data.homework.filter((item) => item.id !== id);
    });
  },
  saveMarks(input: MarksInput) {
    return update((data) => {
      const exam = demoDashboard.exams.find(({ id }) => id === input.examId);
      if (!exam?.canEnter) throw new Error('Marks entry is restricted for this assessment.');
      validateRoster(exam.assignmentId, input.scores,
        (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= exam.maximum);
      const previous = data.marks[input.examId];
      if (previous && !input.reason?.trim()) throw new Error('A correction reason is required.');
      if (previous?.review === 'Pending approval') throw new Error('Marks are already awaiting approval.');
      const review = demoDashboard.correctionPolicy.marksApproval ? 'Pending approval' : 'Submitted';
      const record: Marks = {
        ...input, review,
        scores: previous && review === 'Pending approval' ? previous.scores : input.scores,
        proposedScores: previous && review === 'Pending approval' ? input.scores : undefined,
        audit: [...(previous?.audit ?? []), audit(previous ? 'Marks correction requested' : 'Marks submitted', input.reason, input.scores, previous?.scores)],
      };
      data.marks[input.examId] = record;
      return record;
    });
  },
};
