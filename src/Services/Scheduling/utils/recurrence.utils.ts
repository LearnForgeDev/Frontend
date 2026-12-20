import type { ScheduleRecurrence } from '../Scheduling.type';

export const MAX_OCCURRENCES = 52;

export function buildRecurrence(startUtc: string, frequency: string, count: number): ScheduleRecurrence | null {
  if (!Number.isInteger(count) || count < 2 || count > MAX_OCCURRENCES ||
    !['daily', 'weekly', 'biweekly', 'monthly'].includes(frequency)) {
    return null;
  }
  const last = new Date(startUtc);
  const interval = frequency === 'biweekly' ? 2 : 1;
  const steps = (count - 1) * interval;
  if (frequency === 'monthly') {
    const day = last.getUTCDate();
    last.setUTCMonth(last.getUTCMonth() + steps + 1, 0);
    last.setUTCDate(Math.min(day, last.getUTCDate()));
  } else {
    last.setUTCDate(last.getUTCDate() + steps * (frequency === 'daily' ? 1 : 7));
  }
  if (!Number.isFinite(last.getTime()) || last.getUTCFullYear() > 9999) {
    return null;
  }
  return {
    isRecurring: true,
    recurrenceFrequency: frequency === 'monthly' ? 'Month' : frequency === 'daily' ? 'Day' : 'Week',
    recurrenceInterval: interval,
    recurrenceEndUtc: last.toISOString(),
  };
}
