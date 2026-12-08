import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { useLogout } from '@/Services/Auth/hooks/useLogout/useLogout';
import { useSchoolSelection } from '@/Services/Schools/hooks/useSchoolSelection';
import { getSchoolCapabilities } from '@/Services/AppShell/utils/getSchoolCapabilities';
import { useServiceAccess } from '@/Services/Payments/hooks/usePayments';
import { useScheduleEvents } from '@/Services/Scheduling/hooks/useScheduleEvents/useScheduleEvents';
import { formatEventFullDateTime } from '@/Services/Scheduling/utils/time.utils';
import { formatSchoolRoles, getClosestEvent } from '../ProfilePage.utils';
import { getProfileReturnPath } from '../ProfilePage.navigation';
import { PROFILE_PAGE_TEXT } from '../ProfilePage.const';

export function useProfilePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useGlobalContext((state) => state.auth.user);
  const logout = useLogout();
  const { school: activeSchool, schoolsQuery, rememberCurrentSchool } = useSchoolSelection();
  const schoolPublicId = activeSchool?.schoolPublicId ?? '';
  const hasPaid = useServiceAccess(schoolPublicId);
  const hasSchedule = hasPaid('schedule');
  const schedule = useScheduleEvents(hasSchedule ? schoolPublicId : '');
  const canCreateLesson = hasSchedule && getSchoolCapabilities(activeSchool?.roles ?? []).canTeach;
  const [isCreateLessonOpen, setCreateLessonOpen] = useState(false);
  const closestEvent = activeSchool ? getClosestEvent(schedule.events) : null;

  const openCalendar = () => {
    if (!activeSchool || !closestEvent) {
      return;
    }
    rememberCurrentSchool();
    navigate(`/app/schedule?eventId=${encodeURIComponent(closestEvent.id)}`);
  };
  const schoolItems = schoolsQuery.data?.map((school) => ({
    id: school.schoolPublicId,
    title: school.schoolName,
    details: `${PROFILE_PAGE_TEXT.rolePrefix} ${formatSchoolRoles(school.roles)}`,
  })) ?? [];
  const lessonItems = closestEvent ? [{
    id: closestEvent.id,
    title: closestEvent.title,
    details: formatEventFullDateTime(closestEvent.start, closestEvent.end),
    actionLabel: PROFILE_PAGE_TEXT.openCalendar,
    onAction: openCalendar,
  }] : [];

  return {
    user,
    logout,
    schoolsQuery,
    schedule,
    hasSchedule,
    schoolItems,
    lessonItems,
    canCreateLesson,
    isCreateLessonOpen,
    openCreateLesson: () => {
      if (!activeSchool || !canCreateLesson) {
        return;
      }
      rememberCurrentSchool();
      setCreateLessonOpen(true);
    },
    closeCreateLesson: () => setCreateLessonOpen(false),
    addSchool: () => navigate('/onboarding'),
    goBack: () => navigate(getProfileReturnPath(location.state, activeSchool?.schoolPublicId), { replace: true }),
  };
}
