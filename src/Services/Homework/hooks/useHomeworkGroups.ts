import { useQuery } from '@tanstack/react-query';
import { studentsEndpoints } from '@/Endpoints/students/students.endpoints';
import type { useHomework } from './useHomework';

export function useHomeworkGroups(
  { schoolPublicId, userPublicId }: Pick<ReturnType<typeof useHomework>, 'schoolPublicId' | 'userPublicId'>,
  enabled: boolean,
) {
  return useQuery({
    queryKey: ['homework-group-options', schoolPublicId, userPublicId],
    queryFn: () => studentsEndpoints.getStudentGroups(schoolPublicId),
    enabled: Boolean(enabled && schoolPublicId && userPublicId),
    networkMode: 'always',
    refetchOnWindowFocus: true,
    select: groups => [...groups].sort((a, b) => a.name.localeCompare(b.name, 'ru', { numeric: true })),
  });
}
