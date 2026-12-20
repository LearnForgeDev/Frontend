import { useEffect, useRef, useState } from 'react';
import { getIsPhoneDevice } from '@/Assets/device.utils';
import { useCurrentSchool } from '@/Services/AppShell/hooks/useCurrentSchool';
import { useCreateLessonFlow } from '@/Services/Lessons/hooks/useCreateLessonFlow/useCreateLessonFlow';
import { openScheduleChannel } from '@/Services/Scheduling/utils/schedule.channel';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { useToast } from '@/Storage/useToastStore';

export function useCourseResourceCreation(schoolPublicId: string, refreshResources: () => void) {
  const { capabilities, schoolPublicId: currentSchoolPublicId } = useCurrentSchool();
  const user = useGlobalContext(state => state.auth.user);
  const toast = useToast();
  const pendingTab = useRef<Window | null>(null);
  const [hasOpenedEditor, setHasOpenedEditor] = useState(false);
  const canCreate = user?.activeSchoolPublicId === schoolPublicId && currentSchoolPublicId === schoolPublicId && capabilities.canTeach;
  const canCreateArticle = canCreate && !getIsPhoneDevice();
  const schoolPath = `/app/schools/${encodeURIComponent(schoolPublicId)}`;
  const creation = useCreateLessonFlow({ onSuccess: lessonId => {
    const tab = pendingTab.current;
    pendingTab.current = null;
    const activeUser = useGlobalContext.getState().auth.user;
    if (activeUser?.userPublicId !== user?.userPublicId || activeUser?.activeSchoolPublicId !== schoolPublicId) {
      tab?.close();
      return;
    }
    refreshResources();
    if (!tab || tab.closed) {
      toast.warning('Статья создана. Откройте её в разделе «Статьи».');
      return;
    }
    tab.location.replace(`${schoolPath}/lessons/${encodeURIComponent(lessonId)}?edit=true`);
    setHasOpenedEditor(true);
  } });
  useEffect(() => {
    if (!hasOpenedEditor || !canCreate) {
      return;
    }
    window.addEventListener('focus', refreshResources);
    return () => window.removeEventListener('focus', refreshResources);
  }, [hasOpenedEditor, canCreate, refreshResources]);
  useEffect(() => {
    if (!canCreate || !user?.userPublicId) {
      return;
    }
    const channel = openScheduleChannel(user.userPublicId, schoolPublicId);
    channel?.addEventListener('message', refreshResources);
    return () => channel?.close();
  }, [canCreate, user?.userPublicId, schoolPublicId, refreshResources]);
  const openTab = (url: string) => {
    const tab = window.open(url, '_blank');
    if (!tab) {
      toast.warning('Разрешите открывать новые вкладки и попробуйте ещё раз.');
      return null;
    }
    tab.opener = null;
    return tab;
  };
  const openCreator = (type: 1 | 3) => {
    const path = type === 1 ? 'schedule?create=1' : 'homework/new';
    const tab = openTab(`${schoolPath}/${path}`);
    if (tab && type === 1) {
      setHasOpenedEditor(true);
    }
    return Boolean(tab);
  };
  const createArticle = async () => {
    if (!canCreateArticle || pendingTab.current || creation.isCreating) {
      return;
    }
    const tab = openTab('about:blank');
    if (!tab) {
      return;
    }
    tab.document.title = 'Создаём статью…';
    tab.document.body.textContent = 'Создаём статью…';
    pendingTab.current = tab;
    try {
      await creation.handleCreateLesson();
    } finally {
      if (pendingTab.current === tab) {
        pendingTab.current = null;
        tab.close();
      }
    }
  };
  return {
    onOpenCreator: canCreate ? openCreator : undefined,
    onRefreshEvents: refreshResources,
    onCreateArticle: canCreateArticle ? createArticle : undefined,
    isCreatingArticle: creation.isCreating,
  };
}
