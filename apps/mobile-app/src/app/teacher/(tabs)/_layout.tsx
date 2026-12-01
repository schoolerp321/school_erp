import { Tabs } from 'expo-router';
import { BookOpen, ClipboardCheck, House, UserRound } from 'lucide-react-native';
import { palette } from '@/components/ui/TeacherUI';

function tabIcon(Icon: typeof House) {
  return function TeacherTabIcon({ color, size }: { color: unknown; size: number }) {
    return <Icon color={typeof color === 'string' ? color : palette.muted} size={size} />;
  };
}

export default function TeacherTabs() {
  return <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: palette.primary, tabBarInactiveTintColor: palette.muted, tabBarStyle: { borderTopColor: palette.border }, tabBarLabelStyle: { fontWeight: '700' } }}>
    <Tabs.Screen name="home" options={{ title: 'Home', tabBarIcon: tabIcon(House) }} />
    <Tabs.Screen name="classes" options={{ title: 'Classes', tabBarIcon: tabIcon(BookOpen) }} />
    <Tabs.Screen name="attendance" options={{ title: 'Attendance', tabBarIcon: tabIcon(ClipboardCheck) }} />
    <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: tabIcon(UserRound) }} />
  </Tabs>;
}
