import { getAgendaEvents, getWeekAgendaEvents, formatAgendaDate } from '../../utils/agenda.utils';
import { useEffect, useState } from 'react';
import { useQueryClient, useMutation } from '@tanstack/react-query';
import { createSchoolLink } from '@/Endpoints/SchoolLinks/schoolLinks';
import { createSchoolLinkQueryKey, schoolLinkQueryKey } from '@/Services/Schools/schools.links';
import { useSchoolId } from '../useSchoolId/useSchoolId';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { useSearchParams } from 'react-router-dom';
import { useSchedulingContext } from '@/Storage/SchedulingContext/SchedulingContext';
import { useScheduleEvents } from '../useScheduleEvents/useScheduleEvents';
import { useScheduleMutations } from '../useScheduleMutations/useScheduleMutations';
import { useIsTeacherOrOwner } from '../useIsTeacherOrOwner/useIsTeacherOrOwner';
import { useHandleEventIdParam } from '../useHandleEventIdParam/useHandleEventIdParam';
import { formatLocalTimeInput, formatEventFullDateTime } from '../../utils/time.utils';
import type { ScheduleEvent } from '../../Scheduling.type';
import { DEFAULT_EVENT_DURATION_MS } from './useSchedulePage.const';

import type { ScheduleDialog } from './useSchedulePage.type';

export function useSchedulePage() {
  const schedule = useScheduleEvents();
  const context = useSchedulingContext();
  const canManage = useIsTeacherOrOwner();
  const { deleteEvent } = useScheduleMutations();
  const [search, setSearch] = useSearchParams();
  const client = useQueryClient();
  const schoolId = useSchoolId();
  const userId = useGlobalContext(state => state.auth.user?.userPublicId);
  const issuance = useMutation({
    networkMode: 'always',
    mutationFn: async (id: string) => {
      const target = 'event/' + id;
      const link = await client.fetchQuery({
        queryKey: createSchoolLinkQueryKey(userId, schoolId, target),
        queryFn: () => createSchoolLink(schoolId, target),
        networkMode: 'always',
        staleTime: 0,
        retry: false,
      });
      if (link.schoolPublicId !== schoolId || link.target !== target || !link.id) {
        throw new Error('Ссылка не соответствует занятию');
      }
      return link;
    },
  });
  const [localDialog, setDialog] = useState<ScheduleDialog>(null);
  const linkedCreate = canManage && search.get('create') === '1';
  const dialog: ScheduleDialog = localDialog ?? (linkedCreate ? { type: 'create', date: context.selectedDate } : null);
  const [summaryEventId, setSummaryEventId] = useState<string | null>(null);
  const link = useHandleEventIdParam(schedule.events, schedule.isSuccess);
  const selectedEvent = schedule.events.find(event => event.id === context.selectedEventId) ?? null;
  const agendaEvents = getAgendaEvents(schedule.events, context.selectedDate);
  const weekAgendaEvents = getWeekAgendaEvents(schedule.events, context.selectedDate);
  const visibleEvents = context.view === 'day' ? agendaEvents : weekAgendaEvents;
  const summaryEvent = visibleEvents.find(event => event.id === (context.selectedEventId ?? summaryEventId)) ?? null;
  const { reset: resetIssuance } = issuance;
  const period = context.selectedDate.getTime();
  useEffect(() => resetIssuance, [resetIssuance, period, context.view, summaryEvent?.id, userId, schoolId, search]);
  const dialogEvent = dialog && dialog.type !== 'create'
    ? schedule.events.find(event => event.id === dialog.eventId) ?? null : null;
  const closeDialog = () => {
    setDialog(null);
    if (linkedCreate) {
      const remaining = new URLSearchParams(search);
      remaining.delete('create');
      setSearch(remaining, { replace: true });
    }
  };
  const selectEvent = (id: string) => {
    setSummaryEventId(id);
    context.setSelectedEventId(null);
  };
  const openDetails = (id: string) => {
    setSummaryEventId(id);
    if (issuance.isPending && issuance.variables === id) {
      return;
    }
    issuance.mutate(id, { onSuccess: issued => {
      client.setQueryData(schoolLinkQueryKey(userId, issued.id), issued);
      link.open(id, issued.id);
    } });
  };
  const closeDetails = () => {
    setSummaryEventId(context.selectedEventId);
    context.setSelectedEventId(null);
    link.dismiss();
  };
  const openCreate = () => {
    resetIssuance();
    setDialog({ type: 'create', date: context.selectedDate });
  };
  const openTimeSlot = (date: Date) => {
    resetIssuance();
    const dayEnd = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59);
    const end = new Date(Math.min(date.getTime() + DEFAULT_EVENT_DURATION_MS, dayEnd.getTime()));
    setDialog({ type: 'create', date, startTime: formatLocalTimeInput(date), endTime: formatLocalTimeInput(end) });
  };
  const openEdit = (event: ScheduleEvent) => {
    resetIssuance();
    setSummaryEventId(event.id);
    context.setSelectedEventId(null);
    link.dismiss();
    setDialog({ type: 'edit', eventId: event.id });
  };
  const requestDelete = (eventId: string) => {
    resetIssuance();
    setSummaryEventId(eventId);
    deleteEvent.reset();
    context.setSelectedEventId(null);
    link.dismiss();
    setDialog({ type: 'delete', eventId });
  };
  const confirmDelete = () => {
    if (dialog?.type !== 'delete' || deleteEvent.isPending) {
      return;
    }
    deleteEvent.mutate(dialog.eventId, { onSuccess: closeDialog });
  };

  return {
    ...schedule, canManage, dialog, selectedEvent, dialogEvent, closeDialog, openCreate, openEdit,
    deleteDateLabel: dialogEvent ? formatEventFullDateTime(dialogEvent.start, dialogEvent.end) : '',
    requestDelete, confirmDelete, isDeleting: deleteEvent.isPending, deleteFailed: deleteEvent.isError,
    isLinkUnavailable: link.isUnavailable, dismissLink: link.dismiss,
    closeDetails, openDetails,
    summaryEvent,
    isOpeningDetails: issuance.isPending && issuance.variables === summaryEvent?.id,
    openDetailsFailed: issuance.isError && issuance.variables === summaryEvent?.id,
    view: context.view, selectedDate: context.selectedDate,
    agendaEvents,
    agendaDateLabel: formatAgendaDate(context.selectedDate),
    weekAgendaEvents,
    gridProps: {
      events: schedule.events, onSelectEvent: selectEvent, selectedEventId: summaryEvent?.id ?? null,
      onSelectTimeSlot: canManage ? openTimeSlot : undefined,
    },
  };
}
