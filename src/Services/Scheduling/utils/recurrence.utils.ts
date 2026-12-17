import type { CreateScheduleEventInput } from '../Scheduling.type';
import { formatLocalTimeInput } from './time.utils';

export const MAX_OCCURRENCES = 52;

function occurrence(anchor: Date, frequency: string, index: number) {
  const date = new Date(anchor);
  if (frequency === 'monthly') {
    const month = date.getMonth() + index;
    const lastDay = new Date(Date.UTC(date.getFullYear(), month + 1, 0)).getUTCDate();
    date.setMonth(month, Math.min(date.getDate(), lastDay));
  } else {
    const days = frequency === 'daily' ? 1 : frequency === 'weekly' ? 7 : 14;
    date.setDate(date.getDate() + index * days);
  }
  return date;
}

export function buildEventSeries(input: CreateScheduleEventInput, frequency: string, count: number) {
  if (!['daily', 'weekly', 'biweekly', 'monthly'].includes(frequency) || !Number.isInteger(count) || count < 2 || count > MAX_OCCURRENCES) {
    return null;
  }
  const firstStart = new Date(input.startUtc);
  const firstEnd = new Date(input.endUtc);
  const events = [];
  for (let index = 0; index < count; index++) {
    const start = occurrence(firstStart, frequency, index);
    const end = occurrence(firstEnd, frequency, index);
    if (start >= end || start.getFullYear() > 9999 ||
      formatLocalTimeInput(start) !== formatLocalTimeInput(firstStart) ||
      formatLocalTimeInput(end) !== formatLocalTimeInput(firstEnd)) {
      return null;
    }
    events.push({ ...input, startUtc: start.toISOString(), endUtc: end.toISOString(), room: crypto.randomUUID() });
  }
  return events;
}
