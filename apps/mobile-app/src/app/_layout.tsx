import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { Feedback, Page } from '@/components/ui/TeacherUI';
import { useTeacherSession } from '@/store/teacherSession';

const client = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30000, networkMode: 'always' }, mutations: { networkMode: 'always' } } });

export default function RootLayout() {
  const restore = useTeacherSession((state) => state.restore);
  const ready = useTeacherSession((state) => state.ready);
  const signedIn = useTeacherSession((state) => Boolean(state.session));
  useEffect(() => { void restore(); }, [restore]);
  return <QueryClientProvider client={client}>
    <StatusBar style="dark" />
    {ready ? <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Screen name="index" />
      <Stack.Protected guard={signedIn}><Stack.Screen name="teacher" /></Stack.Protected>
    </Stack> : <Page><Feedback busy /></Page>}
  </QueryClientProvider>;
}
