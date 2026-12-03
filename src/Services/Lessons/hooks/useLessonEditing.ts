import { useRef, useState } from 'react';
import type { SerializedDocument } from '@lexical/file';
import { useGlobalContext } from '@/Storage/useGlobalContext/useGlobalContext';
import { useToast } from '@/Storage/useToastStore';
import { useSaveLesson } from './useSaveLesson';
import { finishLessonDraftPublication, readLessonDraft, removeLessonDraft, writeLessonDraft } from './useLessonEditor/useLessonEditor.utils';
import type { ArticleCover, ArticleDocument } from '../articlePreview.content.type';
import type { Lesson } from '../components/FileManager/FileManager.type';

export function useLessonEditing(schoolPublicId: string, lesson: Lesson, isEditMode: boolean, initialDocument: ArticleDocument) {
  const userPublicId = useGlobalContext(state => state.auth.user?.userPublicId) ?? '';
  const scope = { schoolPublicId, lessonId: lesson.id, userPublicId };
  const [restoredDraft] = useState(() => isEditMode ? readLessonDraft(scope) : undefined);
  const [current, setCurrent] = useState<ArticleDocument>(restoredDraft?.document ?? initialDocument);
  const latest = useRef(current);
  const [storageKey, setStorageKey] = useState(restoredDraft ? restoredDraft.storageKey : lesson.lessonJsonFile?.storageKey);
  const [status, setStatus] = useState<'saved' | 'draft' | 'error'>(restoredDraft ? 'draft' : 'saved');
  const [storageFailed, setStorageFailed] = useState(false);
  const save = useSaveLesson(schoolPublicId, lesson.id);
  const toast = useToast();
  const hasConflict = isEditMode && storageKey !== lesson.lessonJsonFile?.storageKey;

  const remember = (document: SerializedDocument) => {
    try {
      writeLessonDraft(scope, document, storageKey);
      setStorageFailed(false);
    } catch {
      setStorageFailed(true);
    }
  };

  const updateDocument = (document: ArticleDocument) => {
    latest.current = document;
    setCurrent(document);
    remember(document);
    setStatus('draft');
  };

  const recordDraft = (document: SerializedDocument) => updateDocument({ ...document, card: latest.current.card });
  const chooseCover = (card?: ArticleCover) => updateDocument({ ...latest.current, card });

  const saveDocument = async () => {
    const document = latest.current;
    if (save.isSaving || hasConflict) {
      return;
    }
    remember(document);
    try {
      const saved = await save.mutateAsync({ title: lesson.title, content: document, expectedStorageKey: storageKey });
      setStorageKey(saved.lessonJsonFile?.storageKey);
      try {
        finishLessonDraftPublication(scope, { document, storageKey }, latest.current, saved.lessonJsonFile?.storageKey);
      } catch {
        setStorageFailed(true);
      }
      if (latest.current === document) {
        setStatus('saved');
      }
      toast.success('Статья сохранена. Изменения доступны ученикам.');
    } catch {
      setStatus('error');
      toast.error('Не удалось сохранить статью. Попробуйте ещё раз.');
    }
  };

  const loadCurrentVersion = () => {
    try {
      removeLessonDraft(scope);
      window.location.reload();
    } catch {
      toast.error('Не удалось открыть актуальную версию. Попробуйте ещё раз.');
    }
  };

  return { current, chooseCover, initialDocument: restoredDraft?.document ?? initialDocument, status, storageFailed, hasConflict, loadCurrentVersion, recordDraft, saveDocument, isSaving: save.isSaving };
}
