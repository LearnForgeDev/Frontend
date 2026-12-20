import type { ScheduleEvent } from '../../Scheduling.type';

export type ScheduleDialog =
  | { type: 'create'; date: Date; startTime?: string; endTime?: string }
  | { type: 'edit' | 'delete'; event: ScheduleEvent }
  | null;
