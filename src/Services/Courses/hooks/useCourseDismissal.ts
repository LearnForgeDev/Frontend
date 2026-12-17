import { useCallback, useContext, useLayoutEffect, useState } from 'react';
import { NavigationGuardContext } from '@/Assets/Hooks/useUnsavedChanges';
import type { CourseFormState } from '../Courses.type';
import { hasCourseChanges } from './useCourseDismissal.utils';

export function useCourseDismissal(form: CourseFormState, isSaving: boolean, onClose: () => void) {
  const guard = useContext(NavigationGuardContext);
  const [initial] = useState(form);
  const hasChanges = hasCourseChanges(form, initial);
  const [pendingExit, setPendingExit] = useState<(() => void) | null>(null);

  const preventLeaving = useCallback((event: BeforeUnloadEvent) => {
    event.preventDefault();
    event.returnValue = '';
  }, []);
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

  const requestNavigation = useCallback((action: () => void) => requestExit(() => {
    onClose();
    action();
  }), [onClose, requestExit]);

  useLayoutEffect(() => {
    if (!hasChanges && !isSaving) {
      return;
    }
    const unregister = guard.registerTraversal(requestNavigation);
    window.addEventListener('beforeunload', preventLeaving);
    return () => {
      unregister();
      window.removeEventListener('beforeunload', preventLeaving);
    };
  }, [guard, hasChanges, isSaving, preventLeaving, requestNavigation]);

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
    requestNavigation,
    discard,
    keepEditing: () => setPendingExit(null),
  };
}
