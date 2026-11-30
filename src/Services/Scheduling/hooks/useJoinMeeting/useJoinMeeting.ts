import { useMutation, type UseMutationResult } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useSchoolId } from '@/Services/Scheduling/hooks/useSchoolId/useSchoolId';
import type { ScheduleEvent } from '@/Services/Scheduling/Scheduling.type';

export function useJoinMeeting(): UseMutationResult<void, Error, ScheduleEvent> {
  const schoolPublicId = useSchoolId();
  const navigate = useNavigate();

  return useMutation<void, Error, ScheduleEvent>({
    mutationFn: async (event) => {
      if (!schoolPublicId || !event.room) {
        throw new Error('Meeting room is unavailable.');
      }
      const searchParams = new URLSearchParams({
        room: event.room,
        title: event.title,
      });

      navigate(`/app/calls?${searchParams.toString()}`);
    },
  });
}
