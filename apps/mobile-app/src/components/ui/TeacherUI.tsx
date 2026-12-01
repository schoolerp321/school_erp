import type { PropsWithChildren, ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, CircleAlert, Inbox, type LucideIcon } from 'lucide-react-native';
import { router } from 'expo-router';

export const palette = {
  background: '#F4F7FB', white: '#FFFFFF', ink: '#182945', muted: '#536681',
  primary: '#3158CB', navy: '#172B56', blue: '#EAF0FF', border: '#DAE3F0',
  green: '#126348', mint: '#E3F5ED', red: '#A32F41', rose: '#FCE9ED',
  amber: '#80530B', cream: '#FFF1D6',
};

export function Page({ children, refresh, refreshing, back = false }: PropsWithChildren<{ refresh?: () => void; refreshing?: boolean; back?: boolean }>) {
  return <SafeAreaView style={styles.safe} edges={back ? ['top', 'bottom'] : ['top']}>
    <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}
        refreshControl={refresh ? <RefreshControl refreshing={Boolean(refreshing)} onRefresh={refresh} tintColor={palette.primary} /> : undefined}>
        {back && <Button label="Back" icon={ArrowLeft} secondary onPress={() => router.canGoBack() ? router.back() : router.replace('/teacher/home')} />}
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

export function Heading({ title, subtitle }: { title: string; subtitle?: string }) {
  return <View style={styles.heading}>
    <Text accessibilityRole="header" style={styles.title}>{title}</Text>
    {!!subtitle && <Text style={styles.body}>{subtitle}</Text>}
  </View>;
}
export function Section({ title, children }: PropsWithChildren<{ title: string }>) {
  return <View style={styles.group}><Text accessibilityRole="header" style={styles.subtitle}>{title}</Text>{children}</View>;
}
export function Card({ children }: PropsWithChildren) { return <View style={styles.card}>{children}</View>; }
export function Row({ children }: PropsWithChildren) { return <View style={styles.row}>{children}</View>; }
export function Copy({ children, strong = false }: PropsWithChildren<{ strong?: boolean }>) {
  return <Text style={strong ? styles.strong : styles.body}>{children}</Text>;
}
export function Badge({ children, tone = 'blue' }: PropsWithChildren<{ tone?: 'blue' | 'green' | 'amber' | 'red' }>) {
  const backgrounds = { blue: palette.blue, green: palette.mint, amber: palette.cream, red: palette.rose };
  const colors = { blue: palette.primary, green: palette.green, amber: palette.amber, red: palette.red };
  return <Text style={[styles.badge, { backgroundColor: backgrounds[tone], color: colors[tone] }]}>{children}</Text>;
}
export function Button({ label, onPress, icon: Icon, secondary, disabled }: {
  label: string; onPress: () => void; icon?: LucideIcon; secondary?: boolean; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} onPress={onPress} disabled={disabled}
    style={({ pressed }) => [styles.button, secondary && styles.secondary, (disabled || pressed) && styles.dim]}>
    {Icon && <Icon size={18} color={secondary ? palette.primary : palette.white} />}
    <Text style={[styles.buttonText, secondary && styles.secondaryText]}>{label}</Text>
  </Pressable>;
}
export function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
    style={[styles.choice, selected && styles.choiceSelected]}>
    <Text style={selected ? styles.secondaryText : styles.strong}>{label}</Text>
  </Pressable>;
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return <View style={styles.heading}>
    <Text style={styles.strong}>{label}</Text>
    <TextInput accessibilityLabel={label} placeholderTextColor={palette.muted} {...props}
      style={[styles.input, props.multiline && styles.multiline, props.style]} />
  </View>;
}
export function Feedback({ error, busy, empty, retry }: { error?: Error | null; busy?: boolean; empty?: string; retry?: () => void }) {
  if (busy) return <View accessibilityLabel="Loading" style={styles.card}>
    <ActivityIndicator color={palette.primary} /><View style={styles.skeleton} /><View style={[styles.skeleton, { width: '58%' }]} />
  </View>;
  if (!error && !empty) return null;
  return <Card>
    {error ? <CircleAlert color={palette.red} size={21} /> : <Inbox color={palette.muted} size={21} />}
    <Text accessibilityLiveRegion="polite" style={error ? styles.error : styles.body}>{error?.message ?? empty}</Text>
    {retry && <Button label="Try again" onPress={retry} secondary />}
  </Card>;
}
export function Tile({ icon: Icon, title, detail, action }: { icon: LucideIcon; title: string; detail: ReactNode; action: () => void }) {
  return <Pressable accessibilityRole="button" onPress={action} style={({ pressed }) => [styles.tile, pressed && styles.dim]}>
    <View style={styles.icon}><Icon size={22} color={palette.primary} /></View>
    <Copy strong>{title}</Copy><Copy>{detail}</Copy>
  </Pressable>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  content: { gap: 20, padding: 20, paddingBottom: 32, width: '100%', maxWidth: 780, alignSelf: 'center' },
  heading: { gap: 6 },
  group: { gap: 12 },
  title: { fontSize: 34, fontWeight: '800', letterSpacing: -1.2, color: palette.ink },
  subtitle: { fontSize: 21, fontWeight: '800', color: palette.ink, letterSpacing: -0.45 },
  body: { fontSize: 14, lineHeight: 21, color: palette.muted },
  strong: { fontSize: 15, fontWeight: '700', color: palette.ink },
  card: { padding: 16, gap: 10, borderWidth: 1, borderColor: palette.border, borderRadius: 17, backgroundColor: palette.white },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  badge: { alignSelf: 'flex-start', overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, fontSize: 12, fontWeight: '700' },
  button: { minHeight: 46, paddingHorizontal: 15, paddingVertical: 10, borderRadius: 11, gap: 7, backgroundColor: palette.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  secondary: { backgroundColor: palette.blue },
  buttonText: { fontSize: 14, fontWeight: '800', color: palette.white },
  secondaryText: { fontSize: 14, fontWeight: '800', color: palette.primary },
  dim: { opacity: 0.55 },
  choice: { borderRadius: 10, borderWidth: 1, borderColor: palette.border, paddingHorizontal: 12, paddingVertical: 11, minHeight: 44, justifyContent: 'center', backgroundColor: palette.white },
  choiceSelected: { backgroundColor: palette.blue, borderColor: palette.primary },
  input: { borderRadius: 11, borderWidth: 1, borderColor: palette.border, minHeight: 49, paddingHorizontal: 13, paddingVertical: 10, fontSize: 16, color: palette.ink, backgroundColor: palette.white },
  multiline: { minHeight: 108, textAlignVertical: 'top' },
  error: { color: palette.red, fontSize: 14, lineHeight: 21 },
  tile: { flexBasis: '45%', flexGrow: 1, borderRadius: 16, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.white, padding: 14, gap: 8, minHeight: 126 },
  icon: { alignSelf: 'flex-start', backgroundColor: palette.blue, borderRadius: 11, padding: 8 },
  skeleton: { height: 12, borderRadius: 6, backgroundColor: palette.blue },
});
