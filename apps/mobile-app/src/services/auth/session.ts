import { onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { api } from '@/services/api/client';
import { firebaseAuth, firebaseAuthEnabled } from '@/services/auth/firebase';
import { demoCredentials, demoTeacher } from '@/services/mock/teacherFixtures';
import type { Session } from '@/types/teacher';

type CurrentUser = { userId: string; displayName: string | null; email: string | null; roles: string[]; permissions: string[] };

async function fetchCurrentUser(idToken: string): Promise<Session> {
  const { data } = await api.get<CurrentUser>('/me', { headers: { Authorization: `Bearer ${idToken}` } });
  if (!data.roles.includes('teacher')) throw new Error('This account does not have teacher access.');
  const name = data.displayName ?? data.email ?? 'Teacher';
  return {
    token: idToken,
    teacher: {
      id: data.userId,
      name,
      email: data.email ?? '',
      school: 'School ERP',
      department: 'Teacher',
      roles: data.roles,
      permissions: data.permissions,
    },
  };
}

export const auth = {
  async signIn(identifier: string, password: string): Promise<Session> {
    if (firebaseAuthEnabled) {
      if (!firebaseAuth) throw new Error('Firebase Authentication is not configured.');
      const credential = await signInWithEmailAndPassword(firebaseAuth, identifier.trim(), password);
      return fetchCurrentUser(await credential.user.getIdToken());
    }
    if (![demoCredentials.identifier, demoTeacher.email, '9000000000'].includes(identifier.toLowerCase()) ||
      password !== demoCredentials.password) throw new Error('Check your sign-in details and try again.');
    return { teacher: demoTeacher, token: 'local-demo-session' };
  },
  async recover(identifier: string) {
    if (firebaseAuthEnabled) {
      if (!firebaseAuth) throw new Error('Firebase Authentication is not configured.');
      await sendPasswordResetEmail(firebaseAuth, identifier.trim());
    }
  },
  async restore(): Promise<Session | undefined> {
    if (!firebaseAuthEnabled || !firebaseAuth) return;
    const user = await new Promise<Awaited<typeof firebaseAuth.currentUser>>((resolve) => {
      const unsubscribe = onAuthStateChanged(firebaseAuth!, (currentUser) => {
        unsubscribe();
        resolve(currentUser);
      }, () => {
        unsubscribe();
        resolve(null);
      });
    });
    if (!user) return;
    return fetchCurrentUser(await user.getIdToken());
  },
  async save() {
    // Firebase owns native token persistence and refresh.
  },
  async signOut() {
    if (firebaseAuthEnabled && firebaseAuth) await signOut(firebaseAuth);
  },
};
