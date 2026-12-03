import type { ScheduleEvent } from '@/Services/Scheduling/Scheduling.type';

export interface CalendarWidgetProps {
  events: ScheduleEvent[];
  now: Date;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onOpenEvent: (id: string) => void;
  onOpenCalendar: (date: Date, view: 'day' | 'week') => void;
  onCreate?: () => void;
}
