import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { authEndpoints } from '@/Endpoints/auth/auth.endpoints';
import { schoolsEndpoints } from '@/Endpoints/schools/schools.endpoints';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { ownsOnboardingSession } from '../utils/onboarding.session';
import type { SchoolRequestPointer } from '../types/onboarding.type';
import { saveSchoolRequestPointer } from '../utils/schoolRequestStorage.utils';

export function useRequestSchool() {
  const navigate = useNavigate();
  const userPublicId = useGlobalContext((state) => state.auth.user?.userPublicId);

  return useMutation<SchoolRequestPointer, Error, string>({
    mutationFn: async (schoolName) => {
      if (!ownsOnboardingSession(userPublicId)) {
        throw new Error('Сессия изменилась');
      }
      const schoolsBeforeRequest = await schoolsEndpoints.getMySchools();
      if (!ownsOnboardingSession(userPublicId)) {
        throw new Error('Сессия изменилась');
      }
      const rememberRequest = (requestPublicId: string) => {
        if (!requestPublicId) {
          throw new Error('School request public id is missing');
        }
        const pointer = {
          userPublicId, requestPublicId, schoolName,
          knownSchoolPublicIds: schoolsBeforeRequest.map(school => school.schoolPublicId),
        };
        saveSchoolRequestPointer(userPublicId, pointer);
        return pointer;
      };
      const request = await authEndpoints.requestSchool({ schoolName }, userPublicId, rememberRequest);
      return rememberRequest(request.requestPublicId);
    },
    onSuccess: (pointer) => {
      if (ownsOnboardingSession(pointer.userPublicId)) {
        navigate(`/onboarding/waiting/${pointer.requestPublicId}`);
      }
    },
  });
}
