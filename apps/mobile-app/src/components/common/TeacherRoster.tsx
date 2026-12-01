import type { ReactNode } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { palette } from '@/components/ui/TeacherUI';
import type { Student } from '@/types/teacher';

export function TeacherRoster({ students, header, footer, renderStudent, refresh, refreshing, secondary }: {
  students: Student[]; header: ReactNode; footer?: ReactNode; renderStudent: (student: Student) => ReactNode;
  refresh?: () => void; refreshing?: boolean; secondary?: boolean;
}) {
  return <SafeAreaView style={{ flex: 1, backgroundColor: palette.background }} edges={secondary ? ['top', 'bottom'] : ['top']}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <FlatList data={students} keyExtractor={(item) => item.id}
        renderItem={({ item }) => <View>{renderStudent(item)}</View>}
        ListHeaderComponent={<View style={{ gap: 14 }}>{header}</View>}
        ListFooterComponent={<View style={{ gap: 14 }}>{footer}</View>}
        contentContainerStyle={{ width: '100%', maxWidth: 780, alignSelf: 'center', padding: 20, paddingBottom: 32, gap: 10 }}
        keyboardShouldPersistTaps="handled" onRefresh={refresh} refreshing={refresh ? Boolean(refreshing) : undefined} />
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
