import { useState } from 'react';
import { openScheduleChannel } from '../../utils/schedule.channel';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import type { UpdateScheduleEventVars, UseScheduleMutationsReturn } from './useScheduleMutations.type';
export type { UpdateScheduleEventVars, UseScheduleMutationsReturn } from './useScheduleMutations.type';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ScheduleEventDto } from '@/Endpoints/schedule';
import { scheduleEndpoints, scheduleEventDtoToEvent } from '@/Endpoints';
import { useSchoolId } from '@/Services/Scheduling/hooks/useSchoolId/useSchoolId';
import { useToast } from '@/Storage/useToastStore';
import { SCHEDULE_MUTATION_ERRORS } from './useScheduleMutations.const';
import type { ScheduleEvent, CreateScheduleEventInput } from '@/Services/Scheduling/Scheduling.type';
import type { AppError } from '@/Endpoints';

export function useScheduleMutations(): UseScheduleMutationsReturn {
  const schoolId = useSchoolId();
  const queryClient = useQueryClient();
  const toast = useToast();
  const invalidateEvents = () => queryClient.invalidateQueries({ queryKey: ['schedule-events', schoolId] });

  const [owner] = useState(() => useGlobalContext.getState().auth.user);
  const notifyCreated = () => {
    if (owner?.activeSchoolPublicId !== schoolId) {
      return;
    }
    const channel = openScheduleChannel(owner.userPublicId, schoolId);
    channel?.postMessage(null);
    channel?.close();
  };

  const createEvent = useMutation<ScheduleEventDto, AppError, CreateScheduleEventInput>({
    networkMode: 'always',
    retry: false,
    mutationFn: input => scheduleEndpoints.createEvent(schoolId, input),
    onSuccess: (event, input) => {
      if (input.isRecurring && (!event.isRecurring || !event.seriesId)) {
        toast.warning('Сервер сохранил только одно занятие. Проверьте расписание.');
      }
      notifyCreated();
    },
    onError: () => toast.error(SCHEDULE_MUTATION_ERRORS.create),
    onSettled: invalidateEvents,
  });

  const updateEvent = useMutation<ScheduleEvent, AppError, UpdateScheduleEventVars>({
    networkMode: 'always',
    mutationFn: ({ eventId, input }) =>
      scheduleEndpoints.updateEvent(schoolId, eventId, input).then(scheduleEventDtoToEvent),
    onError: () => toast.error(SCHEDULE_MUTATION_ERRORS.update),
    onSettled: invalidateEvents,
  });

  const deleteEvent = useMutation<void, AppError, string>({
    networkMode: 'always',
    mutationFn: (eventId) => scheduleEndpoints.deleteEvent(schoolId, eventId),
    onError: () => toast.error(SCHEDULE_MUTATION_ERRORS.delete),
    onSettled: invalidateEvents,
  });

  return { createEvent, updateEvent, deleteEvent };
}
