import { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { GraduationCap, ArrowRight } from 'lucide-react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { Badge, Button, Card, Copy, Feedback, Field, Heading, Page, palette } from '@/components/ui/TeacherUI';
import { auth } from '@/services/auth/session';
import { firebaseAuthEnabled } from '@/services/auth/firebase';
import { mockMode } from '@/services/api/client';
import { demoCredentials } from '@/services/mock/teacherFixtures';
import { useTeacherSession } from '@/store/teacherSession';

const identifierSchema = !firebaseAuthEnabled
  ? z.string().trim().min(1, 'Enter your demo username.')
  : z.string().trim().email('Enter your Firebase account email.');
const loginSchema = z.object({ identifier: identifierSchema, password: z.string().min(1, 'Enter your password.') });
const recoverySchema = z.object({ identifier: identifierSchema });

function Recover({ back }: { back: () => void }) {
  const form = useForm({ resolver: zodResolver(recoverySchema), defaultValues: { identifier: '' } });
  const recovery = useMutation({ mutationFn: auth.recover });
  return <Card>
    <Heading title="Reset password" subtitle="Use the sign-in details registered with your school." />
    <Controller control={form.control} name="identifier" render={({ field }) =>
      <Field label={firebaseAuthEnabled ? 'Firebase account email' : 'Demo username'} value={field.value} onChangeText={field.onChange} autoCapitalize="none" keyboardType="email-address" />} />
    <Feedback error={form.formState.errors.identifier ? new Error(form.formState.errors.identifier.message) : recovery.error} />
    {recovery.isSuccess && <Copy>{!firebaseAuthEnabled ? 'Demo recovery request recorded. Contact your school administrator for account support.' :
      'If the account is registered, you will receive recovery instructions. Contact your school administrator if you need help.'}</Copy>}
    <Button label={recovery.isPending ? 'Requesting…' : 'Request recovery'} disabled={recovery.isPending}
      onPress={form.handleSubmit(({ identifier }) => recovery.mutate(identifier))} />
    <Button label="Return to sign in" onPress={back} secondary />
  </Card>;
}

export default function TeacherLoginScreen() {
  const [recovering, setRecovering] = useState(false);
  const [visible, setVisible] = useState(false);
  const signIn = useTeacherSession((state) => state.signIn);
  const form = useForm({ resolver: zodResolver(loginSchema), defaultValues: { identifier: '', password: '' } });
  const login = useMutation({ mutationFn: ({ identifier, password }: z.infer<typeof loginSchema>) => signIn(identifier, password) });
  const validation = form.formState.errors.identifier?.message || form.formState.errors.password?.message;
  return <Page>
    <View style={styles.hero}>
      <GraduationCap color="#AFC5FF" size={38} />
      <Text style={styles.brand}>School ERP</Text>
      <Text style={styles.tagline}>Teacher workspace</Text>
    </View>
    {recovering ? <Recover back={() => setRecovering(false)} /> : <Card>
      <Heading title="Welcome back" subtitle={firebaseAuthEnabled ? 'Sign in with your school Firebase account.' : 'Sign in with the demo teacher account.'} />
      <Controller control={form.control} name="identifier" render={({ field }) =>
        <Field label={firebaseAuthEnabled ? 'Firebase account email' : 'Demo username'} value={field.value} onChangeText={field.onChange} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" />} />
      <Controller control={form.control} name="password" render={({ field }) =>
        <Field label="Password" value={field.value} onChangeText={field.onChange} secureTextEntry={!visible} autoComplete="current-password" />} />
      <Button label={visible ? 'Hide password' : 'Show password'} onPress={() => setVisible(!visible)} secondary />
      <Feedback error={validation ? new Error(validation) : login.error} />
      <Button label={login.isPending ? 'Signing in…' : 'Sign in'} icon={ArrowRight} disabled={login.isPending}
        onPress={form.handleSubmit((input) => login.mutate(input))} />
      <Button label="Forgot password?" onPress={() => setRecovering(true)} secondary />
    </Card>}
    {mockMode && !firebaseAuthEnabled && <Card><Badge>Demo access</Badge><Copy>{demoCredentials.identifier} / {demoCredentials.password}</Copy></Card>}
  </Page>;
}

const styles = StyleSheet.create({
  hero: { backgroundColor: palette.navy, borderRadius: 22, padding: 24, gap: 7 },
  brand: { color: palette.white, fontSize: 35, fontWeight: '800', letterSpacing: -1 },
  tagline: { color: '#CBD8F2', fontSize: 16, fontWeight: '600' },
});
