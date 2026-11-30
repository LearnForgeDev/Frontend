import type { ArticleDocument } from '../../articlePreview.content.type';

export interface UseLessonEditorProps {
  lessonId: string | number;
}

export interface LessonDraftScope {
  userPublicId: string;
  schoolPublicId: string;
  lessonId: string | number;
}

export interface LessonDraft {
  document: ArticleDocument;
  storageKey?: string;
}
