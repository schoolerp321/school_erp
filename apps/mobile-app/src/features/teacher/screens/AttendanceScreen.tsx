import { useState } from 'react';
import { useSchoolClock } from '@/hooks/useSchoolClock';
import { useLocalSearchParams } from 'expo-router';
import { Badge, Button, Card, Choice, Copy, Feedback, Field, Heading, Row } from '@/components/ui/TeacherUI';
import { TeacherRoster } from '@/components/common/TeacherRoster';
import { useDashboard, useRoster, useSaveAttendance } from '@/hooks/useTeacherData';
import { dateLabel, schoolDate } from '@/utils/schoolDate';
import type { AttendanceInput, AttendanceStatus, Dashboard } from '@/types/teacher';
import { Audit, ClassPicker } from './RegisterControls';

const options: AttendanceStatus[] = ['Present', 'Absent', 'Late'];

export default function AttendanceScreen() {
  const query = useDashboard();
  const { assignment } = useLocalSearchParams<{ assignment?: string }>();
  const [selected, setSelected] = useState<{ id: string; source?: string }>();
  const assignments = query.data?.assignments ?? [];
  const preferred = selected?.source === assignment ? selected?.id ?? assignment : assignment;
  const assignmentId = assignments.find(({ id }) => id === preferred)?.id ?? assignments[0]?.id ?? '';
  const [history, setHistory] = useState(false);
  const now = useSchoolClock();
  const today = schoolDate(now);
  const [historicalDate, setHistoricalDate] = useState<string>();
  const active = assignments.find(({ id }) => id === assignmentId);
  const records = (query.data?.attendance ?? []).filter((record) => {
    const item = assignments.find(({ id }) => id === record.assignmentId);
    return item?.grade === active?.grade && item?.section === active?.section;
  }).sort((a, b) => b.date.localeCompare(a.date));
  const date = history ? records.find((record) => record.date === historicalDate)?.date ?? records[0]?.date : today;
  const record = records.find((item) => item.date === date);
  const header = <>
    <Heading title="Attendance" subtitle="Submit one register per class section each school day." />
    <Row><Choice label="Today" selected={!history} onPress={() => setHistory(false)} />
      <Choice label="History" selected={history} onPress={() => setHistory(true)} /></Row>
    <ClassPicker assignments={assignments} selected={assignmentId} choose={(id) => { setSelected({ id, source: assignment }); setHistoricalDate(undefined); }} />
    {history && <Row>{records.map((item) => <Choice key={item.date} label={dateLabel(item.date)} selected={date === item.date} onPress={() => setHistoricalDate(item.date)} />)}</Row>}
    <Feedback busy={query.isPending} error={query.error} retry={() => void query.refetch()}
      empty={query.data && (!assignmentId ? 'No classes assigned.' : history && !date ? 'No attendance history for this class.' : undefined)} />
  </>;
  const displayAssignment = record?.assignmentId ?? assignmentId;
  if (!date || !assignmentId || !query.data) return <TeacherRoster students={[]} header={header} renderStudent={() => null}
    refresh={() => void query.refetch()} refreshing={query.isRefetching} />;
  return <Register key={displayAssignment + date} assignmentId={displayAssignment} date={date} record={record}
    policy={query.data.correctionPolicy} now={now} header={header} refresh={() => void query.refetch()} refreshing={query.isRefetching} />;
}

function Register({ assignmentId, date, record, policy, now, header, refresh, refreshing }: {
  assignmentId: string; date: string; record?: Dashboard['attendance'][number]; policy: Dashboard['correctionPolicy'];
  now: Date; header: React.ReactNode; refresh: () => void; refreshing: boolean;
}) {
  const roster = useRoster(assignmentId);
  const save = useSaveAttendance();
  const [draft, setDraft] = useState<AttendanceInput['statuses']>({});
  const [reason, setReason] = useState('');
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const students = roster.data ?? [];
  const canCorrect = Boolean(record && now.getTime() - Date.parse(record.audit[0]?.at) <= policy.attendanceHours * 3600000 && record.review !== 'Pending approval');
  const editable = !record || editing;
  const values = editable ? draft : record.statuses;
  const complete = students.length > 0 && students.every(({ id }) => values[id]);
  const counts = options.map((option) => ({ option, count: Object.values(values).filter((value) => value === option).length }));
  return <TeacherRoster students={students} refresh={refresh} refreshing={refreshing} header={<>
    {header}
    <Card>
      <Row><Copy strong>{dateLabel(date)}</Copy>{record && <Badge tone={record.review === 'Pending approval' ? 'amber' : 'green'}>{record.review}</Badge>}</Row>
      <Row>{counts.map(({ option, count }) => <Badge key={option} tone={option === 'Present' ? 'green' : option === 'Absent' ? 'red' : 'amber'}>{option} {count}</Badge>)}</Row>
      {record && <Copy>Corrections are available for {policy.attendanceHours} hours after submission.{policy.attendanceApproval ? ' School approval is required.' : ''}</Copy>}
      {record && !canCorrect && record.review !== 'Pending approval' && <Copy>The correction window has closed. Contact your school administrator.</Copy>}
      {editable && students.length > 0 && <Button label="Mark all present" secondary disabled={save.isPending || confirming}
        onPress={() => setDraft(Object.fromEntries(students.map(({ id }) => [id, 'Present'])))} />}
      {canCorrect && !editing && <Button label="Request correction" secondary onPress={() => { setDraft(record?.statuses ?? {}); setEditing(true); }} />}
    </Card>
    <Feedback busy={roster.isPending} error={roster.error} retry={() => void roster.refetch()}
      empty={roster.data && !students.length ? 'No students in this section.' : undefined} />
  </>} renderStudent={(student) => <Card>
    <Copy strong>{student.roll}. {student.name}</Copy>
    {editable && !confirming ? <Row>{options.map((option) => <Choice key={option} label={option} selected={values[student.id] === option}
      onPress={() => setDraft((current) => ({ ...current, [student.id]: option }))} />)}</Row>
      : <Copy>{values[student.id] ?? 'Unmarked'}{record?.proposedStatuses?.[student.id] && record.proposedStatuses[student.id] !== values[student.id]
        ? ' → ' + record.proposedStatuses[student.id] + ' requested' : ''}</Copy>}
  </Card>} footer={<>
    <Feedback error={save.error} />
    {save.isSuccess && <Badge tone="green">Register saved</Badge>}
    {editable && !confirming && <>
      {editing && <Field label="Correction reason" value={reason} onChangeText={setReason} multiline />}
      <Button label={editing ? 'Review correction' : 'Review submission'} disabled={!complete || (editing && !reason.trim())} onPress={() => setConfirming(true)} />
      {editing && <Button label="Cancel correction" secondary onPress={() => { setEditing(false); setReason(''); }} />}
    </>}
    {confirming && <Card>
      <Copy strong>{editing ? 'Send the correction?' : 'Submit this register?'}</Copy>
      <Copy>{editing ? reason.trim() : 'Changes after submission follow your school’s correction policy.'}</Copy>
      <Button label={save.isPending ? 'Saving…' : 'Confirm'} disabled={save.isPending}
        onPress={() => save.mutate({ assignmentId, date, statuses: draft, reason: editing ? reason.trim() : undefined }, {
          onSuccess: () => { setConfirming(false); setEditing(false); setReason(''); },
        })} />
      <Button label="Keep reviewing" secondary disabled={save.isPending} onPress={() => setConfirming(false)} />
    </Card>}
    {record && <Audit entries={record.audit} students={students} />}
  </>} />;
}
