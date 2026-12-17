import { useCallback, useEffect, useState } from 'react';
import type { CourseFormState } from '../Courses.type';
import { hasCourseChanges } from './useCourseDismissal.utils';

export function useCourseDismissal(form: CourseFormState, isSaving: boolean, onClose: () => void) {
  const [initial] = useState(form);
  const hasChanges = hasCourseChanges(form, initial);
  const [pendingExit, setPendingExit] = useState<(() => void) | null>(null);

  const preventLeaving = useCallback((event: BeforeUnloadEvent) => {
    event.preventDefault();
    event.returnValue = '';
  }, []);
  useEffect(() => {
    if (!hasChanges && !isSaving) {
      return;
    }
    window.addEventListener('beforeunload', preventLeaving);
    return () => window.removeEventListener('beforeunload', preventLeaving);
  }, [hasChanges, isSaving, preventLeaving]);
  const requestExit = useCallback((leave: () => void) => {
    if (isSaving) {
      return;
    }
    if (hasChanges) {
      setPendingExit(() => leave);
      return;
    }
    leave();
  }, [hasChanges, isSaving]);

  const discard = () => {
    if (!isSaving) {
      window.removeEventListener('beforeunload', preventLeaving);
      setPendingExit(null);
      (pendingExit ?? onClose)();
    }
  };

  return {
    needsConfirmation: pendingExit !== null,
    requestClose: () => requestExit(onClose),
    requestNavigation: (action: () => void) => requestExit(() => {
      onClose();
      action();
    }),
    discard,
    keepEditing: () => setPendingExit(null),
  };
}
