import { Card, Choice, Copy, Row } from '@/components/ui/TeacherUI';
import { assignmentLabel } from '@/utils/schoolDate';
import type { Assignment, AuditEntry } from '@/types/teacher';

export function ClassPicker({ assignments, selected, choose }: {
  assignments: Assignment[]; selected: string; choose: (id: string) => void;
}) {
  return <Row>{assignments.map((item) => <Choice key={item.id} label={assignmentLabel(item)}
    selected={selected === item.id} onPress={() => choose(item.id)} />)}</Row>;
}
export function Audit({ entries, students }: { entries: AuditEntry[]; students: { id: string; name: string }[] }) {
  return <Card>
    <Copy strong>Activity history</Copy>
    {[...entries].reverse().map((entry, index) =>
      <Card key={entry.at + index}>
        <Copy strong>{entry.action} · {entry.actor}</Copy>
        <Copy>{new Date(entry.at).toLocaleString()}{entry.reason ? '\n' + entry.reason : ''}</Copy>
        {entry.changes?.filter(({ from }) => from !== undefined).map(({ studentId, from, to }) =>
          <Copy key={studentId}>{students.find(({ id }) => id === studentId)?.name ?? studentId} · {from} → {to}</Copy>)}
      </Card>)}
  </Card>;
}
