import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { teacherService } from '@/services/api/teacher';

export const useDashboard = () => useQuery({ queryKey: ['teacher', 'dashboard'], queryFn: teacherService.dashboard });
export const useRoster = (id: string) => useQuery({
  queryKey: ['teacher', 'roster', id], queryFn: () => teacherService.roster(id), enabled: Boolean(id),
});
export const useMarks = (id: string) => useQuery({
  queryKey: ['teacher', 'marks', id], queryFn: () => teacherService.marks(id), enabled: Boolean(id),
});
export const useSaveAttendance = () => {
  const cache = useQueryClient();
  return useMutation({ mutationFn: teacherService.saveAttendance, onSuccess: () => cache.invalidateQueries({ queryKey: ['teacher', 'dashboard'] }) });
};
export const useSaveHomework = () => {
  const cache = useQueryClient();
  return useMutation({ mutationFn: teacherService.saveHomework, onSuccess: () => cache.invalidateQueries({ queryKey: ['teacher', 'dashboard'] }) });
};
export const useDeleteHomework = () => {
  const cache = useQueryClient();
  return useMutation({ mutationFn: teacherService.deleteHomework, onSuccess: () => cache.invalidateQueries({ queryKey: ['teacher', 'dashboard'] }) });
};
export const useSaveMarks = () => {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: teacherService.saveMarks,
    onSuccess: (record) => cache.setQueryData(['teacher', 'marks', record.examId], record),
  });
};
