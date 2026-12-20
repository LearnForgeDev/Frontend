import { useCallback, useEffect, useRef } from 'react';
import { isAxiosError } from 'axios';
import { homeworkEndpoints } from '@/Endpoints/Homework/homework';
import { emptyHomeworkScope, homeworkActions } from '@/Storage/Homework/homework.slice';
import { useHomeworkScope } from './useHomeworkScope';

const REFRESH_INTERVAL_MS = 60_000;

export function useHomeworkReviewQueue(enabled = true) {
  const { dispatch, schoolPublicId, userPublicId, scope, state } = useHomeworkScope();
  const request = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    if (!enabled || !schoolPublicId || !userPublicId || request.current) {
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    dispatch(homeworkActions.reviewQueueRequested(scope));
    try {
      const items = await homeworkEndpoints.reviewQueue(schoolPublicId, controller.signal);
      if (!controller.signal.aborted) {
        dispatch(homeworkActions.reviewQueueReceived({ scope, items }));
      }
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : null;
      if (!controller.signal.aborted) {
        dispatch(homeworkActions.reviewQueueFailed({ scope, clearItems: status === 401 || status === 403 }));
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
      }
    }
  }, [dispatch, enabled, schoolPublicId, scope, userPublicId]);
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    void refresh();
    const update = () => {
      if (!document.hidden) {
        void refresh();
      }
    };
    const timer = window.setInterval(update, REFRESH_INTERVAL_MS);
    window.addEventListener('focus', update);
    window.addEventListener('online', update);
    return () => {
      request.current?.abort();
      request.current = null;
      window.clearInterval(timer);
      window.removeEventListener('focus', update);
      window.removeEventListener('online', update);
    };
  }, [enabled, refresh]);
  return { ...(enabled ? state : emptyHomeworkScope).reviewQueue, refresh };
}
