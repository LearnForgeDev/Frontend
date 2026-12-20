import { useState } from 'react';
import { openScheduleChannel } from '../../utils/schedule.channel';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import type { EventSeries, UpdateScheduleEventVars, UseScheduleMutationsReturn } from './useScheduleMutations.type';
export type { UpdateScheduleEventVars, UseScheduleMutationsReturn } from './useScheduleMutations.type';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { scheduleEndpoints } from '@/Endpoints';
import { scheduleEventDtoToEvent } from '@/Endpoints';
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

  const createEvent = useMutation<ScheduleEvent, AppError, CreateScheduleEventInput>({
    networkMode: 'always',
    mutationFn: (input) =>
      scheduleEndpoints.createEvent(schoolId, {
        ...input,
        room: input.room ?? crypto.randomUUID(),
      }).then(scheduleEventDtoToEvent),
    onSuccess: notifyCreated,
    onError: () => toast.error(SCHEDULE_MUTATION_ERRORS.create),
    onSettled: invalidateEvents,
  });

  const createSeries = useMutation<void, Error, EventSeries>({
    networkMode: 'always',
    retry: false,
    mutationFn: async ({ events, confirmed, retry, onProgress }) => {
      const checkScope = () => {
        const user = useGlobalContext.getState().auth.user;
        if (!user || owner?.userPublicId !== user.userPublicId || owner.activeSchoolPublicId !== schoolId || user.activeSchoolPublicId !== schoolId) {
          throw new Error('Сменился аккаунт или школа.');
        }
      };
      checkScope();
      const existing = retry ? await scheduleEndpoints.listEvents(schoolId) : [];
      for (let index = confirmed; index < events.length; index++) {
        checkScope();
        const input = events[index];
        if (!existing.some(event => event.room === input.room)) {
          await scheduleEndpoints.createEvent(schoolId, input);
        }
        checkScope();
        onProgress(index + 1);
      }
    },
    onSuccess: notifyCreated,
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

  return { createEvent, createSeries, updateEvent, deleteEvent };
}
