import { useSchedulingContext } from '@/Storage/SchedulingContext/SchedulingContext';
import { useTodayClock } from '@/Services/Today/hooks/useTodayClock/useTodayClock';
import { formatSchedulePeriod } from '../../utils/period.utils';
import { getWeekStart, isSameDay } from '../../utils/time.utils';
import { DAYS_IN_WEEK } from './useScheduleNavigation.const';

const NO_EVENTS: [] = [];

export function useScheduleNavigation() {
  const { selectedDate, setSelectedDate, view } = useSchedulingContext();
  const today = useTodayClock(NO_EVENTS);
  const showToday = view === 'day' ? !isSameDay(selectedDate, today)
    : !isSameDay(getWeekStart(selectedDate), getWeekStart(today));
  const shiftDate = (direction: 1 | -1) => {
    const next = new Date(selectedDate);
    next.setDate(next.getDate() + direction * (view === 'day' ? 1 : DAYS_IN_WEEK));
    setSelectedDate(next);
  };
  return {
    title: formatSchedulePeriod(selectedDate, view),
    showToday,
    previousLabel: view === 'day' ? 'Предыдущий день' : 'Предыдущая неделя',
    nextLabel: view === 'day' ? 'Следующий день' : 'Следующая неделя',
    goToday: () => setSelectedDate(new Date()),
    goPrevious: () => shiftDate(-1),
    goNext: () => shiftDate(1),
  };
}
