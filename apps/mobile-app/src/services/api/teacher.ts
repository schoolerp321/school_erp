import { Platform } from 'react-native';
import { api, mockMode } from './client';
import { mockTeacher } from '@/services/mock/teacherData';
import type { AttendanceInput, AttendanceRecord, Attachment, Dashboard, Homework, HomeworkInput, Marks, MarksInput, Student } from '@/types/teacher';

type TeacherService = {
  dashboard(): Promise<Dashboard>;
  roster(id: string): Promise<Student[]>;
  marks(id: string): Promise<Marks | null>;
  saveAttendance(input: AttendanceInput): Promise<AttendanceRecord>;
  saveHomework(input: HomeworkInput): Promise<Homework>;
  deleteHomework(id: string): Promise<void>;
  saveMarks(input: MarksInput): Promise<Marks>;
};

async function upload(attachment: Attachment) {
  if (attachment.id) return attachment;
  const body = new FormData();
  if (Platform.OS === 'web') {
    const response = await fetch(attachment.uri);
    body.append('file', await response.blob(), attachment.name);
  } else {
    body.append('file', { uri: attachment.uri, name: attachment.name, type: attachment.mimeType || 'application/octet-stream' } as unknown as Blob);
  }
  return (await api.postForm<Attachment>('/teacher/homework/attachments', body)).data;
}

const realTeacher: TeacherService = {
  async dashboard() { return (await api.get<Dashboard>('/teacher/dashboard')).data; },
  async roster(id) { return (await api.get<Student[]>('/teacher/assignments/' + encodeURIComponent(id) + '/students')).data; },
  async marks(id) { return (await api.get<Marks | null>('/teacher/exams/' + encodeURIComponent(id) + '/marks')).data; },
  async saveAttendance(input) {
    return (await api.put<AttendanceRecord>('/teacher/attendance', input)).data;
  },
  async saveHomework(input) {
    const attachments = await Promise.all(input.attachments.map(upload));
    const payload = { ...input, attachments };
    const response = input.id
      ? await api.put<Homework>('/teacher/homework/' + encodeURIComponent(input.id), payload)
      : await api.post<Homework>('/teacher/homework', payload);
    return response.data;
  },
  async deleteHomework(id) { await api.delete('/teacher/homework/' + encodeURIComponent(id)); },
  async saveMarks(input) { return (await api.put<Marks>('/teacher/exams/' + encodeURIComponent(input.examId) + '/marks', input)).data; },
};

export const teacherService: TeacherService = mockMode ? mockTeacher : realTeacher;
