import type { JoinSchoolVariables } from './useJoinSchool.type';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { authEndpoints } from '@/Endpoints/auth/auth.endpoints';
import { schoolsEndpoints } from '@/Endpoints/schools/schools.endpoints';
import { useUser } from '@/Services/Auth/hooks/useUser';
import { normalizeRestoredSession } from '@/Endpoints/auth/utils';
import { ownsOnboardingSession } from '../utils/onboarding.session';
import type { JoinSchoolResult } from '../types/onboarding.type';

export function useJoinSchool() {
  const queryClient = useQueryClient();
  const { user, setUser } = useUser();
  const userPublicId = user?.userPublicId;
  const checkSession = () => {
    if (!ownsOnboardingSession(userPublicId)) {
      throw new Error('Сессия изменилась');
    }
  };

  return useMutation<JoinSchoolResult, Error, JoinSchoolVariables>({
    mutationFn: async ({ inviteToken, schoolPublicId }) => {
      checkSession();
      const identity = normalizeRestoredSession(await authEndpoints.joinSchool({ inviteToken }));
      checkSession();
      if (!identity || identity.userPublicId !== userPublicId) {
        throw new Error('Не удалось обновить сессию');
      }
      setUser(identity);

      const schools = await schoolsEndpoints.getMySchools().catch(() => null);
      checkSession();
      await queryClient.invalidateQueries({ queryKey: ['my-schools'] });
      checkSession();
      return { school: schools?.find(school => school.schoolPublicId === schoolPublicId) ?? null };
    },
  });
}
