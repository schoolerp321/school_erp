import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, BookOpen, CalendarDays, ClipboardCheck, FilePenLine, LogOut } from 'lucide-react-native';
import { Badge, Button, Card, Choice, Copy, Feedback, Field, Heading, Page, palette, Row, Section, Tile } from '@/components/ui/TeacherUI';
import { useDashboard } from '@/hooks/useTeacherData';
import { useTeacherSession } from '@/store/teacherSession';
import { assignmentLabel, dateLabel, schoolDate } from '@/utils/schoolDate';
import type { Dashboard } from '@/types/teacher';

function Schedule({ data, weekday }: { data: Dashboard; weekday: number }) {
  const lessons = data.lessons.filter((item) => item.weekday === weekday).sort((a, b) => a.time.localeCompare(b.time));
  if (!lessons.length) return <Feedback empty="No lessons scheduled for this day." />;
  return lessons.map((lesson) => {
    const assignment = data.assignments.find(({ id }) => id === lesson.assignmentId);
    return <Card key={lesson.id}>
      <Row><Badge>{lesson.time}</Badge><Copy strong>{assignment ? assignmentLabel(assignment) : 'Assigned lesson'}</Copy></Row>
      <Copy>{lesson.room}</Copy>
    </Card>;
  });
}
const week = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const weekdayToday = () => new Date(schoolDate() + 'T12:00:00Z').getUTCDay();

export function HomeScreen() {
  const teacher = useTeacherSession((state) => state.session?.teacher);
  const query = useDashboard();
  const today = schoolDate();
  const data = query.data;
  return <Page refresh={() => void query.refetch()} refreshing={query.isRefetching}>
    <View style={styles.hero}>
      <Text style={styles.school}>{teacher?.school}</Text>
      <Text accessibilityRole="header" style={styles.greeting}>Hello, {teacher?.name.split(' ')[0]}</Text>
      <Text style={styles.school}>{dateLabel(today)}</Text>
      {data && <Row><Badge>{data.assignments.length} assignments</Badge><Badge tone="green">{data.attendance.filter(({ date }) => date === today).length} attendance registers</Badge></Row>}
    </View>
    <Feedback busy={query.isPending} error={query.error} retry={() => void query.refetch()} />
    <Section title="Quick actions">
      <Row>
        <Tile icon={ClipboardCheck} title="Attendance" detail="Mark your class register" action={() => router.push('/teacher/attendance')} />
        <Tile icon={BookOpen} title="Homework" detail={data ? data.homework.filter(({ state }) => state === 'Draft').length + ' drafts' : 'View assignments'} action={() => router.push('/teacher/homework')} />
        <Tile icon={FilePenLine} title="Examinations" detail="Enter and review marks" action={() => router.push('/teacher/examinations')} />
        <Tile icon={CalendarDays} title="Timetable" detail="View assigned lessons" action={() => router.push('/teacher/timetable')} />
      </Row>
    </Section>
    {data && <>
      <Section title="Today's timetable"><Schedule data={data} weekday={weekdayToday()} /></Section>
      <Section title="Assigned classes">
        {data.assignments.slice(0, 3).map((item) => <Card key={item.id}><Copy strong>{assignmentLabel(item)}</Copy></Card>)}
        <Button label="View all classes" secondary onPress={() => router.push('/teacher/classes')} />
      </Section>
      <Section title="Announcements">
        {data.notices.slice(0, 1).map((notice) => <Card key={notice.id}><Copy strong>{notice.title}</Copy><Copy>{notice.body}</Copy></Card>)}
        <Button icon={Bell} label="Announcements and calendar" secondary onPress={() => router.push('/teacher/announcements')} />
      </Section>
    </>}
  </Page>;
}

export function ClassesScreen() {
  const [search, setSearch] = useState('');
  const query = useDashboard();
  const items = query.data?.assignments.filter((item) => assignmentLabel(item).toLowerCase().includes(search.trim().toLowerCase())) ?? [];
  return <Page refresh={() => void query.refetch()} refreshing={query.isRefetching}>
    <Heading title="My classes" subtitle="Your class, section and subject assignments." />
    <Field label="Search classes" value={search} onChangeText={setSearch} placeholder="Class, section or subject" />
    <Feedback busy={query.isPending} error={query.error} retry={() => void query.refetch()} empty={query.data && !items.length ? 'No matching classes.' : undefined} />
    {items.map((item) => <Card key={item.id}>
      <Badge>{item.grade} · Section {item.section}</Badge><Copy strong>{item.subject}</Copy>
      <Row>
        <Button label="Attendance" secondary onPress={() => router.push({ pathname: '/teacher/attendance', params: { assignment: item.id } })} />
        <Button label="Homework" secondary onPress={() => router.push({ pathname: '/teacher/homework', params: { assignment: item.id } })} />
      </Row>
    </Card>)}
  </Page>;
}

export function TimetableScreen() {
  const [weekday, setWeekday] = useState(weekdayToday);
  const query = useDashboard();
  return <Page back refresh={() => void query.refetch()} refreshing={query.isRefetching}>
    <Heading title="Timetable" subtitle="Your assigned lessons by day." />
    <Row>{[1, 2, 3, 4, 5, 6, 0].map((day) => <Choice key={day} label={week[day]} selected={day === weekday} onPress={() => setWeekday(day)} />)}</Row>
    <Feedback busy={query.isPending} error={query.error} retry={() => void query.refetch()} />
    {query.data && <Schedule data={query.data} weekday={weekday} />}
  </Page>;
}

export function AnnouncementsScreen() {
  const [filter, setFilter] = useState<'All' | 'Announcement' | 'Event'>('All');
  const query = useDashboard();
  const notices = query.data?.notices.filter(({ kind }) => filter === 'All' || filter === kind) ?? [];
  return <Page back refresh={() => void query.refetch()} refreshing={query.isRefetching}>
    <Heading title="School updates" subtitle="Announcements and school calendar." />
    <Row>{(['All', 'Announcement', 'Event'] as const).map((item) =>
      <Choice key={item} label={item === 'All' ? item : item + 's'} selected={filter === item} onPress={() => setFilter(item)} />)}</Row>
    <Feedback busy={query.isPending} error={query.error} retry={() => void query.refetch()} empty={query.data && !notices.length ? 'No updates in this view.' : undefined} />
    {notices.map((notice) => <Card key={notice.id}>
      <Row><Badge>{notice.kind}</Badge><Copy>{dateLabel(notice.date)}</Copy></Row>
      <Copy strong>{notice.title}</Copy><Copy>{notice.body}</Copy>
    </Card>)}
  </Page>;
}

export function ProfileScreen() {
  const teacher = useTeacherSession((state) => state.session?.teacher);
  const signOut = useTeacherSession((state) => state.signOut);
  const cache = useQueryClient();
  const [error, setError] = useState<Error>();
  const [busy, setBusy] = useState(false);
  async function leave() {
    setBusy(true);
    setError(undefined);
    try { await signOut(); cache.clear(); }
    catch (failure) { setError(failure instanceof Error ? failure : new Error('Unable to sign out.')); }
    finally { setBusy(false); }
  }
  return <Page>
    <Heading title="Profile" subtitle="Your school account." />
    <Card>
      <Badge>Teacher</Badge><Copy strong>{teacher?.name}</Copy><Copy>{teacher?.email}</Copy>
      <Copy>{teacher?.department} · {teacher?.school}</Copy>
    </Card>
    <Card><Copy>Contact your school administrator to update your account details or assignments.</Copy></Card>
    <Feedback error={error} />
    <Button label={busy ? 'Signing out…' : 'Sign out'} icon={LogOut} onPress={() => void leave()} disabled={busy} />
  </Page>;
}

const styles = StyleSheet.create({
  hero: { padding: 22, borderRadius: 22, backgroundColor: palette.navy, gap: 9 },
  school: { color: '#CEDCF8', fontSize: 15, fontWeight: '600' },
  greeting: { color: palette.white, fontSize: 34, fontWeight: '800', letterSpacing: -1 },
});
