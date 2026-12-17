import { schoolQuotaMessage } from '@/Assets/schoolQuota.errors';
import { useSchoolId } from '@/Services/Schools/hooks/useSchoolId';
import { useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { readStoredSessionOwner } from '@/Storage/useGlobalContext/useGlobalContext.utils';
import { useLessonMutations } from '../useLessonMutations/useLessonMutations';
import { useQueryClient } from '@tanstack/react-query';
import { useNotification } from '@/Assets/Hooks/useNotification/useNotification';
import type { UseCreateLessonFlowReturn } from './useCreateLessonFlow.type';
import { filesEndpoints, lessonsEndpoints } from '@/Endpoints';
import { createDebugger, DebugSeverity } from '@/Assets/debugUtils';
const logger = createDebugger('useCreateLessonFlow');


export function useCreateLessonFlow({
  onSuccess
}: {
  onSuccess?: (lessonId: string, title: string) => void
} = {}): UseCreateLessonFlowReturn {
  const { createLesson } = useLessonMutations();
  const queryClient = useQueryClient();
  const { createNotification } = useNotification();
  const schoolPublicId = useSchoolId();
  const [isCreating, setCreating] = useState(false);
  const pending = useRef(false);
  const fallback = useRef(new Map<string, string>());

  const handleCreateLesson = async (title: string = 'Новая статья', description: string = '') => {
    const owner = useGlobalContext.getState().auth.user?.userPublicId;
    const isCurrent = () => {
      const current = useGlobalContext.getState().auth.user;
      return owner && current?.userPublicId === owner && current.activeSchoolPublicId === schoolPublicId &&
        readStoredSessionOwner() === owner;
    };
    if (pending.current || !isCurrent()) {
      return;
    }
    pending.current = true;
    setCreating(true);
    const key = `learnforge.article.pending:${JSON.stringify([owner, schoolPublicId, title, description])}`;
    const clearPending = () => {
      fallback.current.delete(key);
      sessionStorage.removeItem(key);
    };
    let fileId: string | null = null;
    try {
      const emptyLexicalJson = '{"root":{"children":[{"children":[],"direction":null,"format":"","indent":0,"type":"paragraph","version":1}],"direction":null,"format":"","indent":0,"type":"root","version":1}}';
      const file = new File([emptyLexicalJson], `lesson::${encodeURIComponent(title)}.lesson`, { type: 'application/json' });
      fileId = fallback.current.get(key) ?? sessionStorage.getItem(key);
      const previous = fileId && (await lessonsEndpoints.getLessons(schoolPublicId))
        .find(lesson => lesson.lessonJsonFile?.publicId === fileId);
      if (!previous && fileId && isCurrent()) {
        const files = await filesEndpoints.listFiles(schoolPublicId, 'lessons');
        if (!isCurrent()) {
          return;
        }
        if (!files.some(item => item.publicId === fileId && item.fileName === file.name && item.sizeBytes === file.size)) {
          clearPending();
          fileId = null;
        } else if (!window.confirm('Статья ещё не появилась в списке. Повторить создание с уже загруженным файлом?')) {
          return;
        }
      }
      if (!isCurrent()) {
        return;
      }
      const fresh = !fileId;
      if (!fileId) {
        const uploaded = await filesEndpoints.uploadFileMultipart(schoolPublicId, file, undefined, undefined, 'lessons');
        fileId = uploaded.publicId;
        try {
          sessionStorage.setItem(key, fileId);
        } catch {
          fallback.current.set(key, fileId);
        }
      }
      if (!isCurrent()) {
        return;
      }
      const lessonJsonFilePublicId = fileId;
      const lesson = previous || await createLesson.mutateAsync({ title, description, lessonJsonFilePublicId }).catch(async (error: unknown) => {
        if (fresh && isCurrent() && isAxiosError(error) && [400, 403, 422].includes(error.response?.status ?? 0)) {
          await filesEndpoints.deleteFile(schoolPublicId, lessonJsonFilePublicId);
          clearPending();
          fileId = null;
        }
        throw error;
      });
      clearPending();
      fileId = null;
      await queryClient.invalidateQueries({ queryKey: ['lessons', schoolPublicId] });
      if (isCurrent()) {
        onSuccess?.(lesson.id, lesson.title);
        createNotification('Статья успешно создана', undefined, 'success');
      }
    } catch (error) {
      logger.logEventForDebug(DebugSeverity.DANGER, 'Failed to create lesson flow', error);
      if (isCurrent()) {
        const recovery = fileId ? 'Повторите создание, чтобы проверить результат и использовать загруженный файл.' : undefined;
        createNotification('Не удалось подтвердить создание статьи', schoolQuotaMessage(error) ?? recovery, 'error');
      }
    } finally {
      pending.current = false;
      setCreating(false);
    }
  };

  return { handleCreateLesson, isCreating };
}
