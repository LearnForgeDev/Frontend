import { useEffect, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useSchedulingContext } from '@/Storage/SchedulingContext/SchedulingContext';
import type { ScheduleEvent } from '../../Scheduling.type';
import { useSchoolId } from '../useSchoolId/useSchoolId';

export function useHandleEventIdParam(events: ScheduleEvent[], isSuccess: boolean) {
  const { setSelectedEventId, setSelectedDate } = useSchedulingContext();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const updateParams = (params: URLSearchParams, replace = false) => {
    void navigate({ pathname: location.pathname, search: params.toString(), hash: location.hash },
      { state: location.state, replace, preventScrollReset: true });
  };
  const schoolId = useSchoolId();
  const targetEventId = searchParams.get('eventId');
  const targetEvent = events.find(event => event.id === targetEventId);
  const processedRef = useRef<string | null>(null);
  const targetKey = targetEventId ? `${schoolId}:${targetEventId}` : null;

  useEffect(() => {
    if (!targetKey) {
      if (processedRef.current) {
        setSelectedEventId(null);
      }
      processedRef.current = null;
      return;
    }
    if (!isSuccess || processedRef.current === targetKey || !targetEvent) {
      return;
    }
    processedRef.current = targetKey;
    setSelectedEventId(targetEvent.id);
    setSelectedDate(new Date(targetEvent.start));
  }, [targetKey, targetEvent, isSuccess, setSelectedEventId, setSelectedDate]);

  return {
    isUnavailable: Boolean(targetEventId && isSuccess && !targetEvent),
    open: (id: string, token: string) => {
      processedRef.current = schoolId + ':' + id;
      setSelectedEventId(id);
      const next = new URLSearchParams(searchParams);
      next.set('eventId', id);
      next.set('share', token);
      updateParams(next);
    },
    dismiss: () => {
      if (!targetEventId) {
        return;
      }
      const next = new URLSearchParams(searchParams);
      next.delete('eventId');
      next.delete('share');
      updateParams(next, true);
    },
  };
}
