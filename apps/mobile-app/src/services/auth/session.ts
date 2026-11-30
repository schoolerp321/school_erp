import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { api, mockMode } from '@/services/api/client';
import { demoCredentials, demoTeacher } from '@/services/mock/teacherFixtures';
import type { Session } from '@/types/teacher';

const storageKey = 'school-erp-teacher-token';
export const auth = {
  async signIn(identifier: string, password: string): Promise<Session> {
    if (!mockMode) return (await api.post<Session>('/teacher/auth/sign-in', { identifier, password })).data;
    if (![demoCredentials.identifier, demoTeacher.email, '9000000000'].includes(identifier.toLowerCase()) ||
      password !== demoCredentials.password) throw new Error('Check your sign-in details and try again.');
    return { teacher: demoTeacher, token: 'local-demo-session' };
  },
  async recover(identifier: string) {
    if (!mockMode) await api.post('/teacher/auth/recovery', { identifier });
  },
  async restore(): Promise<Session | undefined> {
    if (mockMode || Platform.OS === 'web') return;
    const token = await SecureStore.getItemAsync(storageKey);
    if (!token) return;
    const { data: teacher } = await api.get<Session['teacher']>('/teacher/me', { headers: { Authorization: 'Bearer ' + token } });
    return { token, teacher };
  },
  async save(token?: string) {
    if (mockMode || Platform.OS === 'web') return;
    if (token) await SecureStore.setItemAsync(storageKey, token);
    else await SecureStore.deleteItemAsync(storageKey);
  },
};
