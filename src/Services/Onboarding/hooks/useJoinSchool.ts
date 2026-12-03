import type { JoinSchoolVariables } from './useJoinSchool.type';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { authEndpoints } from '@/Endpoints/auth/auth.endpoints';
import { schoolsEndpoints } from '@/Endpoints/schools/schools.endpoints';
import { useUser } from '@/Services/Auth/hooks/useUser';
import { normalizeRestoredSession } from '@/Endpoints/auth/utils';
import type { JoinSchoolResult } from '../types/onboarding.type';

export function useJoinSchool() {
  const queryClient = useQueryClient();
  const { setUser } = useUser();

  return useMutation<JoinSchoolResult, Error, JoinSchoolVariables>({
    mutationFn: async ({ inviteToken, schoolPublicId }) => {
      const identity = normalizeRestoredSession(await authEndpoints.joinSchool({ inviteToken }));
      if (!identity) {
        throw new Error('Не удалось обновить сессию');
      }
      setUser(identity);

      const schools = await schoolsEndpoints.getMySchools().catch(() => null);
      if (!schools) {
        return { school: null };
      }
      const joinedSchool = schools.find(school => school.schoolPublicId === schoolPublicId) ?? null;

      return { school: joinedSchool };
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['my-schools'] }),
  });
}
