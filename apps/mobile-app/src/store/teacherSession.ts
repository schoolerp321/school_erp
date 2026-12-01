import { create } from 'zustand';
import { setApiToken } from '@/services/api/client';
import { auth } from '@/services/auth/session';
import type { Session } from '@/types/teacher';

type SessionState = {
  session?: Session;
  ready: boolean;
  restore: () => Promise<void>;
  signIn: (identifier: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

export const useTeacherSession = create<SessionState>((set) => ({
  ready: false,
  async restore() {
    try {
      const session = await auth.restore();
      setApiToken(session?.token);
      set({ session });
    } catch {
      setApiToken();
    } finally {
      set({ ready: true });
    }
  },
  async signIn(identifier, password) {
    const session = await auth.signIn(identifier, password);
    await auth.save();
    setApiToken(session.token);
    set({ session });
  },
  async signOut() {
    await auth.save();
    await auth.signOut();
    setApiToken();
    set({ session: undefined });
  },
}));
