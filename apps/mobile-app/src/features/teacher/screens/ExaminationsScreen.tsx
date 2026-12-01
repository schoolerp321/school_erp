import { useState } from 'react';
import { router } from 'expo-router';
import { Badge, Button, Card, Choice, Copy, Feedback, Field, Heading, Row } from '@/components/ui/TeacherUI';
import { TeacherRoster } from '@/components/common/TeacherRoster';
import { useDashboard, useMarks, useRoster, useSaveMarks } from '@/hooks/useTeacherData';
import type { Exam, Marks } from '@/types/teacher';
import { assignmentLabel } from '@/utils/schoolDate';
import { Audit } from './RegisterControls';

export default function ExaminationsScreen() {
  const query = useDashboard();
  const [selected, setSelected] = useState<string>();
  const exam = query.data?.exams.find(({ id }) => id === selected) ?? query.data?.exams[0];
  const assignment = query.data?.assignments.find(({ id }) => id === exam?.assignmentId);
  const header = <>
    <Button label="Back" secondary onPress={() => router.canGoBack() ? router.back() : router.replace('/teacher/home')} />
    <Heading title="Examinations" subtitle="Enter and review marks for assigned assessments." />
    <Row>{query.data?.exams.map((item) => <Choice key={item.id} label={item.title} selected={item.id === exam?.id} onPress={() => setSelected(item.id)} />)}</Row>
    <Feedback busy={query.isPending} error={query.error} retry={() => void query.refetch()}
      empty={query.data && !exam ? 'No assessments assigned.' : undefined} />
    {exam && <Card>
      <Copy strong>{exam.title}</Copy><Copy>{assignment && assignmentLabel(assignment)} · Maximum {exam.maximum}</Copy>
      {!exam.canEnter && <Badge tone="amber">Marks entry restricted</Badge>}
    </Card>}
  </>;
  const refresh = () => void query.refetch();
  if (!exam || !query.data) return <TeacherRoster students={[]} header={header} renderStudent={() => null} secondary refresh={refresh} refreshing={query.isRefetching} />;
  return <Assessment key={exam.id} exam={exam} header={header} approval={query.data.correctionPolicy.marksApproval} refresh={refresh} refreshing={query.isRefetching} />;
}

function Assessment({ exam, header, approval, refresh, refreshing }: {
  exam: Exam; header: React.ReactNode; approval: boolean; refresh: () => void; refreshing: boolean;
}) {
  const roster = useRoster(exam.canEnter ? exam.assignmentId : '');
  const marks = useMarks(exam.id);
  const save = useSaveMarks();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [reason, setReason] = useState('');
  const [correcting, setCorrecting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const record = marks.data;
  const students = exam.canEnter ? roster.data ?? [] : [];
  const editable = exam.canEnter && marks.isSuccess && (!record || correcting);
  const valid = (value: string) => /^\d+(\.\d+)?$/.test(value.trim()) && Number(value) <= exam.maximum;
  const complete = students.length > 0 && students.every(({ id }) => valid(draft[id] ?? ''));
  function edit(previous: Marks) {
    setDraft(Object.fromEntries(Object.entries(previous.scores).map(([id, value]) => [id, String(value)])));
    setCorrecting(true);
  }
  return <TeacherRoster students={students} secondary refresh={() => { refresh(); void marks.refetch(); if (exam.canEnter) void roster.refetch(); }}
    refreshing={refreshing || marks.isRefetching || roster.isRefetching} header={<>
      {header}
      <Feedback busy={marks.isPending} error={marks.error} retry={() => void marks.refetch()} />
      {exam.canEnter && <Feedback busy={roster.isPending} error={roster.error} retry={() => void roster.refetch()}
        empty={roster.data && !students.length ? 'No students in this section.' : undefined} />}
      {record && <Card>
        <Badge tone={record.review === 'Pending approval' ? 'amber' : 'green'}>{record.review}</Badge>
        {record.review === 'Pending approval' && <Copy>The school will review this submission.</Copy>}
        {exam.canEnter && record.review !== 'Pending approval' && !correcting && <Button label="Request marks correction" onPress={() => edit(record)} secondary />}
      </Card>}
    </>} renderStudent={(student) => {
      const value = draft[student.id] ?? '';
      return <Card>
        <Copy strong>{student.roll}. {student.name}</Copy>
        {editable && !confirming ? <><Field label={'Marks for ' + student.name} value={value} keyboardType="decimal-pad"
          onChangeText={(text) => setDraft((current) => ({ ...current, [student.id]: text }))} />
          {!!value && !valid(value) && <Copy>Enter a number from 0 to {exam.maximum}.</Copy>}</>
          : <Copy>{(editable ? value : record?.scores[student.id]) ?? '—'} / {exam.maximum}{record?.proposedScores?.[student.id] !== undefined && record.proposedScores[student.id] !== record.scores[student.id] ? ' · Requested ' + record.proposedScores[student.id] : ''}</Copy>}
      </Card>;
    }} footer={<>
      <Feedback error={save.error} />
      {save.isSuccess && <Badge tone="green">Marks saved</Badge>}
      {editable && !confirming && <>
        {correcting && <Field label="Correction reason" value={reason} onChangeText={setReason} multiline />}
        <Button label="Review marks" disabled={!complete || (correcting && !reason.trim())} onPress={() => setConfirming(true)} />
        {correcting && <Button label="Cancel correction" secondary onPress={() => { setCorrecting(false); setReason(''); }} />}
      </>}
      {confirming && <Card>
        <Copy strong>{correcting ? 'Send the marks correction?' : 'Submit marks for ' + students.length + ' students?'}</Copy>
        {approval && <Copy>School approval is required.</Copy>}
        <Button label={save.isPending ? 'Saving…' : 'Confirm'} disabled={save.isPending} onPress={() =>
          save.mutate({ examId: exam.id, scores: Object.fromEntries(students.map(({ id }) => [id, Number(draft[id])])),
            reason: correcting ? reason.trim() : undefined },
          { onSuccess: () => { setConfirming(false); setCorrecting(false); setReason(''); } })} />
        <Button label="Keep reviewing" secondary disabled={save.isPending} onPress={() => setConfirming(false)} />
      </Card>}
      {record && <Audit entries={record.audit} students={students} />}
    </>} />;
}
