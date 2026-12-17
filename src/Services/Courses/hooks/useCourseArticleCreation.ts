import { useEffect, useRef, useState } from 'react';
import { getIsPhoneDevice } from '@/Assets/device.utils';
import { useCurrentSchool } from '@/Services/AppShell/hooks/useCurrentSchool';
import { useCreateLessonFlow } from '@/Services/Lessons/hooks/useCreateLessonFlow/useCreateLessonFlow';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { useToast } from '@/Storage/useToastStore';

export function useCourseArticleCreation(schoolPublicId: string, refreshResources: () => void) {
  const { capabilities, schoolPublicId: currentSchoolPublicId } = useCurrentSchool();
  const user = useGlobalContext(state => state.auth.user);
  const toast = useToast();
  const pendingTab = useRef<Window | null>(null);
  const [hasOpenedEditor, setHasOpenedEditor] = useState(false);
  const canCreate = user?.activeSchoolPublicId === schoolPublicId && currentSchoolPublicId === schoolPublicId && capabilities.canTeach && !getIsPhoneDevice();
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
    tab.location.replace(`/app/schools/${encodeURIComponent(schoolPublicId)}/lessons/${encodeURIComponent(lessonId)}?edit=true`);
    setHasOpenedEditor(true);
  } });
  useEffect(() => {
    if (!hasOpenedEditor || !canCreate) {
      return;
    }
    window.addEventListener('focus', refreshResources);
    return () => window.removeEventListener('focus', refreshResources);
  }, [hasOpenedEditor, canCreate, refreshResources]);
  const createArticle = async () => {
    if (!canCreate || pendingTab.current || creation.isCreating) {
      return;
    }
    const tab = window.open('about:blank', '_blank');
    if (!tab) {
      toast.warning('Разрешите открывать новые вкладки и попробуйте ещё раз.');
      return;
    }
    tab.opener = null;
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
  return { onCreateArticle: canCreate ? createArticle : undefined, isCreatingArticle: creation.isCreating };
}
