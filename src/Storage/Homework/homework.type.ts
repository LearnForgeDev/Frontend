import type { HomeworkAnswerInput, HomeworkAttemptDto, HomeworkDto, HomeworkQuestionInput, HomeworkReminder, HomeworkReviewInput, HomeworkReviewQueueItem } from '@/Endpoints/Homework/homework.type';

export interface HomeworkFeedItems {
  reviewQueue: HomeworkReviewQueueItem[];
  reminders: HomeworkReminder[];
}
export type HomeworkFeedKind = keyof HomeworkFeedItems;
export type HomeworkFeedResult = {
  [K in HomeworkFeedKind]: { scope: string; kind: K; items: HomeworkFeedItems[K] }
}[HomeworkFeedKind];
export interface HomeworkFeedRequest {
  scope: string;
  kind: HomeworkFeedKind;
}
export type HomeworkFeedState<T> = {
  items: T;
  status: 'idle' | 'loading' | 'ready' | 'error';
};

export interface HomeworkScopeState {
  homeworks: HomeworkDto[];
  feeds: { [K in HomeworkFeedKind]: HomeworkFeedState<HomeworkFeedItems[K]> };
  definitions: Record<string, HomeworkDto>;
  attempts: Record<string, HomeworkAttemptDto>;
  histories: Record<string, string[]>;
  answerDrafts: Record<string, HomeworkAnswerInput>;
  questionDrafts: Record<string, HomeworkQuestionInput>;
  reviewDrafts: Record<string, HomeworkReviewInput>;
  audience: { students: { publicId: string; name: string }[]; groups: { id: number; name: string }[] } | null;
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string | null;
}
export interface HomeworkState {
  scopes: Record<string, HomeworkScopeState>;
}
