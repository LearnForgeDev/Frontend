import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { studentsEndpoints } from '@/Endpoints/students';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import type { ManagedStudentGroup, StudentGroupDirectory } from '@/Endpoints/students/students.contract.type';
import type { StudentGroupChange } from './useStudentGroups.type';
import { groupColor } from '../utils/groupColor.utils';

export function useStudentGroups(schoolPublicId: string) {
  const accountId = useGlobalContext(state => state.auth.user?.userPublicId);
  const client = useQueryClient();
  const queryKey = ['managed-student-groups', schoolPublicId, accountId];
  const queryFn = () => studentsEndpoints.getManagedGroups(schoolPublicId);
  const query = useQuery({
    queryKey,
    queryFn,
    enabled: Boolean(schoolPublicId && accountId),
    networkMode: 'always',
  });
  const save = useMutation({
    mutationKey: [...queryKey, 'save'],
    mutationFn: async (change: StudentGroupChange) => {
      if (change.kind === 'create') {
        return studentsEndpoints.createGroup(schoolPublicId, change.group);
      }
      const { group, original } = change;
      await client.cancelQueries({ queryKey }, { silent: true });
      const directory = await client.fetchQuery({ queryKey, queryFn, networkMode: 'always', staleTime: 0, retry: false });
      const current = directory.groups.find(item => item.publicId === group.publicId);
      const originalMembers = new Set(original.memberPublicIds);
      if (!current || current.name !== original.name || groupColor(current) !== groupColor(original) ||
        current.memberPublicIds.length !== originalMembers.size ||
        current.memberPublicIds.some(id => !originalMembers.has(id))) {
        return null;
      }
      return studentsEndpoints.updateGroup(schoolPublicId, {
        ...group,
        color: groupColor(group) === groupColor(original) ? undefined : group.color,
      });
    },
    onSuccess: async group => {
      if (!group) {
        return;
      }
      await client.cancelQueries({ queryKey });
      client.setQueryData<StudentGroupDirectory>(queryKey, directory => directory && ({
        ...directory,
        groups: [...directory.groups.filter(item => item.publicId !== group.publicId), group],
      }));
    },
  });
  const remove = useMutation({
    mutationKey: [...queryKey, 'remove'],
    mutationFn: (publicId: string) => studentsEndpoints.deleteGroup(schoolPublicId, publicId),
    onSuccess: async (_, removedId) => {
      await client.cancelQueries({ queryKey });
      client.setQueryData<StudentGroupDirectory>(queryKey, directory => directory && ({
        ...directory,
        groups: directory.groups.filter(group => group.publicId !== removedId),
      }));
    },
  });
  const toggleMembership = async (group: ManagedStudentGroup, studentPublicId: string) => {
    const memberPublicIds = group.memberPublicIds.includes(studentPublicId)
      ? group.memberPublicIds.filter(id => id !== studentPublicId)
      : [...group.memberPublicIds, studentPublicId];
    return Boolean(await save.mutateAsync({ kind: 'edit', original: group, group: { ...group, memberPublicIds } }));
  };
  return { ...query, save: save.mutateAsync, remove: remove.mutateAsync, toggleMembership, isWriting: save.isPending || remove.isPending };
}
