import type { ScheduleEvent } from '@/Services/Scheduling/Scheduling.type';
import type { AppError } from '@/Endpoints';

export interface UseScheduleEventsReturn {
  events: ScheduleEvent[];
  isLoading: boolean;
  isError: boolean;
  isLinkReady: boolean;
  error: AppError | null;
  refetch: () => void;
}
