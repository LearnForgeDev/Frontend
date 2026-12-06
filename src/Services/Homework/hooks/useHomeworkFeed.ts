import { useCallback, useEffect, useRef } from 'react';
import { isAxiosError } from 'axios';
import { homeworkEndpoints } from '@/Endpoints/Homework/homework';
import { homeworkActions } from '@/Storage/Homework/homework.slice';
import type { HomeworkFeedKind, HomeworkFeedResult } from '@/Storage/Homework/homework.type';
import { useHomeworkScope } from './useHomeworkScope';

const REFRESH_INTERVAL_MS = 60_000;

const loadFeed = {
  reviewQueue: async (scope, school, signal) =>
    ({ scope, kind: 'reviewQueue', items: await homeworkEndpoints.reviewQueue(school, signal) }),
  reminders: async (scope, school, signal) =>
    ({ scope, kind: 'reminders', items: await homeworkEndpoints.reminders(school, signal) }),
} satisfies Record<HomeworkFeedKind, (scope: string, school: string, signal: AbortSignal) => Promise<HomeworkFeedResult>>;

export function useHomeworkFeed<K extends HomeworkFeedKind>(kind: K) {
  const { dispatch, schoolPublicId, userPublicId, scope, state } = useHomeworkScope();
  const request = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    if (!schoolPublicId || !userPublicId || request.current) {
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    dispatch(homeworkActions.scopeStarted(scope));
    dispatch(homeworkActions.feedRequested({ scope, kind }));
    try {
      const result = await loadFeed[kind](scope, schoolPublicId, controller.signal);
      if (!controller.signal.aborted) {
        dispatch(homeworkActions.feedReceived(result));
      }
    } catch (error) {
      const status = isAxiosError(error) ? error.response?.status : null;
      if (!controller.signal.aborted) {
        dispatch(homeworkActions.feedFailed({ scope, kind, clearItems: kind === 'reminders' || status === 401 || status === 403 }));
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
      }
    }
  }, [dispatch, kind, schoolPublicId, scope, userPublicId]);
  useEffect(() => {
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
  }, [refresh]);
  return { ...state.feeds[kind], refresh, attempts: state.attempts, userPublicId };
}
