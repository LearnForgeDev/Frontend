import { useLocation } from 'react-router-dom';
import { SchedulingProvider } from '@/Services/Scheduling/components/SchedulingProvider/SchedulingProvider';
import { SchedulePageContent } from './SchedulePageContent';

export default function SchedulePage() {
  const { state } = useLocation();
  const date = typeof state?.calendarDate === 'number' ? new Date(state.calendarDate) : undefined;
  const view = state?.calendarView;
  return (
    <SchedulingProvider initialDate={date && Number.isFinite(date.getTime()) ? date : undefined}
      initialView={view === 'day' || view === 'week' ? view : undefined}>
      <SchedulePageContent />
    </SchedulingProvider>
  );
}
