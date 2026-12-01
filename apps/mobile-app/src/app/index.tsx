import { Redirect } from 'expo-router';
import TeacherLoginScreen from '@/features/authentication/screens/TeacherLoginScreen';
import { useTeacherSession } from '@/store/teacherSession';

export default function Index() {
  const signedIn = useTeacherSession((state) => Boolean(state.session));
  return signedIn ? <Redirect href="/teacher/home" /> : <TeacherLoginScreen />;
}
