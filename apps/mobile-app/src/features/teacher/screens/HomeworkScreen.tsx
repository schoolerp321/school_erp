import { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Paperclip, Plus } from 'lucide-react-native';
import { Badge, Button, Card, Choice, Copy, Feedback, Field, Heading, Page, Row } from '@/components/ui/TeacherUI';
import { useDashboard, useDeleteHomework, useSaveHomework } from '@/hooks/useTeacherData';
import { assignmentLabel } from '@/utils/schoolDate';
import type { Assignment, Attachment, Homework } from '@/types/teacher';
import { ClassPicker } from './RegisterControls';

const schema = z.object({
  assignmentId: z.string().min(1, 'Select a class, section and subject.'),
  title: z.string().trim().min(1, 'Enter a title.').max(120),
  body: z.string().trim().min(1, 'Enter homework instructions.').max(6000),
});

function HomeworkEditor({ assignments, assignment, item, close }: {
  assignments: Assignment[]; assignment?: string; item?: Homework; close: () => void;
}) {
  const form = useForm({ resolver: zodResolver(schema), defaultValues: {
    assignmentId: item?.assignmentId ?? assignments.find(({ id }) => id === assignment)?.id ?? assignments[0]?.id ?? '',
    title: item?.title ?? '', body: item?.body ?? '',
  } });
  const save = useSaveHomework();
  const [attachments, setAttachments] = useState<Attachment[]>(item?.attachments ?? []);
  const [pickerError, setPickerError] = useState<Error>();
  const [picking, setPicking] = useState(false);
  const [publish, setPublish] = useState(false);

  async function pick() {
    setPickerError(undefined);
    setPicking(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({ multiple: true, copyToCacheDirectory: true, base64: false });
      if (result.canceled) return;
      setAttachments((current) => [...current, ...result.assets.filter((asset) => !current.some(({ uri }) => uri === asset.uri))
        .map(({ name, uri, mimeType, size }) => ({ name, uri, mimeType, size }))]);
    } catch { setPickerError(new Error('Could not select an attachment. Try again.')); }
    finally { setPicking(false); }
  }
  const errors = form.formState.errors;
  const message = errors.assignmentId?.message || errors.title?.message || errors.body?.message;
  const submit = (state: 'Draft' | 'Published') => form.handleSubmit((input) =>
    save.mutate({ ...input, state, attachments, id: item?.id }, { onSuccess: close }));
  return <Card>
    <Heading title={item ? 'Edit homework' : 'New homework'} />
    <Copy strong>Class, section and subject</Copy>
    <Controller control={form.control} name="assignmentId" render={({ field }) =>
      <ClassPicker assignments={assignments} selected={field.value} choose={field.onChange} />} />
    <Controller control={form.control} name="title" render={({ field }) =>
      <Field label="Title" value={field.value} onChangeText={field.onChange} maxLength={120} editable={!save.isPending && !publish} />} />
    <Controller control={form.control} name="body" render={({ field }) =>
      <Field label="Instructions" value={field.value} onChangeText={field.onChange} maxLength={6000} multiline editable={!save.isPending && !publish} />} />
    {attachments.map((file, index) => <Row key={file.uri + index}>
      <Copy>{file.name}</Copy>
      <Button label="Remove file" secondary disabled={save.isPending || publish} onPress={() => setAttachments((current) => current.filter((_, position) => position !== index))} />
    </Row>)}
    <Button label="Attach files" icon={Paperclip} secondary disabled={picking || save.isPending || publish} onPress={() => void pick()} />
    <Feedback error={message ? new Error(message) : pickerError ?? save.error} />
    {publish ? <>
      <Copy strong>Publish to the selected class?</Copy>
      <Button label={save.isPending ? 'Publishing…' : 'Confirm publication'} disabled={save.isPending} onPress={submit('Published')} />
      <Button label="Keep editing" secondary disabled={save.isPending} onPress={() => setPublish(false)} />
    </> : <>
      {item?.state !== 'Published' && <Button label={save.isPending ? 'Saving…' : 'Save draft'} secondary disabled={picking || save.isPending} onPress={submit('Draft')} />}
      <Button label={item?.state === 'Published' ? 'Update published homework' : 'Publish homework'} disabled={picking || save.isPending}
        onPress={form.handleSubmit(() => setPublish(true))} />
      <Button label="Cancel" secondary disabled={save.isPending} onPress={close} />
    </>}
  </Card>;
}

export default function HomeworkScreen() {
  const query = useDashboard();
  const remove = useDeleteHomework();
  const { assignment } = useLocalSearchParams<{ assignment?: string }>();
  const [filter, setFilter] = useState<'All' | 'Draft' | 'Published'>('All');
  const [classFilter, setClassFilter] = useState<{ id: string; source?: string }>();
  const selectedClass = classFilter?.source === assignment ? classFilter?.id ?? assignment : assignment;
  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState<Homework | 'new'>();
  const [deleting, setDeleting] = useState<string>();
  const assignments = query.data?.assignments ?? [];
  const items = query.data?.homework.filter((item) => (!selectedClass || item.assignmentId === selectedClass) &&
    (filter === 'All' || filter === item.state) && (item.title + ' ' + item.body).toLowerCase().includes(search.trim().toLowerCase())) ?? [];
  return <Page back refresh={() => void query.refetch()} refreshing={query.isRefetching}>
    <Heading title="Homework" subtitle="Prepare drafts and publish homework for your classes." />
    {editor ? <HomeworkEditor key={editor === 'new' ? 'new' : editor.id} item={editor === 'new' ? undefined : editor}
      assignments={assignments} assignment={selectedClass} close={() => setEditor(undefined)} /> : <>
      <Button label="New homework" icon={Plus} disabled={!assignments.length} onPress={() => setEditor('new')} />
      <Field label="Search homework" value={search} onChangeText={setSearch} />
      <Row>{(['All', 'Draft', 'Published'] as const).map((item) => <Choice key={item} label={item} selected={filter === item} onPress={() => setFilter(item)} />)}</Row>
      <Row><Choice label="All classes" selected={!selectedClass} onPress={() => setClassFilter({ id: '', source: assignment })} /></Row>
      <ClassPicker assignments={assignments} selected={selectedClass ?? ''} choose={(id) => setClassFilter({ id, source: assignment })} />
      <Feedback busy={query.isPending} error={query.error} retry={() => void query.refetch()} empty={query.data && !items.length ? 'No homework matches these filters.' : undefined} />
      <Feedback error={remove.error} />
      {items.map((item) => {
        const linked = assignments.find(({ id }) => id === item.assignmentId);
        return <Card key={item.id}>
          <Row><Badge tone={item.state === 'Published' ? 'green' : 'amber'}>{item.state}</Badge>{linked && <Copy>{assignmentLabel(linked)}</Copy>}</Row>
          <Copy strong>{item.title}</Copy><Copy>{item.body}</Copy>
          {item.attachments.map((file, index) => <Copy key={file.uri + index}>Attachment · {file.name}</Copy>)}
          {deleting === item.id ? <>
            <Copy strong>Delete this homework?</Copy>
            <Row><Button label={remove.isPending ? 'Deleting…' : 'Confirm deletion'} disabled={remove.isPending}
              onPress={() => remove.mutate(item.id, { onSuccess: () => setDeleting(undefined) })} />
              <Button label="Keep homework" secondary disabled={remove.isPending} onPress={() => { setDeleting(undefined); remove.reset(); }} /></Row>
          </> : <Row>
            {item.canEdit && <Button label="Edit homework" secondary onPress={() => setEditor(item)} />}
            {item.canDelete && <Button label="Delete homework" secondary disabled={remove.isPending} onPress={() => setDeleting(item.id)} />}
          </Row>}
        </Card>;
      })}
    </>}
  </Page>;
}
