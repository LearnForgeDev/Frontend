import { useServiceAccess } from '@/Services/Payments/hooks/usePayments';
import { useSchoolId } from '@/Services/Schools/hooks/useSchoolId';
import { useTodayClock } from '../useTodayClock/useTodayClock';
import { useNavigate } from 'react-router-dom';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { useSchools } from '@/Services/AdminPanel/SchoolsPage/hooks/useSchools';
import { useLessons } from '@/Services/Lessons/hooks/useLessons/useLessons';
import { useCreateLessonFlow } from '@/Services/Lessons/hooks/useCreateLessonFlow/useCreateLessonFlow';
import { useScheduleEvents } from '@/Services/Scheduling/hooks/useScheduleEvents/useScheduleEvents';
import { useStudents } from '@/Services/Schools/StudentsPage/hooks/useStudents';
import { getSchoolCapabilities } from '@/Services/AppShell/utils/getSchoolCapabilities';
import {
  formatTodayDate,
  getRecentLessons,
  getUpcomingEvent,
} from '../../TodayPage.utils';

export const useTodayPage = () => {
  const navigate = useNavigate();
  const schoolPublicId = useSchoolId();
  const userName = useGlobalContext((state) => state.auth.user?.userName);
  const { data: schools } = useSchools();
  const hasPaid = useServiceAccess(schoolPublicId);
  const hasSchedule = hasPaid('schedule');
  const hasLessons = hasPaid('lessons');
  const schedule = useScheduleEvents(hasSchedule ? schoolPublicId : '');
  const now = useTodayClock(schedule.events);
  const lessonsQuery = useLessons(hasLessons);
  const currentSchool = schools?.find(
    (school) => school.schoolPublicId === schoolPublicId,
  );
  const { canTeach, canManageSchool } = getSchoolCapabilities(currentSchool?.roles ?? []);
  const showSchoolSummary = canManageSchool && hasPaid('students');
  const studentsQuery = useStudents(schoolPublicId, showSchoolSummary);

  const { handleCreateLesson, isCreating } = useCreateLessonFlow({
    onSuccess: (lessonId, title) => {
      navigate(`../lessons/${encodeURIComponent(lessonId)}?edit=true`, {
        relative: 'path',
        state: { id: lessonId, title },
      });
    },
  });

  return {
    userName,
    dateLabel: formatTodayDate(now),
    canTeach,
    hasSchedule,
    hasLessons,
    showSchoolSummary,
    studentCount: studentsQuery.data?.length ?? 0,
    isSchoolSummaryLoading: studentsQuery.isLoading,
    isSchoolSummaryError: studentsQuery.isError,
    isCreatingLesson: isCreating,
    upcomingEvent: getUpcomingEvent(schedule.events, now),
    events: schedule.events,
    now,
    retrySchedule: () => void schedule.refetch(),
    recentLessons: getRecentLessons(lessonsQuery.lessons),
    isScheduleLoading: schedule.isLoading,
    isScheduleError: schedule.isError,
    isLessonsLoading: lessonsQuery.isLoading,
    isLessonsError: lessonsQuery.isError,
    createLesson: () => handleCreateLesson(),
    openEvent: (eventId: string) =>
      navigate(`../schedule?eventId=${encodeURIComponent(eventId)}`, {
        relative: 'path',
      }),
    scheduleLesson: () => navigate('/app/schedule?create=1'),
    openLessons: () => navigate('../lessons', { relative: 'path' }),
    openLesson: (lessonId: string, title: string) =>
      navigate(`../lessons/${encodeURIComponent(lessonId)}?edit=true`, {
        relative: 'path',
        state: { id: lessonId, title },
      }),
  };
};
