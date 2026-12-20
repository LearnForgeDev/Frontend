import type { ScheduleEventFormValues, ScheduleEventFormValidationResult } from './CreateEventModal.validation.type';
export type { ScheduleEventFormValues, ScheduleEventFormValidationResult } from './CreateEventModal.validation.type';
import type { ScheduleEvent } from '../../Scheduling.type';
import { isoToLocalDateInput, isoToLocalTimeInput, localDateTimeToIso } from '@/Services/Scheduling/utils/time.utils';
import { ERROR_INVALID_TIME_RANGE, ERROR_MISSING_DATE, ERROR_MISSING_TIME, ERROR_MISSING_TITLE } from './CreateEventModal.const';

export function validateScheduleEventForm({
  title,
  date,
  startTime,
  endTime,
}: ScheduleEventFormValues, original?: Pick<ScheduleEvent, 'start' | 'end'> | null): ScheduleEventFormValidationResult {
  if (!title.trim()) {
    return { error: ERROR_MISSING_TITLE };
  }
  if (!date) {
    return { error: ERROR_MISSING_DATE };
  }
  if (!startTime || !endTime) {
    return { error: ERROR_MISSING_TIME };
  }

  const sameDate = original != null && date === isoToLocalDateInput(original.start);
  const keepStart = sameDate && startTime === isoToLocalTimeInput(original.start);
  const keepEnd = sameDate && endTime === isoToLocalTimeInput(original.end) && (keepStart || date === isoToLocalDateInput(original.end));
  const startUtc = keepStart ? original.start : localDateTimeToIso(date, startTime);
  const endUtc = keepEnd ? original.end : localDateTimeToIso(date, endTime);

  if (!startUtc || !endUtc || isoToLocalTimeInput(startUtc) !== startTime || isoToLocalTimeInput(endUtc) !== endTime || new Date(startUtc) >= new Date(endUtc)) {
    return { error: ERROR_INVALID_TIME_RANGE };
  }

  return { error: null, startUtc, endUtc };
}
