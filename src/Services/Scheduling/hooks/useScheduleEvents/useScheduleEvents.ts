import { useQuery } from '@tanstack/react-query';
import { scheduleEndpoints, scheduleEventDtoToEvent } from '@/Endpoints';
import type { AppError } from '@/Endpoints';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { useSchoolId } from '../useSchoolId/useSchoolId';
import { getScheduleOverviewRange, getWeekStart } from '../../utils/time.utils';
import type { ScheduleEvent } from '../../Scheduling.type';
import type { UseScheduleEventsReturn } from './useScheduleEvents.type';

function weekRange(date: Date) {
  const monday = getWeekStart(date);
  const next = new Date(monday);
  next.setDate(monday.getDate() + 7);
  return { fromUtc: monday.toISOString(), toUtc: next.toISOString() };
}

export function useScheduleEvents(schoolPublicId?: string, date?: Date, eventId?: string | null): UseScheduleEventsReturn {
  const routeSchoolId = useSchoolId();
  const schoolId = schoolPublicId ?? routeSchoolId;
  const userId = useGlobalContext(state => state.auth.user?.userPublicId);
  const scope = ['schedule-events', schoolId, userId];
  const range = date ? weekRange(date) : getScheduleOverviewRange();
  const calendar = useQuery<ScheduleEvent[], AppError>({
    queryKey: [...scope, range],
    queryFn: async () => {
      const dtos = await scheduleEndpoints.listEvents(schoolId, range);
      return dtos.map(scheduleEventDtoToEvent);
    },
    networkMode: 'always',
    staleTime: 2 * 60 * 1000,
    enabled: !!schoolId,
  });
  const events = calendar.isSuccess ? calendar.data : [];
  const listed = eventId && events.some(event => event.id === eventId);
  const lookup = Boolean(schoolId && eventId && !calendar.isPending && !listed);
  const occurrence = useQuery<ScheduleEvent | null, AppError>({
    queryKey: [...scope, 'occurrence', eventId],
    queryFn: async () => {
      const dto = await scheduleEndpoints.getEvent(schoolId, eventId!);
      return dto && scheduleEventDtoToEvent(dto);
    },
    networkMode: 'always',
    enabled: lookup,
    retry: false,
    gcTime: 0,
  });
  const linked = !listed && occurrence.isSuccess && !occurrence.isFetching && occurrence.data;
  const request = lookup && occurrence.isError ? occurrence : calendar;

  return {
    events: linked ? [...events, linked] : events,
    isLoading: calendar.isLoading || (lookup && occurrence.isFetching),
    isError: request.isError,
    isLinkReady: lookup ? occurrence.isSuccess && !occurrence.isFetching : calendar.isSuccess,
    error: request.error,
    refetch: () => { void request.refetch(); },
  };
}
